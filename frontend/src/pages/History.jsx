import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, FolderOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import Mascot from '../components/Mascot'
import { api } from '../services/api'

export default function History() {
  const [projects, setProjects] = useState(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('recent')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const [pendingDeleteId, setPendingDeleteId] = useState(null)

  function fetchProjects(q = search, s = sort) {
    setLoading(true)
    const params = new URLSearchParams({ search: q, sort: s })
    api(`/projects?${params.toString()}`)
      .then((rows) => {
        setProjects(rows)
        setError('')
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }

  function saveRename(id) {
    const trimmed = editingTitle.trim()
    if (!trimmed) return
    api(`/projects/${id}`, 'PATCH', { title: trimmed })
      .then(() => {
        setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, title: trimmed } : p)))
        setEditingId(null)
      })
      .catch((e) => setError(e.message))
  }

  useEffect(() => {
    fetchProjects(search, sort)
  }, [sort])

  function handleDelete(id) {
    setPendingDeleteId(null)
    api(`/projects/${id}`, 'DELETE')
      .then(() => setProjects((prev) => prev.filter((p) => p.id !== id)))
      .catch((e) => setError(e.message))
  }

  return (
    <main className="mx-auto min-h-[65vh] max-w-5xl px-5 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Mascot size={62} state="idle" />
          <div>
            <h1 className="font-display text-3xl font-bold text-text-main">Saved Projects</h1>
            <p className="text-sm text-text-muted">Search, resume, or export your persisted requirement briefs.</p>
          </div>
        </div>
        <Link
          to="/app"
          className="inline-flex items-center gap-2 rounded-full bg-emerald-primary px-5 py-2.5 text-sm font-bold text-bg transition-all hover:opacity-90"
        >
          <Plus className="h-4 w-4" /> New Project
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-emerald-accent" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              fetchProjects(e.target.value, sort)
            }}
            placeholder="Search projects by title or domain..."
            className="br-input w-full rounded-full py-2 pl-10 pr-4 text-sm"
          />
        </div>
        <select
          aria-label="Sort projects"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="br-input rounded-full px-4 py-2 text-sm font-semibold"
        >
          <option value="recent">Most recent</option>
          <option value="oldest">Oldest first</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gold/15 p-3 text-sm font-semibold text-text-main">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchProjects(search, sort)}
            className="rounded-full border border-gold/40 px-3 py-1 text-xs font-bold hover:bg-gold/15"
          >
            Retry
          </button>
        </div>
      )}

      {loading && !projects && (
        <div className="card-editorial rounded-3xl p-10 text-center text-sm text-text-muted">
          Loading saved projects from database...
        </div>
      )}

      {projects && projects.length === 0 && (
        <div className="card-editorial rounded-3xl p-10 text-center">
          <p className="font-display text-xl font-bold text-text-main">No projects found</p>
          <p className="mt-2 text-sm text-text-muted">Start a new analysis to create your first structured brief.</p>
          <Link to="/app" className="mt-5 inline-block rounded-full bg-emerald-primary px-6 py-2.5 text-sm font-bold text-bg transition-all hover:opacity-90">
            Analyze a Brief
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {projects?.map((p) => (
          <div key={p.id} className="card-editorial flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-emerald-primary/15 px-2.5 py-0.5 text-xs font-bold text-emerald-accent">
                  {p.domain}
                </span>
                <span className="text-xs text-text-muted">Updated {new Date(p.updated_at).toLocaleDateString()}</span>
              </div>
              {editingId === p.id ? (
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveRename(p.id)}
                    aria-label="Rename project"
                    className="br-input rounded-lg px-2.5 py-1 text-sm font-bold"
                  />
                  <button
                    type="button"
                    onClick={() => saveRename(p.id)}
                    aria-label="Save rename"
                    className="rounded-lg bg-emerald-primary p-1.5 text-bg"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancel rename"
                    className="rounded-lg p-1.5 text-text-muted hover:text-text-main"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <Link to={`/result/${p.id}`} className="mt-1 block font-display text-xl font-bold text-text-main hover:text-emerald-accent">
                  {p.title}
                </Link>
              )}
              <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-text-muted">
                <span className="text-emerald-accent">{p.confirmed_count} Confirmed</span>
                <span className="text-gold">{p.unclear_count} Unclear</span>
                <span className="text-emerald-soft">{p.missing_count} Missing</span>
                <span>• v{p.brief_version_count} Brief</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to={`/result/${p.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-primary/40 px-4 py-2 text-xs font-bold text-emerald-accent hover:bg-emerald-primary hover:text-bg"
              >
                <FolderOpen className="h-3.5 w-3.5" /> Open
              </Link>
              <button
                type="button"
                onClick={() => {
                  setEditingId(p.id)
                  setEditingTitle(p.title)
                }}
                aria-label={`Rename ${p.title}`}
                className="rounded-full p-2 text-text-muted hover:text-text-main"
              >
                <Pencil className="h-4 w-4" />
              </button>
              {pendingDeleteId === p.id ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-bg"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(null)}
                    className="rounded-full border border-emerald-primary/30 px-2.5 py-1 text-xs font-semibold text-text-muted"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(p.id)}
                  aria-label={`Delete ${p.title}`}
                  className="rounded-full p-2 text-text-muted hover:text-text-main"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </main>
  )
}
