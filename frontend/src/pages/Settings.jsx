import { useEffect, useState } from 'react'
import { CheckCircle2, Database, Moon, Pause, Play, RefreshCw, ShieldCheck, Sun, AlertCircle } from 'lucide-react'
import Mascot from '../components/Mascot'
import { useTheme } from '../context/ThemeContext'
import { api } from '../services/api'

export default function Settings() {
  const { theme, toggleTheme, animationsPaused, toggleAnimations } = useTheme()
  const [health, setHealth] = useState(null)
  const [aiDiag, setAiDiag] = useState(null)
  const [dbDiag, setDbDiag] = useState(null)
  const [checking, setChecking] = useState(false)

  async function runDiagnostics() {
    setChecking(true)
    try {
      const [h, ai, db] = await Promise.all([api('/health'), api('/health/ai'), api('/health/db')])
      setHealth(h)
      setAiDiag(ai)
      setDbDiag(db)
    } catch (err) {
      setAiDiag({ connected: false, message: err.message })
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    runDiagnostics()
  }, [])

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot size={64} state={aiDiag?.connected ? 'happy' : checking ? 'thinking' : 'curious'} />
          <div>
            <h1 className="font-display text-3xl font-bold text-text-main">Settings & Diagnostics</h1>
            <p className="text-sm text-text-muted">
              Customize appearance, motion preferences, and verify live backend connectivity.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={checking}
          onClick={runDiagnostics}
          className="inline-flex items-center gap-2 rounded-full bg-emerald-primary px-5 py-2.5 text-sm font-bold text-bg transition-all hover:opacity-90 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
          Test AI Connection
        </button>
      </div>

      {/* Appearance & Motion */}
      <div className="mb-6 grid gap-5 md:grid-cols-2">
        <section className="card-editorial flex items-center justify-between rounded-2xl p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-text-main">Color Theme</h2>
            <p className="text-xs text-text-muted">Currently using {theme === 'dark' ? 'Deep Forest (Dark)' : 'Warm Ivory (Light)'} mode.</p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-primary/35 bg-bg-secondary px-4 py-2 text-xs font-bold text-emerald-accent"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            Switch to {theme === 'dark' ? 'Warm Ivory' : 'Deep Forest'}
          </button>
        </section>

        <section className="card-editorial flex items-center justify-between rounded-2xl p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-text-main">Motion & Cursor</h2>
            <p className="text-xs text-text-muted">Pause custom cursor, 3D field, and motion effects.</p>
          </div>
          <button
            type="button"
            onClick={toggleAnimations}
            className="inline-flex items-center gap-2 rounded-full border border-emerald-primary/35 bg-bg-secondary px-4 py-2 text-xs font-bold text-emerald-accent"
          >
            {animationsPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
            {animationsPaused ? 'Resume' : 'Pause'}
          </button>
        </section>
      </div>

      {/* Backend Diagnostics */}
      <div className="grid gap-5 md:grid-cols-2">
        <section className="card-editorial rounded-2xl p-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-text-main">
            <ShieldCheck className="h-5 w-5 text-emerald-accent" />
            AI Provider Status
          </div>
          {aiDiag ? (
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center gap-2">
                {aiDiag.connected ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-accent" />
                ) : (
                  <AlertCircle className="h-5 w-5 text-gold" />
                )}
                <span className="font-bold text-text-main">{aiDiag.connected ? 'Connected' : 'Connection Failed'}</span>
              </div>
              <p className="text-text-muted">{aiDiag.message}</p>
              <div className="rounded-xl bg-bg-secondary p-3 font-mono text-xs text-text-main">
                <div>Provider: {aiDiag.provider || health?.provider || '—'}</div>
                <div>Model: {aiDiag.model || health?.model || '—'}</div>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm text-text-muted">Running safe connection probe...</p>
          )}
        </section>

        <section className="card-editorial rounded-2xl p-6">
          <div className="flex items-center gap-2 font-display text-lg font-bold text-text-main">
            <Database className="h-5 w-5 text-emerald-accent" />
            Persistence & Storage
          </div>
          <div className="mt-4 space-y-2.5 text-sm text-text-muted">
            <p>
              Backend Database:{' '}
              <strong className="uppercase text-emerald-accent">
                {dbDiag?.database_backend || health?.database_backend || 'Checking...'}
              </strong>{' '}
              {dbDiag && (
                <span className="ml-1 text-xs font-semibold text-text-main">
                  ({dbDiag.connected ? `Connected • ${dbDiag.projects_count} project(s)` : dbDiag.error})
                </span>
              )}
            </p>
            <p className="text-xs leading-relaxed text-text-muted">
              All projects, requirements, clarifications, brief versions, uploaded images, and recorded voice notes are
              managed by the server API. Connect a persistent database (PostgreSQL/SQLite) for long-term cloud storage.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
