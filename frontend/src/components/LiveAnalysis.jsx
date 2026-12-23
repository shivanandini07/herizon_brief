import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { api } from '../services/api'
import Mascot from './Mascot'
import { highlightSource } from '../lib/highlight'
import { counterElements } from '../lib/counters'

// Real analysis: submits text to POST /api/analyze and animates the response that comes back.
// Nothing here is pre-written; every card, quote and question is taken from the API payload.

const EXAMPLE =
  "I need a modern e-commerce website for my business. Customers should be able to browse products and use it on mobile. I want it ready within one month. I don't know what payment options to use."

const COLUMNS = [
  { key: 'Confirmed', tone: 'emerald', hint: 'Stated explicitly, with an exact quote' },
  { key: 'Unclear', tone: 'gold', hint: 'Mentioned, but vague or unmeasured' },
  { key: 'Missing', tone: 'sage', hint: 'A decision the client has not made' },
]

const TONE = {
  emerald: { ring: 'border-emerald-accent/35', label: 'text-emerald-accent', bar: 'bg-emerald-accent' },
  gold: { ring: 'border-gold/40', label: 'text-gold', bar: 'bg-gold' },
  sage: { ring: 'border-sage/40', label: 'text-sage', bar: 'bg-sage' },
}

export default function LiveAnalysis() {
  const [text, setText] = useState('')
  const [status, setStatus] = useState('idle') // idle | loading | error | done
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [submitted, setSubmitted] = useState('')
  const [activeId, setActiveId] = useState(null)
  const rootRef = useRef(null)
  const scanRef = useRef(null)

  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const grouped = useMemo(() => {
    const reqs = result?.requirements ?? []
    return Object.fromEntries(COLUMNS.map((c) => [c.key, reqs.filter((r) => r.classification === c.key)]))
  }, [result])

  const quotes = useMemo(() => {
    const all = (result?.requirements ?? []).map((r) => r.evidence).filter(Boolean)
    return [...new Set(all)].sort((a, b) => b.length - a.length)
  }, [result])

  const segments = useMemo(() => highlightSource(submitted, quotes), [submitted, quotes])

  // Scanning line while the request is in flight.
  useEffect(() => {
    if (status !== 'loading' || reduced || !scanRef.current) return
    const tween = gsap.fromTo(
      scanRef.current,
      { yPercent: -120 },
      { yPercent: 420, duration: 1.6, ease: 'sine.inOut', repeat: -1 },
    )
    return () => tween.kill()
  }, [status, reduced])

  // Staged reveal of real results: counts, then columns, then questions.
  useEffect(() => {
    if (status !== 'done' || !rootRef.current) return
    const ctx = gsap.context(() => {
      if (reduced) return
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } })
      // Animate the counters from zero to the real counts returned by the API.
      counterElements(rootRef.current).forEach((el) => {
        const target = Number(el.dataset.target || 0)
        const obj = { n: 0 }
        gsap.to(obj, { n: target, duration: 0.9, delay: 0.2, ease: 'power2.out', onUpdate: () => { el.textContent = Math.round(obj.n) } })
      })
      tl.from('[data-highlight]', { backgroundSize: '0% 100%', duration: 1.1, stagger: 0.25 }, 0)
        .from('[data-col]', { y: 40, opacity: 0, duration: 1, stagger: 0.14 }, 0.4)
        .from('[data-question]', { x: -24, opacity: 0, duration: 0.8, stagger: 0.12 }, 0.9)
    }, rootRef)
    return () => ctx.revert()
  }, [status, result, reduced])

  async function runAnalysis(e) {
    e?.preventDefault()
    const body = text.trim()
    if (!body || status === 'loading') return
    setStatus('loading')
    setError('')
    setActiveId(null)
    setSubmitted(body)
    try {
      const data = await api('/analyze', 'POST', {
        title: 'Landing analysis',
        domain: 'Web Development',
        text: body,
        source_type: 'text',
      })
      setResult(data)
      setStatus('done')
    } catch (err) {
      setError(err.message || 'Analysis failed. Please try again.')
      setStatus('error')
    }
  }

  const counts = COLUMNS.map((c) => ({ ...c, n: grouped[c.key]?.length ?? 0 }))
  const questions = result?.clarification_questions ?? []
  const brief = result?.brief?.brief_data

  return (
    <section id="live-analysis" className="relative mx-auto max-w-7xl px-6 py-28 md:py-36" ref={rootRef}>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div>
          <p className="text-xs uppercase tracking-[0.28em] text-gold">Run it on a real request</p>
          <h2 className="mt-4 font-display text-4xl leading-[1.05] text-ivory md:text-5xl">
            Paste a messy client message. <span className="text-gold">Watch it resolve.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-ivory/70">
            Kyra sends your text to the live analysis engine. Every card, quote and question on the right comes from
            that response.
          </p>

          <form onSubmit={runAnalysis} className="mt-8">
            <label htmlFor="live-analysis-input" className="sr-only">Client request</label>
            <textarea
              id="live-analysis-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={7}
              maxLength={40000}
              placeholder="Paste a client request, chat message or email…"
              className="w-full resize-y rounded-2xl border border-ivory/15 bg-black/20 p-5 text-base leading-relaxed text-ivory placeholder:text-ivory/35 focus:border-gold/60 focus:outline-none"
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={!text.trim() || status === 'loading'}
                className="rounded-full bg-gold px-6 py-3 text-sm font-semibold text-ink transition disabled:cursor-not-allowed disabled:opacity-45"
              >
                {status === 'loading' ? 'Analysing…' : 'Analyse request'}
              </button>
              <button
                type="button"
                onClick={() => setText(EXAMPLE)}
                className="rounded-full border border-ivory/20 px-5 py-3 text-sm text-ivory/75 transition hover:border-gold/50 hover:text-ivory"
              >
                Use an example
              </button>
            </div>
          </form>

          {status === 'error' && (
            <div role="alert" className="mt-6 rounded-2xl border border-red-400/30 bg-red-950/30 p-5">
              <p className="text-sm text-red-200">{error}</p>
              <button
                type="button"
                onClick={() => runAnalysis()}
                className="mt-3 rounded-full border border-red-300/40 px-4 py-2 text-sm text-red-100 hover:bg-red-900/40"
              >
                Retry analysis
              </button>
            </div>
          )}

          <div className="mt-10 flex items-center gap-4">
            <Mascot
              size={64}
              state={status === 'loading' ? 'analysing' : status === 'done' ? 'happy' : status === 'error' ? 'confused' : 'idle'}
              trackCursor={false}
            />
            <p className="text-sm text-ivory/65" aria-live="polite">
              {status === 'idle' && 'Kyra is ready when you are.'}
              {status === 'loading' && 'Kyra is reading every sentence and checking each claim against your text.'}
              {status === 'error' && 'Kyra could not complete that analysis. Nothing was saved as a result.'}
              {status === 'done' && result && `Found ${counts[0].n} confirmed, ${counts[1].n} unclear and ${counts[2].n} missing items.`}
            </p>
          </div>
        </div>

        <div className="relative min-h-[28rem]">
          {status === 'idle' && (
            <div className="flex h-full min-h-[28rem] items-center justify-center rounded-3xl border border-dashed border-ivory/15 p-10 text-center text-ivory/45">
              Results appear here, drawn from the analysis response.
            </div>
          )}

          {status === 'loading' && (
            <div className="relative flex h-full min-h-[28rem] flex-col justify-between overflow-hidden rounded-3xl border border-ivory/15 bg-black/20 p-8">
              <div className="space-y-3">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-3 w-full animate-pulse rounded bg-ivory/10" style={{ width: `${92 - i * 14}%` }} />
                ))}
              </div>
              <div ref={scanRef} className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-transparent via-gold/25 to-transparent" />
              <p className="text-sm text-ivory/55">Classifying requirements…</p>
            </div>
          )}

          {status === 'done' && result && (
            <div className="space-y-8">
              <div className="rounded-3xl border border-ivory/15 bg-black/20 p-7">
                <p className="text-xs uppercase tracking-[0.24em] text-ivory/50">Source, with evidence highlighted</p>
                <p className="mt-4 whitespace-pre-wrap text-lg leading-relaxed text-ivory/85">
                  {segments.map((seg, i) =>
                    seg.quote ? (
                      <mark
                        key={i}
                        data-highlight
                        className="rounded px-1 text-ivory"
                        style={{
                          backgroundColor: 'transparent',
                          backgroundImage: 'linear-gradient(rgba(176,138,79,0.45), rgba(176,138,79,0.45))',
                          backgroundRepeat: 'no-repeat',
                          backgroundSize: '100% 100%',
                        }}
                      >
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={i}>{seg.text}</span>
                    ),
                  )}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {COLUMNS.map((col) => {
                  const items = grouped[col.key]
                  return (
                    <div key={col.key} data-col className={`rounded-2xl border ${TONE[col.tone].ring} bg-black/15 p-5`}>
                      <div className="flex items-baseline justify-between">
                        <p className={`text-xs font-semibold uppercase tracking-[0.2em] ${TONE[col.tone].label}`}>{col.key}</p>
                        <span data-count data-target={items.length} className="font-display text-3xl text-ivory">{items.length}</span>
                      </div>
                      <p className="mt-1 text-xs text-ivory/50">{col.hint}</p>
                      <ul className="mt-4 space-y-3">
                        {items.length === 0 && <li className="text-sm text-ivory/40">None identified.</li>}
                        {items.map((r) => {
                          const open = activeId === r.id
                          return (
                            <li key={r.id}>
                              <button
                                type="button"
                                onClick={() => setActiveId(open ? null : r.id)}
                                aria-expanded={open}
                                className="w-full text-left text-sm leading-snug text-ivory/90 hover:text-ivory"
                              >
                                {r.description}
                              </button>
                              {open && (
                                <div className="mt-2 space-y-2 border-l border-gold/40 pl-3 text-xs leading-relaxed text-ivory/65">
                                  {r.evidence && <p className="italic">“{r.evidence}”</p>}
                                  <p>{r.explanation}</p>
                                </div>
                              )}
                            </li>
                          )
                        })}
                      </ul>
                    </div>
                  )
                })}
              </div>

              {questions.length > 0 && (
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-gold">Clarification questions for the client</p>
                  <ol className="mt-4 space-y-3">
                    {questions.map((q, i) => (
                      <li key={q.id ?? i} data-question className="rounded-2xl border border-ivory/12 bg-black/15 p-5">
                        <p className="text-base text-ivory">{q.question_text}</p>
                        <p className="mt-2 text-xs text-ivory/50">
                          {q.category} · {q.priority} priority
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {brief && (
                <div className="rounded-3xl border border-gold/30 bg-black/20 p-7" data-question>
                  <p className="text-xs uppercase tracking-[0.24em] text-gold">Generated brief</p>
                  <h3 className="mt-3 font-display text-2xl text-ivory">{brief.project_title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-ivory/75">{brief.project_overview}</p>
                  {brief.project_readiness_summary && (
                    <p className="mt-4 text-sm text-ivory/60">
                      <span className="text-gold">Readiness: </span>
                      {brief.project_readiness_summary}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
