import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { CheckCircle2, AlertTriangle, HelpCircle, FileText, ArrowRight } from 'lucide-react'
import Mascot from './Mascot'
import { useTheme } from '../context/ThemeContext'

const STAGES = [
  { id: 'vague', label: '1. Vague Client Request', mascot: 'curious', msg: 'Even a rough idea is a great starting point!' },
  { id: 'analyze', label: '2. AI Extraction & Evidence Check', mascot: 'analysing', msg: 'Checking every phrase against exact client quotes...' },
  { id: 'classify', label: '3. Confirmed / Unclear / Missing', mascot: 'guiding', msg: 'I found a few things we should clarify first.' },
  { id: 'brief', label: '4. Structured Brief Ready', mascot: 'celebrating', msg: 'Your brief is ready! Let’s review it together.' },
]

export default function SignatureSequence() {
  const [step, setStep] = useState(0)
  const [paused, setPaused] = useState(false)
  const { animationsPaused } = useTheme()

  useEffect(() => {
    if (paused || animationsPaused) return
    const timer = setInterval(() => {
      setStep((s) => (s + 1) % STAGES.length)
    }, 3600)
    return () => clearInterval(timer)
  }, [paused, animationsPaused])

  const current = STAGES[step]

  return (
    <div
      className="glass-panel relative overflow-hidden rounded-3xl p-6 md:p-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-emerald-primary/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-accent">
          Example Transformation
        </span>
        <div className="flex flex-wrap gap-1.5">
          {STAGES.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded-full px-3 py-1 text-xs font-bold transition-all ${
                step === idx
                  ? 'bg-emerald-primary text-bg shadow-sm'
                  : 'bg-surface-elevated text-text-muted hover:text-text-main'
              }`}
            >
              {idx + 1}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-center gap-6 md:grid-cols-[180px_1fr]">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-primary/20 bg-bg-secondary/80 p-4">
          <Mascot size={86} state={current.mascot} message={current.msg} />
          <span className="mt-2 text-center text-xs font-bold text-emerald-accent">{current.label}</span>
        </div>

        <div className="min-h-[210px]">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div
                key="vague"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="space-y-3"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-soft">Raw Client Message</p>
                <blockquote className="rounded-2xl border border-emerald-primary/25 bg-surface/80 p-4 font-display text-lg leading-relaxed text-text-main">
                  “I need a <span className="evidence-highlight">modern</span> e-commerce website for my business.
                  Customers should <span className="evidence-highlight">browse products</span> and use it on{' '}
                  <span className="evidence-highlight">mobile</span>. Ready in{' '}
                  <span className="evidence-highlight">one month</span>. Not sure about payments.”
                </blockquote>
                <p className="text-sm text-text-muted">
                  Kyra spots unverified assumptions, subjective terms, and missing decisions before development starts.
                </p>
              </motion.div>
            )}

            {step === 1 && (
              <motion.div
                key="analyze"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="space-y-3"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-soft">Fragment Extraction & Grounding</p>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['"browse products"', 'Explicit feature'],
                    ['"use it on mobile"', 'Explicit platform'],
                    ['"within one month"', 'Constraint'],
                    ['"modern"', 'Subjective term'],
                    ['Payment gateway', 'Unresolved gap'],
                  ].map(([quote, tag]) => (
                    <div key={quote} className="rounded-xl border border-emerald-primary/25 bg-surface/85 px-3 py-2 text-sm">
                      <span className="font-mono text-xs font-semibold text-emerald-accent">{quote}</span>
                      <span className="ml-2 text-xs text-text-muted">• {tag}</span>
                    </div>
                  ))}
                </div>
                <p className="text-sm text-text-muted">
                  Every requirement is checked against exact quotes from the client’s message.
                </p>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="classify"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="grid gap-3 sm:grid-cols-3"
              >
                <div className="rounded-2xl border border-emerald-primary/35 bg-emerald-primary/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-accent">
                    <CheckCircle2 className="h-4 w-4" /> CONFIRMED
                  </div>
                  <p className="mt-2 text-sm font-semibold text-text-main">Product browsing on mobile</p>
                  <p className="mt-1 text-xs text-text-muted">Supported by exact client quote.</p>
                </div>
                <div className="rounded-2xl border border-gold/40 bg-gold/10 p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-gold">
                    <AlertTriangle className="h-4 w-4" /> UNCLEAR
                  </div>
                  <p className="mt-2 text-sm font-semibold text-text-main">“Modern” aesthetic</p>
                  <p className="mt-1 text-xs text-text-muted">Needs visual references.</p>
                </div>
                <div className="rounded-2xl border border-emerald-soft/30 bg-surface-elevated p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-soft">
                    <HelpCircle className="h-4 w-4" /> MISSING
                  </div>
                  <p className="mt-2 text-sm font-semibold text-text-main">Payment gateway</p>
                  <p className="mt-1 text-xs text-text-muted">Marked “To be confirmed”.</p>
                </div>
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="brief"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.35 }}
                className="rounded-2xl border border-emerald-primary/30 bg-surface/90 p-4 shadow-sm"
              >
                <div className="flex items-center justify-between border-b border-emerald-primary/15 pb-2">
                  <div className="flex items-center gap-2 font-display font-bold text-emerald-accent">
                    <FileText className="h-4 w-4" />
                    Structured Project Brief — v1
                  </div>
                  <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-xs font-bold text-gold">
                    Editable & Exportable
                  </span>
                </div>
                <ul className="mt-3 space-y-1.5 text-sm text-text-main">
                  <li><strong>Scope:</strong> E-commerce storefront with mobile product browsing</li>
                  <li><strong>Timeline:</strong> 1 month (confirmed)</li>
                  <li><strong>Payments:</strong> <em>To be confirmed</em> (Question #1 queued for client)</li>
                </ul>
                <div className="mt-3 flex items-center gap-1.5 text-xs font-bold text-emerald-accent">
                  Export as PDF, DOCX, Markdown, or JSON <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
