import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileText,
  GitCompare,
  HelpCircle,
  History as HistoryIcon,
  Loader2,
  MessageSquare,
  MessageSquarePlus,
  RefreshCw,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import Mascot from '../components/Mascot'
import { api, downloadExport } from '../services/api'

const TABS = [
  { id: 'overview', label: 'Overview & Source' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'clarifications', label: 'Clarifications' },
  { id: 'chat', label: 'Kyra Assistant' },
  { id: 'brief', label: 'Structured Brief' },
  { id: 'history', label: 'Audit History' },
]

export default function Result() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [tab, setTab] = useState(() => {
    try {
      return sessionStorage.getItem(`briefready-tab-${id}`) || 'requirements'
    } catch {
      return 'requirements'
    }
  })
  const [reqFilter, setReqFilter] = useState('All')
  const [answers, setAnswers] = useState({})
  const [newQuestion, setNewQuestion] = useState('')
  const [briefDoc, setBriefDoc] = useState('')
  const [conversations, setConversations] = useState(() => {
    try {
      const cached = sessionStorage.getItem(`briefready-chat-${id}`)
      return cached ? JSON.parse(cached) : []
    } catch {
      return []
    }
  })
  const [chatInput, setChatInput] = useState('')
  const [chatSending, setChatSending] = useState(false)
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [pendingDeleteReqId, setPendingDeleteReqId] = useState(null)

  function hydrate(data) {
    setProject(data)
    setBriefDoc(data.brief?.markdown_content || '')
    if (Array.isArray(data.conversations)) {
      setConversations(data.conversations)
      try {
        sessionStorage.setItem(`briefready-chat-${data.id}`, JSON.stringify(data.conversations))
      } catch {
        // ignore storage quota errors
      }
    }
    const map = {}
    for (const q of data.clarification_questions || []) {
      map[q.id] = {
        question_id: q.id,
        status: q.status || 'unanswered',
        answer_text: q.answer_text || '',
        skip_reason: q.skip_reason || '',
      }
    }
    setAnswers(map)
  }

  useEffect(() => {
    try {
      sessionStorage.setItem(`briefready-tab-${id}`, tab)
    } catch {
      // ignore
    }
  }, [id, tab])

  useEffect(() => {
    setProject(null)
    let active = true
    api(`/projects/${id}/conversations?limit=100`)
      .then((msgs) => {
        if (!active) return
        setConversations(msgs)
        try {
          sessionStorage.setItem(`briefready-chat-${id}`, JSON.stringify(msgs))
        } catch {
          // ignore
        }
      })
      .catch(() => {})

    api(`/projects/${id}`)
      .then((data) => {
        if (active) hydrate(data)
      })
      .catch((e) => active && setError(e.message))

    return () => {
      active = false
    }
  }, [id])

  async function runAction(label, fn) {
    setBusy(label)
    setError('')
    setNotice('')
    try {
      await fn()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy('')
    }
  }

  if (!project) {
    return (
      <main className="mx-auto max-w-5xl px-5 py-16 text-center">
        {error ? (
          <p role="alert" className="font-semibold text-gold">
            {error}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Mascot size={90} state="thinking" message="Loading your project analysis..." />
          </div>
        )}
      </main>
    )
  }

  const reqs = project.requirements || []
  const confirmedCount = reqs.filter((r) => r.classification === 'Confirmed').length
  const unclearCount = reqs.filter((r) => r.classification === 'Unclear').length
  const missingCount = reqs.filter((r) => r.classification === 'Missing').length
  const openQuestions = (project.clarification_questions || []).filter((q) => q.status === 'unanswered')
  const hasContradictions = (project.analysis?.contradictions || []).length > 0

  const filteredReqs = reqFilter === 'All' ? reqs : reqs.filter((r) => r.classification === reqFilter)

  const mascotState = busy
    ? 'analysing'
    : error
      ? 'error'
      : hasContradictions
        ? 'confused'
        : openQuestions.length > 0
          ? 'guiding'
          : 'celebrating'

  const mascotMsg = busy
    ? busy
    : hasContradictions
      ? 'I spotted conflicting instructions — check Overview & Source to resolve them.'
      : openQuestions.length > 0
        ? `I have ${openQuestions.length} clarification question(s) before we finalise this brief.`
        : 'Your brief is ready! Let’s review and export it together.'

  return (
    <main className="mx-auto max-w-7xl px-5 py-8">
      {/* Header */}
      <div className="glass-panel mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 md:p-6">
        <div className="flex items-center gap-4">
          <Mascot size={70} state={mascotState} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-emerald-primary/15 px-3 py-0.5 text-xs font-bold text-emerald-accent">
                {project.domain}
              </span>
              <span className="rounded-full bg-gold/20 px-3 py-0.5 text-xs font-bold uppercase text-gold">
                {project.status}
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-text-main md:text-3xl">{project.title}</h1>
            <p className="mt-0.5 text-xs font-semibold text-emerald-accent">{mascotMsg}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={Boolean(busy)}
            onClick={() =>
              runAction('Re-analyzing requirements...', async () => {
                const updated = await api(`/projects/${project.id}/reanalyze`, 'POST')
                hydrate(updated)
                setNotice('Requirements re-analyzed.')
              })
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-primary/40 bg-surface px-4 py-2 text-xs font-bold text-emerald-accent hover:bg-surface-elevated disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Re-analyze
          </button>
          <Link
            to="/app"
            className="rounded-full bg-emerald-primary px-4 py-2 text-xs font-bold text-bg hover:bg-emerald-accent"
          >
            New Analysis
          </Link>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="mb-6 grid gap-3 sm:grid-cols-4">
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-bold uppercase text-emerald-accent">Confirmed</p>
          <p className="mt-1 font-display text-2xl font-bold text-text-main">{confirmedCount}</p>
        </div>
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-bold uppercase text-gold">Unclear</p>
          <p className="mt-1 font-display text-2xl font-bold text-text-main">{unclearCount}</p>
        </div>
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-bold uppercase text-emerald-soft">Missing</p>
          <p className="mt-1 font-display text-2xl font-bold text-text-main">{missingCount}</p>
        </div>
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-bold uppercase text-text-muted">Open Questions</p>
          <p className="mt-1 font-display text-2xl font-bold text-text-main">{openQuestions.length}</p>
        </div>
      </div>

      {busy && (
        <div className="mb-5 flex items-center gap-2 rounded-2xl border border-emerald-primary/35 bg-emerald-primary/15 p-3.5 text-sm font-semibold text-emerald-accent">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{busy}</span>
        </div>
      )}
      {notice && (
        <div className="mb-5 rounded-2xl border border-emerald-primary/35 bg-surface p-3.5 text-sm font-semibold text-emerald-accent">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="mb-5 rounded-2xl border border-gold bg-gold/15 p-3.5 text-sm font-semibold text-text-main">
          {error}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-emerald-primary/20 pb-3">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                active ? 'text-bg' : 'bg-surface/70 text-text-muted hover:text-text-main'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="result-tab-pill"
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-full bg-emerald-primary shadow-xs"
                />
              )}
              <span className="relative z-10">{t.label}</span>
            </button>
          )
        })}
      </div>

      {/* TAB 1: Overview & Source */}
      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <section className="card-editorial rounded-2xl p-6">
              <h2 className="font-display text-xl font-bold text-text-main">Project Summary</h2>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                {project.analysis?.project_summary || 'No summary generated.'}
              </p>

              {project.analysis?.detected_objectives?.length > 0 && (
                <>
                  <h3 className="mt-5 font-display text-base font-bold text-emerald-accent">Detected Objectives</h3>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-main">
                    {project.analysis.detected_objectives.map((obj, i) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                </>
              )}
            </section>

            {project.analysis?.contradictions?.length > 0 && (
              <section className="rounded-2xl border border-gold/50 bg-gold/10 p-6">
                <div className="flex items-center gap-2 font-display text-xl font-bold text-text-main">
                  <GitCompare className="h-5 w-5 text-gold" />
                  Contradictions Detected
                </div>
                <div className="mt-4 space-y-3">
                  {project.analysis.contradictions.map((c, i) => (
                    <div key={i} className="rounded-xl bg-surface/90 p-4 text-sm">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="rounded-lg border border-emerald-primary/25 p-2.5">
                          <span className="text-xs font-bold text-emerald-accent">Statement A</span>
                          <p className="mt-1 font-medium text-text-main">{c.statement_a}</p>
                        </div>
                        <div className="rounded-lg border border-gold/40 p-2.5">
                          <span className="text-xs font-bold text-gold">Statement B</span>
                          <p className="mt-1 font-medium text-text-main">{c.statement_b}</p>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-text-muted">{c.explanation}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {project.analysis?.ambiguities?.length > 0 && (
              <section className="card-editorial rounded-2xl p-6">
                <h2 className="font-display text-xl font-bold text-text-main">Detected Ambiguities</h2>
                <div className="mt-3 space-y-2.5">
                  {project.analysis.ambiguities.map((a, i) => (
                    <div key={i} className="rounded-xl border border-emerald-primary/20 bg-bg-secondary p-3.5 text-sm">
                      <span className="font-mono font-bold text-emerald-accent">“{a.term}”</span>
                      <p className="mt-1 text-text-muted">{a.reason}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <section className="card-editorial rounded-2xl p-6">
              <h2 className="font-display text-xl font-bold text-text-main">Original Client Input</h2>
              <pre className="mt-3 whitespace-pre-wrap rounded-xl border border-emerald-primary/20 bg-bg-secondary p-4 font-sans text-sm leading-relaxed text-text-main">
                {project.analysis?.source_text || 'No input recorded.'}
              </pre>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: Requirements Classification Engine */}
      {tab === 'requirements' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            {['All', 'Confirmed', 'Unclear', 'Missing'].map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setReqFilter(cls)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  reqFilter === cls
                    ? 'bg-emerald-primary text-bg'
                    : 'border border-emerald-primary/25 bg-surface text-text-muted hover:text-text-main'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
            {filteredReqs.map((r, idx) => {
              const isConfirmed = r.classification === 'Confirmed'
              const isUnclear = r.classification === 'Unclear'
              const Icon = isConfirmed ? CheckCircle2 : isUnclear ? AlertTriangle : HelpCircle
              const badgeColor = isConfirmed
                ? 'bg-emerald-primary/15 text-emerald-accent'
                : isUnclear
                  ? 'bg-gold/20 text-gold'
                  : 'bg-surface-elevated text-emerald-soft'

              return (
                <motion.article
                  key={r.id}
                  layout
                  initial={{ opacity: 0, y: 14, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.3, delay: Math.min(idx * 0.035, 0.28), ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -3 }}
                  className="card-editorial flex flex-col justify-between rounded-2xl p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${badgeColor}`}>
                        <Icon className="h-3.5 w-3.5" />
                        {r.classification}
                      </span>
                      <span className="font-mono text-xs text-text-muted">{r.req_code}</span>
                    </div>

                    <h3 className="mt-3 font-display text-base font-bold text-text-main">{r.description}</h3>

                    {r.evidence && (
                      <blockquote className="mt-2 rounded-lg border-l-4 border-emerald-primary bg-bg-secondary px-3 py-2 text-xs italic text-emerald-accent">
                        “{r.evidence}”
                      </blockquote>
                    )}

                    <p className="mt-2 text-xs leading-relaxed text-text-muted">{r.explanation}</p>
                    {r.notes && (
                      <p className="mt-2 rounded-lg bg-emerald-primary/10 px-2.5 py-1.5 text-xs text-emerald-accent">
                        Note: {r.notes}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-primary/15 pt-3 text-xs">
                    <select
                      aria-label={`Change classification for ${r.req_code}`}
                      value={r.classification}
                      onChange={(e) =>
                        runAction('Updating requirement...', async () => {
                          const updated = await api(`/projects/${project.id}/requirements/${r.id}`, 'PATCH', {
                            classification: e.target.value,
                          })
                          hydrate(updated)
                        })
                      }
                      className="br-input rounded-lg px-2 py-1 text-xs font-semibold"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Unclear">Unclear</option>
                      <option value="Missing">Missing</option>
                    </select>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAction('Updating status...', async () => {
                            const nextStatus = r.resolution_status === 'resolved' ? 'reopened' : 'resolved'
                            const updated = await api(`/projects/${project.id}/requirements/${r.id}`, 'PATCH', {
                              resolution_status: nextStatus,
                            })
                            hydrate(updated)
                          })
                        }
                        className="font-semibold text-emerald-accent underline"
                      >
                        {r.resolution_status === 'resolved' ? 'Reopen' : 'Mark resolved'}
                      </button>
                      {pendingDeleteReqId === r.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPendingDeleteReqId(null)
                              runAction('Removing requirement...', async () => {
                                const updated = await api(`/projects/${project.id}/requirements/${r.id}`, 'DELETE')
                                hydrate(updated)
                              })
                            }}
                            className="font-bold text-gold underline"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteReqId(null)}
                            className="text-text-muted hover:text-text-main"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Delete ${r.req_code}`}
                          onClick={() => setPendingDeleteReqId(r.id)}
                          className="text-text-muted hover:text-text-main"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              )
            })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* TAB 3: Clarification Engine */}
      {tab === 'clarifications' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-text-muted">
              Answer client questions below, then click <strong>Submit & Refine Brief</strong> to dynamically re-analyze.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const text = (project.clarification_questions || [])
                    .map((q) => `${q.q_code}: ${q.question_text}`)
                    .join('\n')
                  navigator.clipboard.writeText(text)
                  setNotice('Questions copied to clipboard.')
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-primary/35 bg-surface px-4 py-2 text-xs font-bold text-emerald-accent hover:bg-surface-elevated"
              >
                <ClipboardCopy className="h-3.5 w-3.5" /> Copy Questions
              </button>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() =>
                  runAction('Refining requirements & updating brief...', async () => {
                    const payload = Object.values(answers)
                    const updated = await api(`/projects/${project.id}/answers`, 'POST', {
                      answers: payload,
                      reanalyze: true,
                    })
                    hydrate(updated)
                    setNotice('Brief refined from client answers!')
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-primary px-5 py-2 text-xs font-bold text-bg hover:bg-emerald-accent disabled:opacity-40"
              >
                Submit & Refine Brief
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {(project.clarification_questions || []).map((q) => {
              const entry = answers[q.id] || { question_id: q.id, status: q.status, answer_text: '', skip_reason: '' }
              return (
                <div key={q.id} className="card-editorial rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-accent">{q.q_code}</span>
                      <span className="rounded-full bg-bg-secondary px-2.5 py-0.5 text-xs font-semibold text-text-main">
                        {q.category}
                      </span>
                      <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-xs font-bold uppercase text-gold">
                        {q.priority}
                      </span>
                    </div>
                    <select
                      aria-label={`Status for ${q.q_code}`}
                      value={entry.status}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [q.id]: { ...entry, status: e.target.value },
                        }))
                      }
                      className="br-input rounded-lg px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="unanswered">Unanswered</option>
                      <option value="answered">Answered</option>
                      <option value="undecided">Undecided</option>
                      <option value="skipped">Skipped</option>
                    </select>
                  </div>

                  <p className="mt-2 font-display text-base font-bold text-text-main">{q.question_text}</p>
                  {q.reason && <p className="mt-1 text-xs text-text-muted">Why this matters: {q.reason}</p>}

                  {q.choices?.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {q.choices.map((choice) => (
                        <button
                          key={choice}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.id]: { ...entry, status: 'answered', answer_text: choice },
                            }))
                          }
                          className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                            entry.answer_text === choice
                              ? 'border-emerald-primary bg-emerald-primary text-bg'
                              : 'border-emerald-primary/25 bg-bg-secondary text-text-main hover:border-emerald-accent'
                          }`}
                        >
                          {choice}
                        </button>
                      ))}
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={entry.answer_text}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.id]: {
                          ...entry,
                          status: e.target.value.trim() ? 'answered' : entry.status,
                          answer_text: e.target.value,
                        },
                      }))
                    }
                    placeholder="Enter client's answer..."
                    className="br-input mt-3 w-full rounded-xl p-3 text-sm"
                  />
                </div>
              )
            })}
          </div>

          <div className="card-editorial flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Add a custom clarification question..."
              className="br-input min-w-[240px] flex-1 rounded-xl px-3.5 py-2 text-sm"
            />
            <button
              type="button"
              disabled={!newQuestion.trim() || Boolean(busy)}
              onClick={() =>
                runAction('Adding question...', async () => {
                  const updated = await api(`/projects/${project.id}/clarifications`, 'POST', {
                    question_text: newQuestion.trim(),
                  })
                  setNewQuestion('')
                  hydrate(updated)
                })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-primary px-4 py-2 text-xs font-bold text-bg hover:bg-emerald-accent disabled:opacity-40"
            >
              <MessageSquarePlus className="h-4 w-4" /> Add Question
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Persistent Kyra Assistant Conversation */}
      {tab === 'chat' && (
        <div className="card-editorial space-y-4 rounded-2xl p-6">
          <div className="flex items-center justify-between gap-2 border-b border-gold/20 pb-3">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="h-5 w-5 text-gold" />
              <div>
                <h2 className="font-display text-xl font-bold text-text-main">Kyra Project Conversation</h2>
                <p className="text-xs text-text-muted">
                  Persisted per project — ask Kyra about unclear requirements, risks, or next steps.
                </p>
              </div>
            </div>
            {conversations[0]?.conversation_id && (
              <span className="font-mono text-[11px] text-text-muted">
                ID: {conversations[0].conversation_id.slice(0, 8)}
              </span>
            )}
          </div>

          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {conversations.length === 0 ? (
              <div className="rounded-xl border border-gold/20 bg-bg-secondary/60 p-5 text-center text-sm text-text-muted">
                No conversation messages yet. Ask Kyra anything about this project below!
              </div>
            ) : (
              conversations.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col rounded-2xl p-3.5 text-sm ${
                    m.role === 'user'
                      ? 'ml-auto max-w-[82%] bg-emerald-primary text-bg'
                      : 'mr-auto max-w-[86%] border border-gold/25 bg-bg-secondary text-text-main'
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-3 text-[11px] opacity-75">
                    <span className="font-bold uppercase">{m.role === 'user' ? 'You' : 'Kyra'}</span>
                    <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const msg = chatInput.trim()
              if (!msg || chatSending) return
              setChatSending(true)
              setError('')
              try {
                const updated = await api(`/projects/${project.id}/conversations`, 'POST', {
                  message: msg,
                  conversation_id: conversations[0]?.conversation_id || null,
                })
                setConversations(updated)
                try {
                  sessionStorage.setItem(`briefready-chat-${project.id}`, JSON.stringify(updated))
                } catch {
                  // ignore
                }
                setChatInput('')
              } catch (err) {
                setError(err.message)
              } finally {
                setChatSending(false)
              }
            }}
            className="flex flex-wrap gap-2.5 pt-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask Kyra about missing details, scope, or clarification strategy..."
              className="br-input min-w-[240px] flex-1 rounded-full px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={!chatInput.trim() || chatSending}
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-primary px-5 py-2.5 text-xs font-bold text-bg transition-all hover:opacity-90 disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
              {chatSending ? 'Sending...' : 'Send'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 5: Structured Brief & Export */}
      {tab === 'brief' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-accent" />
              <h2 className="font-display text-xl font-bold text-text-main">
                Project Brief (v{project.brief?.version_number || 1})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={Boolean(busy) || !briefDoc.trim()}
                onClick={() =>
                  runAction('Saving new brief version...', async () => {
                    const updated = await api(`/projects/${project.id}/brief`, 'PUT', {
                      markdown_content: briefDoc,
                      change_summary: 'Edited brief in workspace',
                    })
                    hydrate(updated)
                    setNotice('Saved new brief version.')
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-primary px-4 py-2 text-xs font-bold text-bg hover:bg-emerald-accent disabled:opacity-40"
              >
                <Save className="h-3.5 w-3.5" /> Save Version
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(briefDoc)
                  setNotice('Brief copied to clipboard.')
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-primary/35 bg-surface px-3.5 py-2 text-xs font-bold text-emerald-accent hover:bg-surface-elevated"
              >
                <ClipboardCopy className="h-3.5 w-3.5" /> Copy
              </button>

              {['pdf', 'docx', 'md', 'json'].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={async () => {
                    setError('')
                    try {
                      await downloadExport(project.id, fmt)
                      setNotice(`Exported ${fmt.toUpperCase()}.`)
                    } catch (e) {
                      setError(e.message)
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-emerald-primary/30 bg-surface px-3.5 py-2 text-xs font-bold uppercase text-text-main hover:border-emerald-accent"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-accent" />
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          <textarea
            aria-label="Editable project brief"
            rows={22}
            value={briefDoc}
            onChange={(e) => setBriefDoc(e.target.value)}
            className="br-input w-full rounded-2xl p-5 font-mono text-sm leading-relaxed"
          />

          {project.brief_versions?.length > 1 && (
            <div className="card-editorial rounded-2xl p-4">
              <p className="text-xs font-bold uppercase text-text-muted">Previous Versions</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {project.brief_versions.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setBriefDoc(v.markdown_content)}
                    className="rounded-full border border-emerald-primary/25 bg-bg-secondary px-3 py-1 text-xs font-semibold text-text-main hover:border-emerald-accent"
                  >
                    v{v.version_number} — {v.change_summary}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Audit History */}
      {tab === 'history' && (
        <div className="card-editorial rounded-2xl p-6">
          <div className="flex items-center gap-2 font-display text-xl font-bold text-text-main">
            <HistoryIcon className="h-5 w-5 text-emerald-accent" />
            Change & Audit History
          </div>
          <div className="mt-4 divide-y divide-emerald-primary/15">
            {(project.history || []).map((h) => (
              <div key={h.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-mono text-xs font-bold text-emerald-accent">{h.action}</span>
                  <span className="ml-2 text-xs text-text-muted">by {h.actor}</span>
                </div>
                <span className="text-xs text-text-muted">{new Date(h.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </main>
  )
}
