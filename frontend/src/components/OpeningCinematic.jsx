import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, AnimatePresence } from 'motion/react'
import { ArrowDown, ArrowRight } from 'lucide-react'
import Mascot from './Mascot'
import MagneticButton from './MagneticButton'
import { useTheme } from '../context/ThemeContext'

gsap.registerPlugin(ScrollTrigger)

const BRAND_LETTERS = ['B', 'R', 'I', 'E', 'F', 'R', 'E', 'A', 'D', 'Y']

const KYRA_STATES = [
  { state: 'happy', bubble: 'Hi, I’m Kyra. Welcome to BriefReady — let’s bring clarity to your next project.' },
  { state: 'curious', bubble: 'Share a messy client chat and watch vagueness unfold into clarity.' },
  { state: 'analysing', bubble: 'Every Confirmed requirement is grounded in an exact quote.' },
  { state: 'guiding', bubble: 'Scroll down to explore the journey, or click Enter BriefReady.' },
]

export default function OpeningCinematic() {
  const sectionRef = useRef(null)
  const introOverlayRef = useRef(null)
  const portalRef = useRef(null)
  const kyraWrapRef = useRef(null)
  const paperLeftRef = useRef(null)
  const paperRightRef = useRef(null)
  const navigate = useNavigate()
  const { animationsPaused } = useTheme()

  const [kyraIdx, setKyraIdx] = useState(0)
  const [enteringApp, setEnteringApp] = useState(false)
  const [introActive, setIntroActive] = useState(() => {
    try {
      return !sessionStorage.getItem('briefready-intro-seen')
    } catch {
      return true
    }
  })

  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (animationsPaused || reduced) {
      setIntroActive(false)
      return
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'expo.out' },
        onComplete: () => {
          setIntroActive(false)
          try {
            sessionStorage.setItem('briefready-intro-seen', '1')
          } catch {
            // ignore
          }
          ScrollTrigger.refresh()
        },
      })

      if (introOverlayRef.current && introActive) {
        // Full-screen Casa di Solare-inspired Intro Curtain
        tl.fromTo(
          '.intro-kyra',
          { opacity: 0, scale: 0.7, y: 36, filter: 'blur(12px)' },
          { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', duration: 1.35 }
        )
          .fromTo(
            '.intro-letter',
            { yPercent: 120, opacity: 0, filter: 'blur(8px)', letterSpacing: '0.5em' },
            { yPercent: 0, opacity: 1, filter: 'blur(0px)', letterSpacing: '0.28em', duration: 0.95, stagger: 0.055 },
            0.55
          )
          .fromTo(
            '.intro-tagline',
            { opacity: 0, y: 12 },
            { opacity: 1, y: 0, duration: 0.8 },
            1.25
          )
          .to(
            introOverlayRef.current,
            {
              clipPath: 'circle(0% at 50% 50%)',
              opacity: 0,
              duration: 1.05,
              ease: 'expo.inOut',
            },
            2.35
          )
      }

      // Main Hero Stage Choreography
      const heroStart = introOverlayRef.current && introActive ? 2.85 : 0.1
      tl.fromTo(
        portalRef.current,
        { clipPath: 'circle(16% at 50% 44%)', scale: 0.93, opacity: 0.5 },
        { clipPath: 'circle(95% at 50% 50%)', scale: 1, opacity: 1, duration: 1.5 },
        heroStart
      )
        .fromTo(
          kyraWrapRef.current,
          { opacity: 0, y: 30, scale: 0.88 },
          { opacity: 1, y: 0, scale: 1, duration: 1.2 },
          heroStart + 0.15
        )
        .fromTo(
          '.brand-letter',
          { yPercent: 115, rotateX: -55, opacity: 0 },
          { yPercent: 0, rotateX: 0, opacity: 1, duration: 0.9, stagger: 0.045 },
          heroStart + 0.2
        )
        .fromTo(
          paperLeftRef.current,
          { opacity: 0, x: 48, rotate: 6 },
          { opacity: 1, x: 0, rotate: -2, duration: 1.1 },
          heroStart + 0.35
        )
        .fromTo(
          paperRightRef.current,
          { opacity: 0, x: -48, rotate: -6 },
          { opacity: 1, x: 0, rotate: 2, duration: 1.1 },
          heroStart + 0.45
        )
        .fromTo(
          '.opening-headline',
          { opacity: 0, y: 24, filter: 'blur(6px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.0 },
          heroStart + 0.55
        )
        .fromTo(
          '.opening-subcopy',
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.9 },
          heroStart + 0.75
        )
        .fromTo(
          '.opening-actions',
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.8 },
          heroStart + 0.9
        )

      // Scroll-controlled depth & parallax
      gsap.to(portalRef.current, {
        scale: 0.92,
        y: -52,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      })

      gsap.to(paperLeftRef.current, {
        x: -64,
        rotate: -7,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      })

      gsap.to(paperRightRef.current, {
        x: 64,
        rotate: 7,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: 0.8,
        },
      })
    }, sectionRef)

    return () => ctx.revert()
  }, [animationsPaused])

  function handleSkipIntro() {
    setIntroActive(false)
    try {
      sessionStorage.setItem('briefready-intro-seen', '1')
    } catch {
      // ignore
    }
  }

  function handleEnterApp() {
    if (animationsPaused) {
      navigate('/app')
      return
    }
    setEnteringApp(true)
    setTimeout(() => navigate('/app'), 420)
  }

  const currentKyra = KYRA_STATES[kyraIdx]

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-screen flex-col items-center justify-center overflow-x-clip px-5 pb-14 pt-8"
    >
      {/* Full-Screen Cinematic Opening Curtain */}
      <AnimatePresence>
        {introActive && (
          <div
            ref={introOverlayRef}
            style={{ clipPath: 'circle(100% at 50% 50%)' }}
            className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#102F27] px-6 text-center text-[#F2EBDD]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-[420px] w-[420px] rounded-full opacity-30 blur-3xl"
              style={{ background: 'radial-gradient(circle, #B08A4F 0%, #185844 55%, transparent 75%)' }}
            />
            <div className="intro-kyra relative z-10">
              <Mascot size={146} state="happy" trackCursor />
            </div>
            <div className="relative z-10 mt-6 flex flex-wrap justify-center gap-1.5 font-display text-2xl font-bold tracking-[0.28em] text-[#B08A4F] sm:text-4xl">
              {BRAND_LETTERS.map((ch, idx) => (
                <span key={idx} className="inline-block overflow-hidden">
                  <span className="intro-letter inline-block">{ch}</span>
                </span>
              ))}
            </div>
            <p className="intro-tagline relative z-10 mt-4 text-sm tracking-widest text-[#F2EBDD]/80 uppercase">
              Clarity Before Development
            </p>
            <button
              type="button"
              onClick={handleSkipIntro}
              className="relative z-10 mt-8 rounded-full border border-[#B08A4F]/40 px-4 py-1.5 text-xs font-semibold text-[#F2EBDD]/75 hover:border-[#B08A4F] hover:text-[#F2EBDD]"
            >
              Skip Intro
            </button>
          </div>
        )}
      </AnimatePresence>

      {/* Liquid Portal Exit Transition */}
      {enteringApp && (
        <motion.div
          initial={{ scale: 0.2, opacity: 0.5 }}
          animate={{ scale: 18, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="pointer-events-none fixed left-1/2 top-1/2 z-50 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full bg-bg-secondary"
        />
      )}

      <div
        ref={portalRef}
        className="glass-panel relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center rounded-[44px] border-gold/35 px-6 py-10 text-center shadow-2xl md:px-14 md:py-12"
      >
        <div
          className="flex flex-wrap items-center justify-center gap-1.5 font-display text-xs font-bold tracking-[0.28em] text-gold sm:text-sm"
          style={{ perspective: 600 }}
          aria-label="BRIEFREADY"
        >
          {BRAND_LETTERS.map((ch, idx) => (
            <span key={idx} className="inline-block overflow-hidden">
              <span className="brand-letter inline-block">{ch}</span>
            </span>
          ))}
        </div>

        <div className="relative mt-6 flex w-full items-center justify-center gap-6">
          <div
            ref={paperLeftRef}
            className="glass-panel hidden max-w-[205px] rounded-2xl border-gold/30 p-4 text-left md:block"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-gold">Unfolding Input</span>
            <p className="mt-1 font-mono text-xs text-text-main">“Make it modern & fast”</p>
            <div className="mt-2 h-px w-full bg-gold/25" />
            <p className="mt-2 text-[11px] text-text-muted">Flagged as Unclear until metrics are set</p>
          </div>

          <div
            ref={kyraWrapRef}
            data-cursor="illustration"
            onClick={() => setKyraIdx((i) => (i + 1) % KYRA_STATES.length)}
            title="Click Kyra to interact"
            className="flex cursor-pointer flex-col items-center"
          >
            <Mascot
              size={168}
              state={enteringApp ? 'celebrating' : currentKyra.state}
              message={currentKyra.bubble}
            />
            <span className="mt-1 font-mono text-[10px] uppercase tracking-widest text-gold/85">
              Click Kyra • {currentKyra.state}
            </span>
          </div>

          <div
            ref={paperRightRef}
            className="glass-panel hidden max-w-[205px] rounded-2xl border-emerald-soft/35 p-4 text-left md:block"
          >
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-accent">Structured Brief</span>
            <p className="mt-1 font-mono text-xs text-text-main">“Ready within one month”</p>
            <div className="mt-2 h-px w-full bg-emerald-soft/25" />
            <p className="mt-2 text-[11px] text-text-muted">Confirmed & linked to verbatim quote</p>
          </div>
        </div>

        <h1 className="opening-headline mt-6 max-w-4xl font-display text-4xl font-bold leading-[1.06] tracking-tight text-text-main sm:text-5xl lg:text-[3.85rem]">
          Every great project starts with <span className="text-gold">clarity.</span>
        </h1>

        <p className="opening-subcopy mt-4 max-w-2xl text-base leading-relaxed text-text-muted sm:text-lg">
          Meet Kyra. Your intelligent companion for transforming ideas into development-ready requirements.
        </p>

        <div className="opening-actions mt-8 flex flex-wrap items-center justify-center gap-4">
          <MagneticButton
            onClick={handleEnterApp}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-primary px-7 py-3.5 text-sm font-bold text-bg shadow-lg transition-all hover:opacity-95"
          >
            Enter BriefReady
            <ArrowRight className="h-4 w-4" />
          </MagneticButton>

          <MagneticButton
            href="#explore"
            className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-surface/80 px-6 py-3 text-sm font-semibold text-text-main transition-all hover:border-gold"
          >
            Begin the Journey
            <ArrowDown className="h-4 w-4 text-gold" />
          </MagneticButton>
        </div>
      </div>
    </section>
  )
}
