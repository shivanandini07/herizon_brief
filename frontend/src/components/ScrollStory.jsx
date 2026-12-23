import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { CheckCircle2, AlertTriangle, HelpCircle, FileText, MessageSquareMore, Sparkles } from 'lucide-react'
import Mascot from './Mascot'
import { useTheme } from '../context/ThemeContext'

gsap.registerPlugin(ScrollTrigger)

const STORY_STAGES = [
  {
    step: '01',
    title: 'A Vague Customer Request Arrives',
    mascot: 'curious',
    bobMsg: '“I need a modern online store ready in a month — not sure about payments.”',
    detail: 'Unstructured chats and emails hide missing scope, subjective aesthetics, and unstated constraints.',
    badge: 'Raw Input',
  },
  {
    step: '02',
    title: 'Kyra Extracts & Grounds Every Phrase',
    mascot: 'analysing',
    bobMsg: 'Checking every claim against exact verbatim quotes from the client.',
    detail: 'No silent assumptions. Claims without direct evidence in the source are never marked Confirmed.',
    badge: 'AI Extraction',
  },
  {
    step: '03',
    title: 'Confirmed, Unclear & Missing Emerge',
    mascot: 'guiding',
    bobMsg: 'I separated what is settled from what still needs your client’s decision.',
    detail: 'Product browsing is Confirmed; “modern” is Unclear; payment gateway is Missing (To be confirmed).',
    badge: 'Classification',
  },
  {
    step: '04',
    title: 'Targeted Clarification Questions',
    mascot: 'confused',
    bobMsg: 'Let’s ask only the questions that actually resolve ambiguity.',
    detail: 'Prioritized, non-repetitive questions linked directly to each Unclear or Missing requirement.',
    badge: 'Clarification',
  },
  {
    step: '05',
    title: 'Client Answers Resolve Ambiguity',
    mascot: 'happy',
    bobMsg: 'Client chose Stripe & minimalist editorial references — updating requirements!',
    detail: 'Re-analysis updates only affected requirements and preserves full version history.',
    badge: 'Re-Analysis',
  },
  {
    step: '06',
    title: 'A Development-Ready Brief Assembles',
    mascot: 'celebrating',
    bobMsg: 'Look at that! Your verified project brief is ready to export.',
    detail: 'Editable sections, audit trail, and branded PDF, DOCX, Markdown, and JSON exports.',
    badge: 'Ready Brief',
  },
]

export default function ScrollStory() {
  const wrapRef = useRef(null)
  const [active, setActive] = useState(0)
  const { animationsPaused } = useTheme()

  useEffect(() => {
    if (animationsPaused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const el = wrapRef.current
    if (!el) return

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: el,
        start: 'top top+=84',
        end: '+=1800',
        pin: true,
        scrub: 0.6,
        onUpdate: (self) => {
          const idx = Math.min(STORY_STAGES.length - 1, Math.floor(self.progress * STORY_STAGES.length))
          setActive(idx)
        },
      })
    }, wrapRef)

    return () => ctx.revert()
  }, [animationsPaused])

  const current = STORY_STAGES[active]

  return (
    <section ref={wrapRef} className="mx-auto max-w-7xl px-5 py-12">
      <div className="glass-panel rounded-3xl p-6 md:p-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gold">Scroll-Driven Product Story</p>
            <h2 className="mt-1 font-display text-2xl font-bold text-text-main md:text-3xl">
              Watch Vagueness Turn Into Clarity
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STORY_STAGES.map((st, idx) => (
              <button
                key={st.step}
                type="button"
                onClick={() => setActive(idx)}
                className={`rounded-full px-3 py-1 font-mono text-xs font-bold transition-all ${
                  active === idx
                    ? 'bg-emerald-primary text-bg shadow-xs'
                    : 'bg-surface-elevated text-text-muted hover:text-text-main'
                }`}
              >
                {st.step}
              </button>
            ))}
          </div>
        </div>

        {/* Progress bar */}
        <div className="mb-8 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
          <div
            className="h-full rounded-full bg-gold transition-all duration-300"
            style={{ width: `${((active + 1) / STORY_STAGES.length) * 100}%` }}
          />
        </div>

        <div className="grid items-center gap-8 md:grid-cols-12">
          <div className="flex flex-col items-center justify-center rounded-2xl border border-gold/25 bg-bg-secondary/75 p-6 md:col-span-4">
            <Mascot size={120} state={current.mascot} message={current.bobMsg} />
          </div>

          <div className="space-y-4 md:col-span-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-surface-elevated px-3 py-1 text-xs font-bold uppercase text-gold">
              <Sparkles className="h-3.5 w-3.5" />
              Stage {current.step} — {current.badge}
            </div>
            <h3 className="font-display text-2xl font-bold text-text-main md:text-3xl">{current.title}</h3>
            <p className="text-base leading-relaxed text-text-muted">{current.detail}</p>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <div
                className={`rounded-xl border p-3 text-xs transition-all ${
                  active >= 2 ? 'border-emerald-soft/45 bg-surface-elevated opacity-100' : 'border-gold/15 opacity-45'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-emerald-accent">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirmed
                </div>
                <p className="mt-1 text-text-muted">Product browsing & mobile access</p>
              </div>

              <div
                className={`rounded-xl border p-3 text-xs transition-all ${
                  active >= 2 ? 'border-gold/45 bg-surface-elevated opacity-100' : 'border-gold/15 opacity-45'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-gold">
                  <AlertTriangle className="h-3.5 w-3.5" /> Unclear
                </div>
                <p className="mt-1 text-text-muted">“Modern” aesthetic → {active >= 4 ? 'Resolved' : 'Needs refs'}</p>
              </div>

              <div
                className={`rounded-xl border p-3 text-xs transition-all ${
                  active >= 3 ? 'border-emerald-soft/45 bg-surface-elevated opacity-100' : 'border-gold/15 opacity-45'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-emerald-soft">
                  {active >= 5 ? <FileText className="h-3.5 w-3.5" /> : active >= 3 ? <MessageSquareMore className="h-3.5 w-3.5" /> : <HelpCircle className="h-3.5 w-3.5" />}
                  {active >= 5 ? 'Brief v2 Ready' : 'Clarification'}
                </div>
                <p className="mt-1 text-text-muted">{active >= 4 ? 'Stripe selected by client' : 'Payment gateway: TBC'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
