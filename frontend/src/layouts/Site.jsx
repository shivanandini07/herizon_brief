import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { FolderKanban, Menu, Moon, Pause, Play, Settings as SettingsIcon, Sparkles, Sun, X } from 'lucide-react'
import EmeraldCursor from '../components/EmeraldCursor'
import KyraCompanion from '../components/KyraCompanion'
import MagneticButton from '../components/MagneticButton'
import Mascot from '../components/Mascot'
import { useTheme } from '../context/ThemeContext'

export const ctaPrimary =
  'inline-flex items-center gap-2 rounded-full bg-emerald-primary px-6 py-3 font-bold text-bg shadow-sm transition-all hover:-translate-y-0.5 hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold'

export const ctaSecondary =
  'inline-flex items-center gap-2 rounded-full border border-emerald-primary/40 bg-surface/80 px-5 py-2.5 font-semibold text-text-main transition-all hover:border-gold hover:bg-surface-elevated'

export default function Site() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { pathname } = useLocation()
  const { theme, toggleTheme, animationsPaused, toggleAnimations } = useTheme()
  const isApp =
    pathname.startsWith('/app') ||
    pathname.startsWith('/project') ||
    pathname.startsWith('/result') ||
    pathname.startsWith('/history')

  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Features', to: '/#features' },
    { label: 'How It Works', to: '/#how' },
    { label: 'Demo', to: '/#demo' },
  ]

  return (
    <div className="flex min-h-screen flex-col">
      <EmeraldCursor />
      <KyraCompanion />

      <header className="sticky top-0 z-40 border-b border-gold/20 bg-bg/85 backdrop-blur-md">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3.5" aria-label="Primary navigation">
          <Link to="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight text-text-main">
            <Mascot size={32} state={isApp ? 'curious' : 'idle'} trackCursor={false} />
            <span>BriefReady</span>
          </Link>

          <div className="hidden items-center gap-5 text-sm font-semibold text-text-muted md:flex">
            {navLinks.map((item) =>
              item.to.startsWith('/#') ? (
                <a key={item.label} href={item.to} className="transition-colors hover:text-gold">
                  {item.label}
                </a>
              ) : (
                <Link key={item.label} to={item.to} className="transition-colors hover:text-gold">
                  {item.label}
                </Link>
              )
            )}
            <Link to="/history" className="inline-flex items-center gap-1.5 transition-colors hover:text-gold">
              <FolderKanban className="h-4 w-4" />
              Projects
            </Link>
            <Link to="/settings" className="inline-flex items-center gap-1.5 transition-colors hover:text-gold">
              <SettingsIcon className="h-4 w-4" />
              Settings
            </Link>
          </div>

          <div className="hidden items-center gap-2.5 md:flex">
            <button
              type="button"
              onClick={toggleAnimations}
              title={animationsPaused ? 'Resume animations' : 'Pause animations'}
              aria-label={animationsPaused ? 'Resume animations' : 'Pause animations'}
              className="rounded-full border border-gold/30 bg-surface/80 p-2 text-text-muted transition-colors hover:border-gold hover:text-gold"
            >
              {animationsPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Warm Ivory Light' : 'Deep Forest Dark'} theme`}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-surface/80 px-3 py-1.5 text-xs font-bold text-text-main transition-all hover:border-gold"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5 text-gold" /> : <Moon className="h-3.5 w-3.5 text-emerald-primary" />}
              <span>{theme === 'dark' ? 'Ivory' : 'Forest'}</span>
            </button>

            <MagneticButton to="/app" className={ctaPrimary}>
              <Sparkles className="h-4 w-4" />
              Analyze a Brief
            </MagneticButton>
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-gold/30 p-2 text-text-main"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-gold" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              className="rounded-xl border border-gold/30 p-2 text-text-main"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </nav>

        {mobileOpen && (
          <div className="border-t border-gold/20 bg-bg-secondary px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-base font-semibold text-text-main">
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-2 py-1.5 hover:bg-surface"
                >
                  {item.label}
                </a>
              ))}
              <Link to="/history" onClick={() => setMobileOpen(false)} className="rounded-lg px-2 py-1.5 hover:bg-surface">
                Projects & History
              </Link>
              <Link to="/settings" onClick={() => setMobileOpen(false)} className="rounded-lg px-2 py-1.5 hover:bg-surface">
                Settings & Diagnostics
              </Link>
              <Link to="/app" onClick={() => setMobileOpen(false)} className={`${ctaPrimary} mt-2 justify-center`}>
                Analyze a Brief
              </Link>
            </div>
          </div>
        )}
      </header>

      <div className="flex-1">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <Outlet />
        </motion.div>
      </div>

      <footer className="border-t border-gold/20 bg-bg-secondary px-5 py-10 text-text-muted">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 sm:flex-row">
          <div className="flex items-center gap-3">
            <Mascot size={36} state="happy" trackCursor={false} />
            <div>
              <p className="font-display text-lg font-bold text-text-main">BriefReady</p>
              <p className="text-xs text-text-muted">Clarity Before Development. Intelligence Behind Every Decision.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <a href="/#features" className="hover:text-gold">Features</a>
            <a href="/#how" className="hover:text-gold">How It Works</a>
            <Link to="/app" className="hover:text-gold">Workspace</Link>
            <Link to="/history" className="hover:text-gold">History</Link>
            <Link to="/settings" className="hover:text-gold">Settings</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
