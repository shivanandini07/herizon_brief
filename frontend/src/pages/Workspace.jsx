import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import MagneticButton from '../components/MagneticButton'
import {
  AlertCircle,
  CheckCircle2,
  FolderKanban,
  Image as ImageIcon,
  Loader2,
  Mic,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from 'lucide-react'
import Mascot from '../components/Mascot'
import useRecorder from '../hooks/useRecorder'
import { api, fileForm } from '../services/api'

const DOMAINS = [
  'Web Development',
  'Mobile Applications',
  'AI/ML',
  'Business Platforms',
  'Healthcare',
  'Education',
  'FinTech',
  'E-commerce',
  'Custom',
]

const SAMPLE_REQUEST =
  "I need a modern e-commerce website for my business. Customers should be able to browse products and use it on mobile. I want it ready within one month. I don't know what payment options to use."

export default function Workspace() {
  const navigate = useNavigate()
  const mic = useRecorder()

  const [title, setTitle] = useState('')
  const [domain, setDomain] = useState('Web Development')
  const [customDomain, setCustomDomain] = useState('')
  const [text, setText] = useState('')

  const [images, setImages] = useState([])
  const [transcript, setTranscript] = useState('')
  const [uploadedAudio, setUploadedAudio] = useState(null)

  const [busyStage, setBusyStage] = useState('')
  const [error, setError] = useState('')
  const [aiStatus, setAiStatus] = useState(null)
  const [recentProjects, setRecentProjects] = useState([])

  useEffect(() => {
    api('/health')
      .then(setAiStatus)
      .catch(() => setAiStatus({ ai_configured: false }))
    api('/projects?sort=recent')
      .then((rows) => setRecentProjects(rows.slice(0, 3)))
      .catch(() => {})
  }, [])

  const previewsRef = useRef(new Set())
  useEffect(() => {
    const active = previewsRef.current
    return () => {
      active.forEach((url) => URL.revokeObjectURL(url))
      active.clear()
    }
  }, [])

  const effectiveDomain = domain === 'Custom' ? customDomain.trim() || 'Custom' : domain
  const activeAudio =
    uploadedAudio ||
    (mic.blob
      ? {
          blob: mic.blob,
          url: mic.url,
          name: `BriefReady_${(title.trim() || 'Project').replace(/[^a-zA-Z0-9_-]+/g, '_')}_VoiceNote_001.webm`,
          mimeType: mic.mimeType,
        }
      : null)

  function handlePickImages(fileList) {
    setError('')
    const next = []
    for (const file of Array.from(fileList || [])) {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        setError('Only PNG, JPEG, or WebP images are supported.')
        continue
      }
      if (file.size > 10 * 1024 * 1024) {
        setError(`"${file.name}" exceeds the 10 MB limit.`)
        continue
      }
      const preview = URL.createObjectURL(file)
      previewsRef.current.add(preview)
      next.push({ file, preview, extractedText: '' })
    }
    if (next.length) setImages((prev) => [...prev, ...next])
  }

  function removeImage(index) {
    setImages((prev) => {
      const target = prev[index]
      if (target) {
        URL.revokeObjectURL(target.preview)
        previewsRef.current.delete(target.preview)
      }
      return prev.filter((_, i) => i !== index)
    })
  }

  async function extractImageAt(index) {
    const item = images[index]
    if (!item) return
    setError('')
    setBusyStage(`Reading requirements from ${item.file.name}...`)
    try {
      const res = await api('/analyze/image', 'POST', fileForm(item.file, item.file.name))
      setImages((prev) => prev.map((img, i) => (i === index ? { ...img, extractedText: res.text } : img)))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyStage('')
    }
  }

  function downloadAudioFile() {
    if (!activeAudio?.url) return
    const a = document.createElement('a')
    a.href = activeAudio.url
    a.download = activeAudio.name
    a.click()
  }

  function downloadTranscriptTxt() {
    if (!transcript.trim()) return
    const slug = (title.trim() || 'Project').replace(/[^a-zA-Z0-9_-]+/g, '_')
    const url = URL.createObjectURL(new Blob([transcript], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `BriefReady_${slug}_Transcript_001.txt`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function transcribeVoice() {
    if (!activeAudio?.blob) return
    setError('')
    setBusyStage('Transcribing English voice note...')
    try {
      const res = await api('/analyze/audio', 'POST', fileForm(activeAudio.blob, activeAudio.name))
      setTranscript((prev) => [prev, res.text].filter(Boolean).join('\n'))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyStage('')
    }
  }

  const combinedParts = [
    text.trim(),
    ...images.map((img) => img.extractedText.trim()).filter(Boolean),
    transcript.trim(),
  ].filter(Boolean)

  const canAnalyze = combinedParts.length > 0 && !busyStage

  async function handleAnalyze() {
    if (!canAnalyze) return
    setError('')
    const hasImages = images.some((i) => i.extractedText.trim())
    const hasAudio = Boolean(transcript.trim())
    const sourceType =
      (text.trim() && (hasImages || hasAudio)) || (hasImages && hasAudio)
        ? 'combined'
        : hasImages
          ? 'image'
          : hasAudio
            ? 'audio'
            : 'text'

    try {
      setBusyStage('Analysing requirements, checking evidence, and generating structured brief...')
      const result = await api('/analyze', 'POST', {
        title: title.trim() || 'Untitled Project',
        domain: effectiveDomain,
        text: combinedParts.join('\n\n'),
        source_type: sourceType,
      })
      navigate(`/result/${result.id}`)
    } catch (err) {
      setError(err.message)
      setBusyStage('')
    }
  }

  const mascotState = busyStage
    ? 'analysing'
    : mic.recording
      ? 'listening'
      : error || mic.error
        ? 'error'
        : text.trim().length > 0
          ? 'curious'
          : 'idle'

  const mascotMessage = busyStage
    ? 'I’m checking your requirements for missing details and evidence...'
    : mic.recording
      ? 'Listening carefully! Speak naturally about your project.'
      : error || mic.error
        ? 'Something needs attention — check the notice below.'
        : text.trim().length > 0
          ? 'Great start! Add screenshots or voice notes if you have them, or click Analyze.'
          : 'Hey! Paste a client message, upload a screenshot, or record a voice note.'

  return (
    <main className="mx-auto max-w-5xl px-5 py-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot size={76} state={mascotState} />
          <div>
            <h1 className="font-display text-3xl font-bold text-text-main">Requirements Workspace</h1>
            <p className="text-sm font-medium text-emerald-accent">{mascotMessage}</p>
          </div>
        </div>
        <Link
          to="/history"
          className="inline-flex items-center gap-2 rounded-full border border-emerald-primary/35 bg-surface/70 px-4 py-2 text-sm font-semibold text-text-main hover:border-emerald-accent"
        >
          <FolderKanban className="h-4 w-4 text-emerald-accent" />
          Saved Projects
        </Link>
      </div>

      {recentProjects.length > 0 && (
        <section className="mb-6">
          <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-text-muted">Recent Projects</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {recentProjects.map((rp) => (
              <Link key={rp.id} to={`/result/${rp.id}`} className="card-editorial rounded-2xl p-3.5">
                <span className="text-[11px] font-bold uppercase text-emerald-accent">{rp.domain}</span>
                <p className="mt-0.5 truncate font-display text-sm font-bold text-text-main">{rp.title}</p>
                <p className="mt-1 text-xs text-text-muted">
                  {rp.confirmed_count} Confirmed • {rp.open_questions_count} Open Qs
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {aiStatus && !aiStatus.ai_configured && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-gold/50 bg-gold/15 p-4 text-sm text-text-main">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
          <div>
            <p className="font-bold">AI connection not configured on the backend</p>
            <p className="text-text-muted">
              Set <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code> in the server environment to run live AI analyses.
            </p>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Project Metadata */}
        <section className="card-editorial rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-text-main">1. Project Context</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="proj-title" className="block text-sm font-semibold text-text-muted">
                Project Title (optional — AI can infer if blank)
              </label>
              <input
                id="proj-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Retail Storefront Redesign"
                className="br-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="proj-domain" className="block text-sm font-semibold text-text-muted">
                Domain / Category
              </label>
              <select
                id="proj-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                className="br-input mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-sm"
              >
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {domain === 'Custom' && (
                <input
                  type="text"
                  value={customDomain}
                  onChange={(e) => setCustomDomain(e.target.value)}
                  placeholder="Enter custom category"
                  className="br-input mt-2 w-full rounded-xl px-3.5 py-2 text-sm"
                />
              )}
            </div>
          </div>
        </section>

        {/* Text Input */}
        <section className="card-editorial rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="client-request" className="font-display text-lg font-bold text-text-main">
              2. Client Request (Text)
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setText(SAMPLE_REQUEST)}
                className="rounded-full border border-emerald-primary/40 px-3.5 py-1.5 text-xs font-semibold text-emerald-accent hover:bg-emerald-primary/10"
              >
                Load sample request
              </button>
              <button
                type="button"
                disabled={!text}
                onClick={() => setText('')}
                className="rounded-full border border-emerald-primary/20 px-3.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text-main disabled:opacity-40"
              >
                Clear
              </button>
            </div>
          </div>
          <textarea
            id="client-request"
            rows={7}
            maxLength={40000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste an unstructured email, chat message, or meeting notes..."
            className="br-input mt-3 w-full rounded-xl p-4 text-sm leading-relaxed"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-text-muted">
            <span>Unstructured messages are welcome — no rigid template required.</span>
            <span>{text.length.toLocaleString()} / 40,000 chars</span>
          </div>
        </section>

        {/* Multimodal: Image + Voice */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Image Input */}
          <section
            data-cursor="drop"
            className="card-editorial rounded-2xl p-6"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault()
              handlePickImages(e.dataTransfer.files)
            }}
          >
            <div className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-emerald-accent" />
              <h2 className="font-display text-lg font-bold text-text-main">3. Reference Images</h2>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Drag & drop screenshots, wireframes, or design specs (PNG, JPEG, WebP up to 10 MB).
            </p>

            <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-primary/35 bg-bg-secondary/60 px-4 py-5 text-sm font-semibold text-emerald-accent transition-colors hover:border-emerald-accent">
              <Upload className="h-4 w-4" />
              <span>Choose or drop image(s)</span>
              <input
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handlePickImages(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>

            {images.length > 0 && (
              <div className="mt-4 space-y-3">
                {images.map((img, idx) => (
                  <div key={img.preview} className="rounded-xl border border-emerald-primary/25 bg-bg-secondary/70 p-3">
                    <div className="flex items-center gap-3">
                      <img src={img.preview} alt={img.file.name} className="h-14 w-14 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-bold text-text-main">{img.file.name}</p>
                        <p className="text-xs text-text-muted">{(img.file.size / 1024).toFixed(1)} KB</p>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyStage)}
                        onClick={() => extractImageAt(idx)}
                        className="rounded-full bg-emerald-primary px-3 py-1.5 text-xs font-bold text-bg transition-all hover:opacity-90 disabled:opacity-40"
                      >
                        Extract
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        aria-label="Remove image"
                        className="rounded-lg p-1.5 text-text-muted hover:text-text-main"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={img.extractedText}
                      onChange={(e) =>
                        setImages((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, extractedText: e.target.value } : item))
                        )
                      }
                      placeholder="Extracted visual requirements (editable)..."
                      className="br-input mt-2 w-full rounded-lg p-2 text-xs"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Voice Input */}
          <section className="card-editorial rounded-2xl p-6">
            <div className="flex items-center gap-2">
              <Mic className="h-5 w-5 text-emerald-accent" />
              <h2 className="font-display text-lg font-bold text-text-main">4. English Voice Note</h2>
            </div>
            <p className="mt-1 text-xs text-text-muted">
              Record a spoken project request, play it back, download it, or transcribe it.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {!mic.recording ? (
                <button
                  type="button"
                  onClick={() => {
                    setUploadedAudio(null)
                    mic.start()
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-emerald-primary/40 bg-bg-secondary px-4 py-2 text-sm font-semibold text-emerald-accent hover:bg-emerald-primary hover:text-bg"
                >
                  <Mic className="h-4 w-4" />
                  Start recording
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={mic.paused ? mic.resume : mic.pause}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-elevated px-4 py-2 text-xs font-bold text-text-main"
                  >
                    {mic.paused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    onClick={mic.stop}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-bold text-bg"
                  >
                    <Square className="h-3.5 w-3.5" /> Stop
                  </button>
                </>
              )}
              <span className="font-mono text-sm font-semibold text-text-main">
                {Math.floor(mic.seconds / 60)}:{String(mic.seconds % 60).padStart(2, '0')}
              </span>
              <label className="ml-auto cursor-pointer rounded-full border border-emerald-primary/30 px-3 py-1.5 text-xs font-semibold text-text-muted hover:border-emerald-accent hover:text-text-main">
                Upload audio
                <input
                  type="file"
                  accept="audio/webm,audio/mp4,audio/ogg,audio/wav,audio/mpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (f.size > 10 * 1024 * 1024) {
                      setError('Audio file exceeds 10 MB limit.')
                      return
                    }
                    mic.remove()
                    setUploadedAudio({ blob: f, url: URL.createObjectURL(f), name: f.name, mimeType: f.type })
                    e.target.value = ''
                  }}
                />
              </label>
            </div>

            {mic.recording && (
              <div
                className="mt-3 flex h-10 items-center gap-1 rounded-xl bg-bg-secondary px-3"
                aria-label="Live voice waveform"
              >
                {mic.levels.map((h, i) => (
                  <div
                    key={i}
                    className="w-1.5 rounded-full bg-emerald-accent transition-all duration-75"
                    style={{ height: `${h}px` }}
                  />
                ))}
              </div>
            )}

            {activeAudio?.url && (
              <div className="mt-4 space-y-2.5 rounded-xl border border-emerald-primary/25 bg-bg-secondary/75 p-3">
                <audio controls src={activeAudio.url} className="w-full" />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={Boolean(busyStage)}
                    onClick={transcribeVoice}
                    className="rounded-full bg-emerald-primary px-3.5 py-1.5 text-xs font-bold text-bg transition-all hover:opacity-90 disabled:opacity-40"
                  >
                    Transcribe to text
                  </button>
                  <button
                    type="button"
                    onClick={downloadAudioFile}
                    className="rounded-full border border-emerald-primary/40 px-3.5 py-1.5 text-xs font-semibold text-emerald-accent hover:bg-emerald-primary/10"
                  >
                    Download audio
                  </button>
                  {transcript.trim() && (
                    <button
                      type="button"
                      onClick={downloadTranscriptTxt}
                      className="rounded-full border border-emerald-primary/30 px-3.5 py-1.5 text-xs font-semibold text-text-main hover:border-emerald-accent"
                    >
                      Download .txt
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      mic.remove()
                      setUploadedAudio(null)
                    }}
                    className="rounded-full border border-emerald-primary/20 px-3.5 py-1.5 text-xs font-semibold text-text-muted hover:text-text-main"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}

            {mic.error && (
              <p role="alert" className="mt-3 text-xs font-semibold text-gold">
                {mic.error}
              </p>
            )}

            <label htmlFor="voice-transcript" className="mt-4 block text-xs font-semibold text-text-muted">
              Voice Transcript (editable)
            </label>
            <textarea
              id="voice-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Transcribed speech will appear here..."
              className="br-input mt-1.5 w-full rounded-xl p-3 text-xs"
            />
          </section>
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-2xl border border-gold bg-gold/15 p-4 text-sm font-semibold text-text-main">
            <AlertCircle className="h-5 w-5 shrink-0 text-gold" />
            <span>{error}</span>
          </div>
        )}

        <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div className="flex items-center gap-2.5 text-sm text-text-muted">
            {busyStage ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-emerald-accent" />
                <span className="font-semibold text-emerald-accent">{busyStage}</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-5 w-5 text-emerald-accent" />
                <span>
                  Ready inputs: {combinedParts.length > 0 ? `${combinedParts.length} source block(s)` : 'Waiting for input'}
                </span>
              </>
            )}
          </div>
          <MagneticButton
            type="button"
            disabled={!canAnalyze}
            onClick={handleAnalyze}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-primary px-7 py-3 text-sm font-bold text-bg shadow-sm transition-all hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles className="h-4 w-4" />
            {busyStage ? 'Analysing...' : 'Analyze Brief with AI'}
          </MagneticButton>
        </div>
      </div>
    </main>
  )
}
