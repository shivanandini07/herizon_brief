// CPU mirror of the fold displacement in CinematicStage3D's vertex shader. The shader and this file
// must use the same constants. The tests check the normal numerically against the displaced surface.

export const RADIUS = 1.6
export const AMP = 0.3

export function foldValue(n, t) {
  const ax = n[0] * 2.1 + t * 0.35
  const ay = n[1] * 1.7 - t * 0.28
  const az = n[2] * 2.6 + t * 0.22
  return Math.sin(ax) * 0.5 + Math.sin(ay) * 0.5 + Math.cos(az) * 0.35
}

// Gradient of the fold with respect to the unit-sphere point n, projected onto the sphere's tangent plane.
export function foldTangentGradient(n, t) {
  const ax = n[0] * 2.1 + t * 0.35
  const ay = n[1] * 1.7 - t * 0.28
  const az = n[2] * 2.6 + t * 0.22
  const g = [1.05 * Math.cos(ax), 0.85 * Math.cos(ay), -0.91 * Math.sin(az)]
  const d = g[0] * n[0] + g[1] * n[1] + g[2] * n[2]
  return [g[0] - d * n[0], g[1] - d * n[1], g[2] - d * n[2]]
}

const len = (v) => Math.hypot(v[0], v[1], v[2])
const norm = (v) => {
  const l = len(v) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

// Normal of the displaced surface p(n) = n * (RADIUS + AMP * fold(n)): N ∝ h·n − AMP·∇h.
export function displacedNormal(n, t) {
  const u = norm(n)
  const h = RADIUS + AMP * foldValue(u, t)
  const gt = foldTangentGradient(u, t)
  return norm([h * u[0] - AMP * gt[0], h * u[1] - AMP * gt[1], h * u[2] - AMP * gt[2]])
}

export function displacedPoint(n, t) {
  const u = norm(n)
  const h = RADIUS + AMP * foldValue(u, t)
  return [u[0] * h, u[1] * h, u[2] * h]
}
