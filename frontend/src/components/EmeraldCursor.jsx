import { useEffect, useRef, useState } from 'react'
import { useTheme } from '../context/ThemeContext'

export default function EmeraldCursor() {
  const { animationsPaused, theme } = useTheme()
  const [enabled, setEnabled] = useState(false)
  const [mode, setMode] = useState('default') // default | pointer | text | drop | illustration | mascot | magnetic
  const [label, setLabel] = useState('')
  const [pressed, setPressed] = useState(false)
  const dotRef = useRef(null)
  const ringRef = useRef(null)
  const glowRef = useRef(null)
  const canvasRef = useRef(null)

  useEffect(() => {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    setEnabled(!coarse && !reduced && !animationsPaused)
  }, [animationsPaused])

  useEffect(() => {
    if (!enabled) return
    const dot = dotRef.current
    const ring = ringRef.current
    const glow = glowRef.current
    const canvas = canvasRef.current
    if (!dot || !ring || !glow || !canvas) return

    const ctx = canvas.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr)
      canvas.height = Math.floor(window.innerHeight * dpr)
      canvas.style.width = `${window.innerWidth}px`
      canvas.style.height = `${window.innerHeight}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const target = { x: -120, y: -120 }
    const pos = { x: -120, y: -120 }
    const glowPos = { x: -120, y: -120 }
    const trail = []
    const ripples = []
    const sparks = []

    const onMove = (e) => {
      target.x = e.clientX
      target.y = e.clientY

      const el = document.elementFromPoint(e.clientX, e.clientY)
      if (el) {
        const tag = el.tagName
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable) {
          setMode('text')
          setLabel('')
        } else if (el.closest('[data-cursor="drop"]')) {
          setMode('drop')
          setLabel('Drop')
        } else if (el.closest('[data-cursor="mascot"]')) {
          setMode('mascot')
          setLabel('Kyra')
        } else if (el.closest('[data-cursor="illustration"]')) {
          setMode('illustration')
          setLabel('Explore')
        } else if (el.closest('[data-magnetic]')) {
          setMode('magnetic')
          setLabel('')
        } else if (el.closest('a, button, [role="button"]')) {
          setMode('pointer')
          setLabel('')
        } else {
          setMode('default')
          setLabel('')
        }
      }

      trail.push({ x: e.clientX, y: e.clientY, life: 1, gold: trail.length % 3 === 0 })
      if (trail.length > 20) trail.shift()
    }

    const onDown = (e) => {
      setPressed(true)
      ripples.push({ x: e.clientX, y: e.clientY, r: 6, life: 1 })
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.35
        const speed = 1.5 + Math.random() * 1.6
        sparks.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          gold: i % 2 === 0,
        })
      }
    }

    const onUp = () => setPressed(false)

    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('pointerup', onUp, { passive: true })

    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      pos.x += (target.x - pos.x) * 0.17
      pos.y += (target.y - pos.y) * 0.17
      glowPos.x += (target.x - glowPos.x) * 0.08
      glowPos.y += (target.y - glowPos.y) * 0.08

      dot.style.transform = `translate3d(${target.x}px, ${target.y}px, 0) translate(-50%, -50%) scale(${pressed ? 0.65 : 1})`
      ring.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0) translate(-50%, -50%) scale(${pressed ? 0.82 : 1})`
      glow.style.transform = `translate3d(${glowPos.x}px, ${glowPos.y}px, 0) translate(-50%, -50%)`

      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight)

      // Smooth fluid ribbon trail
      for (let i = trail.length - 1; i >= 0; i--) {
        const p = trail[i]
        p.life -= 0.055
        if (p.life <= 0) {
          trail.splice(i, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.4 * p.life, 0, Math.PI * 2)
        ctx.fillStyle = p.gold
          ? `rgba(176, 138, 79, ${p.life * 0.45})`
          : theme === 'dark'
            ? `rgba(120, 148, 127, ${p.life * 0.36})`
            : `rgba(24, 88, 68, ${p.life * 0.25})`
        ctx.fill()
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i]
        rp.r += 2.4
        rp.life -= 0.05
        if (rp.life <= 0) {
          ripples.splice(i, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(176, 138, 79, ${rp.life * 0.6})`
        ctx.lineWidth = 1.6
        ctx.stroke()
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i]
        sp.x += sp.vx
        sp.y += sp.vy
        sp.life -= 0.055
        if (sp.life <= 0) {
          sparks.splice(i, 1)
          continue
        }
        ctx.beginPath()
        ctx.arc(sp.x, sp.y, 2 * sp.life, 0, Math.PI * 2)
        ctx.fillStyle = sp.gold ? `rgba(176, 138, 79, ${sp.life})` : `rgba(24, 88, 68, ${sp.life})`
        ctx.fill()
      }
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('pointerup', onUp)
    }
  }, [enabled, pressed, theme])

  if (!enabled || mode === 'text') return null

  const ringSize =
    mode === 'magnetic'
      ? 52
      : mode === 'pointer'
        ? 44
        : mode === 'drop' || mode === 'illustration' || mode === 'mascot'
          ? 56
          : 30

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="absolute inset-0" />

      {/* Soft ambient emerald/gold halo */}
      <div
        ref={glowRef}
        className="fixed left-0 top-0 h-28 w-28 rounded-full opacity-25 blur-2xl"
        style={{ background: theme === 'dark' ? 'rgba(176, 138, 79, 0.45)' : 'rgba(24, 88, 68, 0.3)' }}
      />

      {/* Follower ring */}
      <div
        ref={ringRef}
        style={{
          width: ringSize,
          height: ringSize,
          transition: 'width 200ms cubic-bezier(0.22,1,0.36,1), height 200ms cubic-bezier(0.22,1,0.36,1), border-radius 200ms ease',
        }}
        className={`fixed left-0 top-0 flex items-center justify-center border ${
          mode === 'magnetic' || mode === 'pointer'
            ? 'rounded-2xl border-gold bg-gold/10'
            : mode === 'drop'
              ? 'rounded-2xl border-dashed border-gold bg-emerald-primary/15'
              : mode === 'illustration' || mode === 'mascot'
                ? 'rounded-full border-gold bg-bg/75 backdrop-blur-xs'
                : 'rounded-full border-emerald-soft/65'
        }`}
      >
        {label && (
          <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-gold">
            {label}
          </span>
        )}
      </div>

      {/* Central dot */}
      <div
        ref={dotRef}
        className={`fixed left-0 top-0 h-2 w-2 rounded-full bg-gold shadow-[0_0_12px_rgba(176,138,79,0.75)] transition-opacity ${
          label ? 'opacity-0' : 'opacity-100'
        }`}
      />
    </div>
  )
}
