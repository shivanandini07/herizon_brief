import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext({
  theme: 'dark',
  toggleTheme: () => {},
  animationsPaused: false,
  toggleAnimations: () => {},
})

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('briefready-theme') || 'dark'
    } catch {
      return 'dark'
    }
  })

  const [animationsPaused, setAnimationsPaused] = useState(() => {
    try {
      return localStorage.getItem('briefready-motion-paused') === 'true'
    } catch {
      return false
    }
  })

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('briefready-theme', theme)
    } catch {
      // ignore storage errors
    }
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('animations-paused', animationsPaused)
    try {
      localStorage.setItem('briefready-motion-paused', String(animationsPaused))
    } catch {
      // ignore storage errors
    }
  }, [animationsPaused])

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
  const toggleAnimations = () => setAnimationsPaused((p) => !p)

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, animationsPaused, toggleAnimations }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}
