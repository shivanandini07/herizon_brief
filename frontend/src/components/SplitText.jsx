import { motion } from 'motion/react'
import { useTheme } from '../context/ThemeContext'

export default function SplitText({ text, className = '', delay = 0, highlightWord = '' }) {
  const { animationsPaused } = useTheme()
  const words = text.split(' ')

  if (animationsPaused) {
    return (
      <span className={className}>
        {words.map((w, i) => (
          <span key={i} className={highlightWord && w.includes(highlightWord) ? 'text-gold' : ''}>
            {w}{' '}
          </span>
        ))}
      </span>
    )
  }

  return (
    <span className={`inline-block ${className}`} aria-label={text}>
      {words.map((word, idx) => {
        const isHighlight = highlightWord && word.toLowerCase().includes(highlightWord.toLowerCase())
        return (
          <span key={idx} className="mr-[0.26em] inline-block overflow-hidden align-bottom">
            <motion.span
              className={`inline-block ${isHighlight ? 'text-gold' : ''}`}
              initial={{ y: '115%', rotate: 2, opacity: 0 }}
              animate={{ y: '0%', rotate: 0, opacity: 1 }}
              transition={{
                duration: 0.72,
                delay: delay + idx * 0.075,
                ease: [0.22, 1, 0.36, 1],
              }}
            >
              {word}
            </motion.span>
          </span>
        )
      })}
    </span>
  )
}
