import { test } from 'node:test'
import assert from 'node:assert/strict'
import { displacedNormal, displacedPoint } from './foldMath.js'

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }

// Numerical normal of the displaced surface: cross product of two finite-difference tangents.
function numericNormal(n, t) {
  const u = unit(n)
  const a = Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]
  const e1 = unit(cross(u, a))
  const e2 = cross(u, e1)
  const d = 1e-5
  const step = (e) => unit(u.map((x, i) => x + d * e[i]))
  const minus = (e) => unit(u.map((x, i) => x - d * e[i]))
  const tangent = (e) => {
    const p1 = displacedPoint(step(e), t)
    const p0 = displacedPoint(minus(e), t)
    return p1.map((x, i) => (x - p0[i]) / (2 * d))
  }
  return unit(cross(tangent(e1), tangent(e2)))
}

test('displaced normals agree with the numerical surface normal', () => {
  const samples = [
    [0.3, 0.7, 0.2], [-0.8, 0.1, 0.5], [0.0, -0.4, -0.9], [0.6, 0.6, -0.5], [-0.2, -0.9, 0.3],
  ]
  for (const t of [0, 1.7, 4.2]) {
    for (const n of samples) {
      const analytic = displacedNormal(n, t)
      const numeric = numericNormal(n, t)
      assert.ok(Math.abs(Math.abs(dot(analytic, numeric)) - 1) < 1e-3,
        `normal mismatch at n=${n} t=${t}: dot=${dot(analytic, numeric)}`)
    }
  }
})

test('the lighting normal differs from the undisplaced sphere normal where the fold bends the surface', () => {
  // The review found lighting followed the undisplaced normal (= n).
  const n = [0.3, 0.7, 0.2]
  const sphere = unit(n)
  const displaced = displacedNormal(n, 1.0)
  assert.ok(Math.abs(dot(sphere, displaced) - 1) > 1e-3, 'displaced normal should not equal the sphere normal')
})
