import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme } from '../context/ThemeContext'

// Soft, folded mass: a dense sphere whose surface is gently pushed in and out by low-frequency
// waves. It is a single closed surface with no tube, loop, knot, facet or particle, so it does not
// read as a snake, a hexagon or a cloud of dust.
const FOLD_VERT = `
uniform float uTime;
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vFold;

// Constants mirror src/lib/foldMath.js, which is unit-tested against the displaced surface.
const float RADIUS = 1.6;
const float AMP = 0.3;

void main() {
  vec3 n = normalize(position);
  float ax = n.x * 2.1 + uTime * 0.35;
  float ay = n.y * 1.7 - uTime * 0.28;
  float az = n.z * 2.6 + uTime * 0.22;
  float fold = sin(ax) * 0.5 + sin(ay) * 0.5 + cos(az) * 0.35;

  // Gradient of the fold over the sphere, projected onto the tangent plane.
  vec3 g = vec3(1.05 * cos(ax), 0.85 * cos(ay), -0.91 * sin(az));
  vec3 gt = g - dot(g, n) * n;

  // Normal of the displaced surface p = n * h, with h = RADIUS + AMP * fold: N ~ h*n - AMP*gt.
  // Lighting and rim use this normal, so shading follows the folds instead of the undisplaced sphere.
  float h = RADIUS + AMP * fold;
  vec3 objNormal = normalize(h * n - AMP * gt);

  vec3 p = n * h;
  vFold = fold;
  vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
  vNormal = normalize(normalMatrix * objNormal);
  vViewDir = normalize(-mvPos.xyz);
  gl_Position = projectionMatrix * mvPos;
}
`

const FOLD_FRAG = `
varying vec3 vNormal;
varying vec3 vViewDir;
varying float vFold;
uniform float uDark;

void main() {
  float fresnel = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.2);
  float light = clamp(dot(vNormal, normalize(vec3(0.4, 0.6, 0.7))) * 0.5 + 0.5, 0.0, 1.0);

  vec3 forest = vec3(0.094, 0.345, 0.267); // #185844
  vec3 sage   = vec3(0.471, 0.580, 0.498); // #78947F
  vec3 gold   = vec3(0.690, 0.541, 0.310); // #B08A4F
  vec3 ivory  = vec3(0.949, 0.922, 0.867); // #F2EBDD

  vec3 body = mix(forest, sage, clamp(vFold * 0.5 + 0.5, 0.0, 1.0) * 0.45);
  body *= 0.75 + 0.35 * light;
  vec3 rim = mix(gold, ivory, uDark * 0.35);
  vec3 col = mix(body, rim, fresnel * 0.8);

  float alpha = mix(0.18, 0.5, fresnel) * (0.85 + 0.15 * light);
  gl_FragColor = vec4(col, alpha);
}
`

export default function CinematicStage3D({ scrollProgressRef }) {
  const containerRef = useRef(null)
  const { animationsPaused, theme } = useTheme()
  const themeRef = useRef(theme)
  themeRef.current = theme

  useEffect(() => {
    const el = containerRef.current
    if (!el || animationsPaused) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' })
    } catch {
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.35)
    renderer.setPixelRatio(dpr)
    renderer.setSize(window.innerWidth, window.innerHeight)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 100)
    camera.position.set(0, 0, 7.2)

    const stageGroup = new THREE.Group()
    scene.add(stageGroup)

    const uniforms = {
      uTime: { value: 0 },
      uDark: { value: themeRef.current === 'dark' ? 1.0 : 0.0 },
    }
    const foldGeo = new THREE.SphereGeometry(1.6, 96, 72)
    const foldMat = new THREE.ShaderMaterial({
      vertexShader: FOLD_VERT,
      fragmentShader: FOLD_FRAG,
      uniforms,
      transparent: true,
      depthWrite: false,
    })
    // Main form: flattened and slightly asymmetric so it reads as a carved, folded mass.
    const sculpture = new THREE.Mesh(foldGeo, foldMat)
    sculpture.position.set(0, 0.1, -1.2)
    sculpture.scale.set(1.38, 1.0, 0.62)
    stageGroup.add(sculpture)

    // Secondary, smaller form further back for layered depth (shares geometry and material).
    const echo = new THREE.Mesh(foldGeo, foldMat)
    echo.position.set(1.7, -1.1, -3.4)
    echo.scale.set(0.7, 0.55, 0.4)
    stageGroup.add(echo)

    let mouseX = 0
    let mouseY = 0
    const onMove = (e) => {
      mouseX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.45
      mouseY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 0.35
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    const onResize = () => {
      camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1)
      camera.updateProjectionMatrix()
      renderer.setSize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', onResize)

    let raf = 0
    const clock = new THREE.Clock()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const t = clock.getElapsedTime()
      const scroll = scrollProgressRef?.current ?? 0

      uniforms.uTime.value = t
      uniforms.uDark.value += ((themeRef.current === 'dark' ? 1.0 : 0.0) - uniforms.uDark.value) * 0.08

      // Scroll-controlled camera dolly and sculpture choreography (unchanged behaviour)
      const targetCamZ = 7.2 - scroll * 2.2
      const targetCamY = -scroll * 0.9
      const targetCamX = Math.sin(scroll * Math.PI * 1.5) * 0.85

      camera.position.z += (targetCamZ - camera.position.z) * 0.06
      camera.position.y += (targetCamY - camera.position.y) * 0.06
      camera.position.x += (targetCamX + mouseX * 0.6 - camera.position.x) * 0.05
      camera.lookAt(0, -scroll * 0.3, -1)

      sculpture.rotation.y = t * 0.12 + scroll * Math.PI * 1.2
      sculpture.rotation.x = Math.sin(t * 0.18) * 0.15 + scroll * 0.5 + mouseY * 0.35
      echo.rotation.y = -t * 0.08 - scroll * Math.PI * 0.7
      echo.rotation.z = scroll * 0.4

      renderer.render(scene, camera)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      foldGeo.dispose()
      foldMat.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement)
      }
    }
  }, [animationsPaused, scrollProgressRef])

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    />
  )
}
