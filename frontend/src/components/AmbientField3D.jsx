import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { useTheme } from '../context/ThemeContext'

const VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 1.0);
}
`

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform float uTime;
uniform vec2 uMouse;
uniform float uDark;

void main() {
  vec2 uv = vUv;
  float t = uTime * 0.22;

  // Organic flowing liquid waves (no polygons, no grids)
  float wave1 = sin(uv.x * 3.1 + t + cos(uv.y * 2.4 - t * 0.7)) * 0.5 + 0.5;
  float wave2 = cos(uv.y * 2.8 - t * 0.8 + sin(uv.x * 2.2 + t * 0.5)) * 0.5 + 0.5;
  float flow = mix(wave1, wave2, 0.5);

  // Pointer-reactive warm luminous clarity portal
  float dist = distance(uv, uMouse);
  float portal = smoothstep(0.62, 0.0, dist);

  vec3 darkBase = vec3(0.063, 0.184, 0.153);   // #102F27
  vec3 darkMid  = vec3(0.094, 0.345, 0.267);   // #185844
  vec3 lightBase = vec3(0.949, 0.922, 0.867);  // #F2EBDD
  vec3 lightMid  = vec3(0.914, 0.886, 0.824);  // #E9E2D2
  vec3 goldGlow  = vec3(0.690, 0.541, 0.310);  // #B08A4F
  vec3 sageMist  = vec3(0.471, 0.580, 0.498);  // #78947F

  vec3 base = mix(lightBase, darkBase, uDark);
  vec3 mid  = mix(lightMid, darkMid, uDark);

  vec3 col = mix(base, mid, flow * 0.65);
  col = mix(col, sageMist, smoothstep(0.35, 0.95, wave1) * (uDark > 0.5 ? 0.22 : 0.14));
  col += goldGlow * portal * (uDark > 0.5 ? 0.24 : 0.16);

  gl_FragColor = vec4(col, 0.92);
}
`

export default function AmbientField3D() {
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
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' })
    } catch {
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
    renderer.setPixelRatio(dpr)
    renderer.setSize(el.clientWidth, el.clientHeight)
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.55) },
      uDark: { value: themeRef.current === 'dark' ? 1.0 : 0.0 },
    }

    const geo = new THREE.PlaneGeometry(2, 2)
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms,
      transparent: true,
    })
    scene.add(new THREE.Mesh(geo, mat))

    const targetMouse = new THREE.Vector2(0.5, 0.55)
    const onMove = (e) => {
      targetMouse.x = e.clientX / Math.max(window.innerWidth, 1)
      targetMouse.y = 1.0 - e.clientY / Math.max(window.innerHeight, 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })

    const onResize = () => {
      if (!el) return
      renderer.setSize(el.clientWidth, el.clientHeight)
    }
    window.addEventListener('resize', onResize)

    let raf = 0
    const clock = new THREE.Clock()
    const tick = () => {
      raf = requestAnimationFrame(tick)
      uniforms.uTime.value = clock.getElapsedTime()
      uniforms.uMouse.value.lerp(targetMouse, 0.04)
      uniforms.uDark.value += ((themeRef.current === 'dark' ? 1.0 : 0.0) - uniforms.uDark.value) * 0.08
      renderer.render(scene, camera)
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('resize', onResize)
      geo.dispose()
      mat.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement)
      }
    }
  }, [animationsPaused])

  return <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" />
}
