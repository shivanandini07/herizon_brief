import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { MessageCircle, X, ArrowRight } from 'lucide-react'
import Mascot from './Mascot'

const ROUTE_GUIDANCE = [
  {
    match: /^\/$/,
    state: 'idle',
    title: 'Welcome to BriefReady',
    tip: 'Hey! Tell me about your project. Even a rough idea is a great starting point.',
    ctaLabel: 'Start a Brief',
    ctaTo: '/app',
  },
  {
    match: /^\/app/,
    state: 'curious',
    title: 'Input Studio',
    tip: "I'm listening. Paste messy chats, drop screenshots, or record a voice note.",
    ctaLabel: 'View Saved Projects',
    ctaTo: '/history',
  },
  {
    match: /^\/(result|project)/,
    state: 'guiding',
    title: 'Clarification & Brief',
    tip: "Let's answer any open questions together, then export your verified brief.",
    ctaLabel: 'New Analysis',
    ctaTo: '/app',
  },
  {
    match: /^\/history/,
    state: 'happy',
    title: 'Project Archive',
    tip: 'Pick any saved project to resume clarification or download updated brief versions.',
    ctaLabel: 'New Project',
    ctaTo: '/app',
  },
  {
    match: /^\/settings/,
    state: 'thinking',
    title: 'System Diagnostics',
    tip: 'Check live AI provider health or switch between Warm Ivory and Deep Forest themes.',
    ctaLabel: 'Go to Workspace',
    ctaTo: '/app',
  },
]

export default function KyraCompanion() {
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  const guide = ROUTE_GUIDANCE.find((g) => g.match.test(pathname)) || ROUTE_GUIDANCE[0]

  return (
    <div className="no-print fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ duration: 0.22 }}
            className="glass-panel w-72 rounded-2xl p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="h-4 w-4 text-gold" />
                <span className="font-display text-sm font-bold text-text-main">{guide.title}</span>
              </div>
              <button
                type="button"
                aria-label="Hide Kyra assistant"
                onClick={() => setDismissed(true)}
                className="rounded-lg p-1 text-text-muted hover:text-text-main"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-text-muted">{guide.tip}</p>
            <div className="mt-3 flex items-center justify-between border-t border-gold/20 pt-2.5 text-xs">
              <span className="text-[11px] font-semibold text-emerald-soft">Confirmed • Unclear • Missing</span>
              <Link
                to={guide.ctaTo}
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 font-bold text-gold hover:underline"
              >
                {guide.ctaLabel} <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close Kyra companion' : 'Open Kyra companion'}
        className="glass-panel flex items-center gap-2 rounded-full px-3 py-1.5 shadow-lg transition-transform hover:scale-105"
      >
        <Mascot size={36} state={guide.state} trackCursor />
        <span className="hidden pr-1 font-display text-xs font-bold text-text-main sm:inline">Kyra</span>
      </button>
    </div>
  )
}
