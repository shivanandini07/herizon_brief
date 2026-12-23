import { useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'

export default function MagneticButton({
  children,
  to,
  href,
  onClick,
  className = '',
  strength = 0.28,
  type = 'button',
  disabled = false,
  ...rest
}) {
  const ref = useRef(null)
  const { animationsPaused } = useTheme()
  const [offset, setOffset] = useState({ x: 0, y: 0 })

  const handleMove = (e) => {
    if (animationsPaused || disabled) return
    if (window.matchMedia?.('(pointer: coarse)').matches) return
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const dx = e.clientX - (rect.left + rect.width / 2)
    const dy = e.clientY - (rect.top + rect.height / 2)
    setOffset({ x: dx * strength, y: dy * strength })
  }

  const handleLeave = () => setOffset({ x: 0, y: 0 })

  const motionProps = {
    ref,
    'data-magnetic': 'true',
    onPointerMove: handleMove,
    onPointerLeave: handleLeave,
    animate: { x: offset.x, y: offset.y },
    whileTap: disabled ? undefined : { scale: 0.96 },
    transition: { type: 'spring', stiffness: 320, damping: 20, mass: 0.4 },
    className: `inline-flex items-center justify-center ${className}`,
    ...rest,
  }

  if (to) {
    return (
      <motion.div {...motionProps}>
        <Link to={to} className="inline-flex items-center gap-2">
          {children}
        </Link>
      </motion.div>
    )
  }

  if (href) {
    return (
      <motion.a href={href} {...motionProps}>
        {children}
      </motion.a>
    )
  }

  return (
    <motion.button type={type} disabled={disabled} onClick={onClick} {...motionProps}>
      {children}
    </motion.button>
  )
}
