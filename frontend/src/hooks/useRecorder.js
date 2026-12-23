import { useEffect, useRef, useState } from 'react'

export default function useRecorder() {
  const [state, setState] = useState({
    recording: false,
    paused: false,
    seconds: 0,
    blob: null,
    url: '',
    mimeType: 'audio/webm',
    error: '',
    levels: new Array(28).fill(4),
  })

  const recRef = useRef(null)
  const timerRef = useRef(null)
  const rafRef = useRef(0)
  const audioCtxRef = useRef(null)
  const analyserRef = useRef(null)
  const aliveRef = useRef(true)

  const cleanupAudioGraph = () => {
    cancelAnimationFrame(rafRef.current)
    clearInterval(timerRef.current)
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {})
    }
    audioCtxRef.current = null
    analyserRef.current = null
  }

  const releaseRecorder = (r) => {
    cleanupAudioGraph()
    r?.stream?.getTracks().forEach((t) => t.stop())
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      releaseRecorder(recRef.current)
    }
  }, [])

  useEffect(() => {
    return () => {
      if (state.url) URL.revokeObjectURL(state.url)
    }
  }, [state.url])

  function startWaveformLoop() {
    const analyser = analyserRef.current
    if (!analyser) return
    const data = new Uint8Array(analyser.frequencyBinCount)
    const tick = () => {
      if (!aliveRef.current || !analyserRef.current) return
      analyser.getByteFrequencyData(data)
      const bars = []
      const step = Math.max(1, Math.floor(data.length / 28))
      for (let i = 0; i < 28; i++) {
        const val = data[i * step] || 0
        bars.push(Math.max(4, Math.round((val / 255) * 34)))
      }
      setState((s) => ({ ...s, levels: bars }))
      rafRef.current = requestAnimationFrame(tick)
    }
    tick()
  }

  async function start() {
    if (recRef.current && recRef.current.state !== 'inactive') return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!aliveRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : ''

      const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream)
      const chunks = []

      // Web Audio API waveform analyser
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)()
        const source = ctx.createMediaStreamSource(stream)
        const analyser = ctx.createAnalyser()
        analyser.fftSize = 128
        source.connect(analyser)
        audioCtxRef.current = ctx
        analyserRef.current = analyser
      } catch {
        // Fallback if Web Audio API is unavailable
      }

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data)
      }

      recorder.onstop = () => {
        releaseRecorder(recorder)
        const actualMime = (recorder.mimeType || preferredMime || 'audio/webm').split(';')[0]
        const blob = new Blob(chunks, { type: actualMime })
        if (aliveRef.current) {
          setState((s) => ({
            ...s,
            recording: false,
            paused: false,
            blob,
            mimeType: actualMime,
            url: URL.createObjectURL(blob),
            levels: new Array(28).fill(4),
          }))
        }
      }

      recorder.start(200)
      recRef.current = recorder
      setState({
        recording: true,
        paused: false,
        seconds: 0,
        blob: null,
        url: '',
        mimeType: 'audio/webm',
        error: '',
        levels: new Array(28).fill(6),
      })

      timerRef.current = setInterval(() => {
        setState((s) => (s.paused ? s : { ...s, seconds: s.seconds + 1 }))
      }, 1000)

      startWaveformLoop()
    } catch {
      setState((s) => ({
        ...s,
        error: 'Microphone unavailable. Allow microphone access in your browser, or upload an audio file.',
      }))
    }
  }

  function pause() {
    const r = recRef.current
    if (r && r.state === 'recording' && typeof r.pause === 'function') {
      r.pause()
      setState((s) => ({ ...s, paused: true, levels: new Array(28).fill(4) }))
    }
  }

  function resume() {
    const r = recRef.current
    if (r && r.state === 'paused' && typeof r.resume === 'function') {
      r.resume()
      setState((s) => ({ ...s, paused: false }))
    }
  }

  function stop() {
    const r = recRef.current
    if (r && r.state !== 'inactive') r.stop()
  }

  function remove() {
    setState((s) => ({
      ...s,
      blob: null,
      url: '',
      seconds: 0,
      paused: false,
      error: '',
      levels: new Array(28).fill(4),
    }))
  }

  return { ...state, start, pause, resume, stop, remove }
}
