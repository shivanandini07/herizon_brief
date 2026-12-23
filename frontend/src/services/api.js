const RAW_URL = import.meta.env.VITE_API_URL || ''
const BASE_URL = RAW_URL.trim().replace(/\/+$/, '').replace(/\/api$/, '')

// Owner token: a random secret kept in this browser. The server stores only its hash, so projects
// are private to the browser that created them. Clearing site data starts a fresh, empty workspace.
const OWNER_KEY = 'briefready-owner-token'
const TOKEN_PATTERN = /^[a-f0-9]{64}$/
let memoryToken = null

function randomHex(bytes = 32) {
  const buf = new Uint8Array(bytes)
  crypto.getRandomValues(buf)
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function ownerToken() {
  if (memoryToken) return memoryToken
  try {
    const stored = localStorage.getItem(OWNER_KEY)
    if (stored && TOKEN_PATTERN.test(stored)) {
      memoryToken = stored
      return memoryToken
    }
  } catch {
    // Storage can be blocked (private mode). Fall back to a per-page token below.
  }
  memoryToken = randomHex()
  try {
    localStorage.setItem(OWNER_KEY, memoryToken)
  } catch {
    // Not persisted; the token still scopes this page session.
  }
  return memoryToken
}

function ownerHeaders() {
  return { 'X-Owner-Token': ownerToken() }
}

export async function api(path, method = 'GET', body) {
  const isForm = body instanceof FormData
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 60000)

  const headers = { ...ownerHeaders() }
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(`${BASE_URL}/api${path}`, {
      method,
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
      headers,
      signal: controller.signal,
    })
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.')
    }
    throw new Error(`Backend not reachable${BASE_URL ? ` at ${BASE_URL}` : ''}.`)
  } finally {
    clearTimeout(timeoutId)
  }

  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    const msg = typeof data.detail === 'string' ? data.detail : 'Request failed. Please check your input.'
    throw new Error(msg)
  }
  return data
}

export function fileForm(blob, name) {
  const form = new FormData()
  form.append('file', blob, name)
  return form
}

// Exports need the owner header, which a plain link cannot send, so the file is fetched and saved here.
export async function downloadExport(projectId, format) {
  let res
  try {
    res = await fetch(`${BASE_URL}/api/projects/${projectId}/export?format=${encodeURIComponent(format)}`, {
      headers: ownerHeaders(),
    })
  } catch {
    throw new Error(`Backend not reachable${BASE_URL ? ` at ${BASE_URL}` : ''}.`)
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Export failed. Please try again.')
  }
  const blob = await res.blob()
  const match = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') || '')
  const name = match ? match[1] : `brief.${format}`
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
