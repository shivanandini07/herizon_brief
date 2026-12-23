import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { useTheme } from '../context/ThemeContext'

const MOUTHS = {
  idle: 'M49 58 Q60 66 71 58',
  floating: 'M49 58 Q60 66 71 58',
  curious: 'M53 60 Q60 55 67 60',
  listening: 'M54 58 A6 6 0 1 0 66 58 A6 6 0 1 0 54 58',
  thinking: 'M51 60 L69 60',
  analysing: 'M51 60 L69 60',
  confused: 'M49 62 Q55 57 60 61 Q65 65 71 59',
  guiding: 'M50 58 Q60 65 70 57',
  happy: 'M47 56 Q60 70 73 56',
  celebrating: 'M45 55 Q60 73 75 55',
  completion: 'M45 55 Q60 73 75 55',
  processing: 'M52 59 Q60 62 68 59',
  error: 'M48 64 Q60 54 72 64',
}

export default function Mascot({
  state = 'idle',
  size = 120,
  className = '',
  trackCursor = true,
  message = '',
}) {
  const svgRef = useRef(null)
  const { animationsPaused } = useTheme()
  const [gaze, setGaze] = useState({ x: 0, y: 0, tilt: 0, near: false })
  const [poked, setPoked] = useState(false)

  const isBusy = state === 'thinking' || state === 'analysing' || state === 'processing'
  const isHappy = poked || state === 'happy' || state === 'celebrating' || state === 'completion'
  const isConfused = state === 'confused' && !poked

  useEffect(() => {
    if (!trackCursor || animationsPaused) return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    let raf = 0
    const onMove = (e) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const el = svgRef.current
        if (!el) return
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height * 0.36
        const dx = e.clientX - cx
        const dy = e.clientY - cy
        const dist = Math.hypot(dx, dy)
        const maxOffset = 4.6
        const scale = Math.min(1, dist / 240)
        const angle = Math.atan2(dy, dx)
        setGaze({
          x: Math.cos(angle) * maxOffset * scale,
          y: Math.sin(angle) * (maxOffset * 0.72) * scale,
          tilt: Math.max(-7, Math.min(7, (dx / 210) * 5.5)),
          near: dist < 170,
        })
      })
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
    }
  }, [trackCursor, animationsPaused])

  const handlePoke = () => {
    if (animationsPaused) return
    setPoked(true)
    setTimeout(() => setPoked(false), 1100)
  }

  return (
    <div
      data-cursor="mascot"
      onClick={handlePoke}
      className={`relative inline-flex flex-col items-center select-none ${className}`}
    >
      {message && (
        <motion.div
          key={message}
          initial={{ opacity: 0, y: 6, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel mb-2.5 max-w-xs rounded-2xl px-3.5 py-2 text-center text-xs font-semibold leading-snug text-text-main"
        >
          {message}
        </motion.div>
      )}

      <motion.svg
        ref={svgRef}
        width={size}
        height={size * 1.24}
        viewBox="0 0 120 148"
        role="img"
        aria-label={`Kyra, the BriefReady AI assistant (${state})`}
        animate={
          animationsPaused
            ? { y: 0, scale: 1 }
            : {
                y: poked ? [0, -14, 0] : state === 'celebrating' ? [0, -10, 0] : [0, -5, 0],
                scale: gaze.near ? 1.05 : 1,
              }
        }
        transition={{
          y: { duration: poked ? 0.55 : state === 'celebrating' ? 0.8 : 4.2, repeat: poked ? 0 : Infinity, ease: 'easeInOut' },
          scale: { type: 'spring', stiffness: 260, damping: 20 },
        }}
      >
        <circle
          cx="60"
          cy="68"
          r={gaze.near || isBusy ? 52 : 44}
          fill={state === 'error' ? '#B08A4F' : '#185844'}
          opacity={gaze.near || isBusy ? 0.22 : 0.1}
        />

        <ellipse cx="60" cy="142" rx="26" ry="4" fill="#102F27" opacity="0.22" />

        <motion.g
          animate={{
            rotate: isConfused ? -8 : isBusy ? [-3, 3, -3] : gaze.tilt,
          }}
          transition={
            isBusy
              ? { duration: 1.6, repeat: Infinity, ease: 'easeInOut' }
              : { type: 'spring', stiffness: 180, damping: 18 }
          }
          style={{ transformOrigin: '60px 60px' }}
        >
          <g stroke="#102F27" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
            <path d="M60 18 V8" stroke="#78947F" />
            <motion.circle
              cx="60"
              cy="7"
              r="5"
              fill="#B08A4F"
              animate={isBusy || gaze.near ? { scale: [1, 1.35, 1] } : { scale: 1 }}
              transition={{ duration: 0.85, repeat: isBusy || gaze.near ? Infinity : 0 }}
              style={{ transformOrigin: '60px 7px' }}
            />

            <path d="M20 42 V28" stroke="#78947F" />
            <circle cx="20" cy="27" r="3" fill="#185844" />
            <path d="M100 42 V28" stroke="#78947F" />
            <circle cx="100" cy="27" r="3" fill="#185844" />

            <rect x="11" y="40" width="12" height="24" rx="6" fill="#78947F" />
            <rect x="97" y="40" width="12" height="24" rx="6" fill="#78947F" />

            <rect x="19" y="18" width="82" height="64" rx="28" fill="#F2EBDD" />
            <path d="M44 19 Q60 16 76 19 L72 25 Q60 23 48 25 Z" fill="#78947F" stroke="none" />
            <rect x="30" y="30" width="60" height="40" rx="16" fill="#102F27" />
          </g>

          {isHappy ? (
            <g fill="none" stroke="#F2EBDD" strokeWidth="3.2" strokeLinecap="round">
              <path d="M41 47 Q46 41 51 47" />
              <path d="M69 47 Q74 41 79 47" />
            </g>
          ) : (
            <motion.g
              fill={state === 'error' ? '#B08A4F' : '#F2EBDD'}
              animate={
                animationsPaused
                  ? { x: 0, y: 0 }
                  : {
                      x: isBusy ? [-3, 3, -3] : gaze.x,
                      y: isBusy ? 0 : gaze.y,
                      scaleY: [1, 1, 0.12, 1],
                    }
              }
              transition={{
                x: isBusy ? { duration: 1.4, repeat: Infinity } : { type: 'spring', stiffness: 280, damping: 24 },
                y: { type: 'spring', stiffness: 280, damping: 24 },
                scaleY: { duration: 4.2, times: [0, 0.92, 0.96, 1], repeat: Infinity },
              }}
              style={{ transformOrigin: '60px 46px' }}
            >
              <circle cx="46" cy="46" r={gaze.near ? 4.8 : 4.2} />
              <circle cx="74" cy="46" r={gaze.near ? 4.8 : 4.2} />
              <circle cx="47.3" cy="44.7" r="1.3" fill="#B08A4F" />
              <circle cx="75.3" cy="44.7" r="1.3" fill="#B08A4F" />
            </motion.g>
          )}

          <path
            d={MOUTHS[poked ? 'happy' : state] || MOUTHS.idle}
            fill="none"
            stroke={state === 'error' ? '#B08A4F' : '#F2EBDD'}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </motion.g>

        <g stroke="#102F27" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round">
          <motion.path
            d="M32 94 Q20 102 24 116 Q29 120 34 112"
            fill="#78947F"
            animate={isHappy || state === 'guiding' ? { rotate: [0, -24, 0] } : { rotate: 0 }}
            transition={{ duration: 0.65, repeat: isHappy ? 2 : 0 }}
            style={{ transformOrigin: '32px 96px' }}
          />
          <motion.path
            d="M88 94 Q100 102 96 116 Q91 120 86 112"
            fill="#78947F"
            animate={state === 'guiding' ? { rotate: -36 } : isHappy ? { rotate: [0, 24, 0] } : { rotate: 0 }}
            transition={{ duration: 0.65, repeat: isHappy ? 2 : 0 }}
            style={{ transformOrigin: '88px 96px' }}
          />

          <path d="M35 88 H85 V125 L71 139 H35 Z" fill="#F2EBDD" />
          <path d="M71 139 V125 H85 Z" fill="#78947F" />

          <motion.path
            d="M48 111 L57 120 L74 102"
            fill="none"
            stroke="#185844"
            strokeWidth="5.5"
            animate={isBusy ? { opacity: [0.35, 1, 0.35] } : { opacity: 1 }}
            transition={{ duration: 1.1, repeat: isBusy ? Infinity : 0 }}
          />
        </g>
      </motion.svg>
    </div>
  )
}
