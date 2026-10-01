import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Hand } from 'lucide-react'
import { api, type Category } from '../lib/api'
import { href } from '../lib/router'
import type { Controller } from './Scene'

// Retry once (e.g. after a dev-server dependency reload) before giving up on the 3D chunk
const Scene = lazy(() =>
  import('./Scene').catch(() => new Promise<typeof import('./Scene')>((r, j) => setTimeout(() => import('./Scene').then(r, j), 800))),
)

// If WebGL or the 3D chunk fails, keep the hero (and the rest of the page) working with a static stage
class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
// Mirrors timeline constants in Scene (kept here so the DOM shell doesn't pull three.js into the main chunk)
const T = { A: 2.6, B: 2.2, C: 3.8, D: 2.2, F: 0.9, X: 2.4 }
const CYCLE = T.A + T.B + T.C + T.D + T.F + T.X
const STAGES = ['Assembled', 'Disassembly', 'Detailed view', 'Reassembly']
const STAGE_TIMES = [0, T.A + 0.05, T.A + T.B + 0.05, T.A + T.B + T.C + 0.05]

const SHOWCASE = [
  {
    cat: 'Home Electronics',
    title: 'JBL Boombox',
    kicker: 'Acoustic architecture',
    blurb: 'The uploaded body, fabric grille, top housing, handle, end caps, passive radiators, controls and indicators separate in sequence.',
    source: 'https://github.com/roni2026/3d-models/tree/main/jbl_boombox_parts',
    credit: 'Spraxe JBL Boombox model · Apache 2.0',
  },
  {
    cat: 'Headphone',
    title: 'QCY Earbuds',
    kicker: 'Compact audio engineering',
    blurb: 'The uploaded charging case, shells, faceplates, logos, nozzle rings, ear tips, microphones and contacts form a complete exploded view.',
    source: 'https://github.com/roni2026/3d-models/tree/main/qcy_earbuds_parts',
    credit: 'Spraxe QCY Earbuds model · Apache 2.0',
  },
  {
    cat: 'Watches',
    title: 'Apple Watch',
    kicker: 'Original product geometry',
    blurb: 'The uploaded aluminum case, glass, display, ceramic back, crown, side button, connectors and band parts assemble with precision.',
    source: 'https://github.com/roni2026/3d-models/tree/main/apple_watch_parts',
    credit: 'Spraxe Apple Watch model · Apache 2.0',
  },
  {
    cat: 'CCTV Camera',
    title: 'CCTV Camera',
    kicker: 'Security optics',
    blurb: 'Fifty-two uploaded parts reveal both optical assemblies, LED ring, antennas, mounting hardware, PCBs, speaker and pan motor.',
    source: 'https://github.com/roni2026/3d-models/tree/main/cc%20camera',
    credit: 'Spraxe CCTV Camera model · Apache 2.0',
  },
]

export default function Showcase3D() {
  const box = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const [mounted, setMounted] = useState(false)
  const [visible, setVisible] = useState(false)
  const [idx, setIdx] = useState(0)
  const [stage, setStage] = useState(0)
  const [cats, setCats] = useState<Category[]>([])
  const ctl = useRef<Controller>({ idx: 0, next: null, time: 0, scroll: 0, dragV: 0, dragging: false, userRot: 0, mouse: { x: 0, y: 0 }, stage: 0 })
  ctl.current.onChange = (i, s) => {
    setIdx(i)
    setStage(s)
  }

  // lazy-mount the WebGL scene only once the hero approaches the viewport; pause when off-screen
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      setVisible(e.isIntersecting)
      if (e.isIntersecting) setMounted(true)
    }, { rootMargin: '200px' })
    if (box.current) io.observe(box.current)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    api.categories().then(setCats).catch(() => {})
  }, [])
  const catFor = (i: number) => cats.find((c) => c.name.toLowerCase() === SHOWCASE[i].cat.toLowerCase())
  const cat = catFor(idx)

  // scroll gently scrubs the timeline while the hero is on screen (never blocks page scroll)
  useEffect(() => {
    let lastY = window.scrollY
    const on = () => {
      const dy = window.scrollY - lastY
      lastY = window.scrollY
      if (visible) ctl.current.scroll += Math.max(-0.4, Math.min(0.4, dy * 0.006))
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [visible])

  // stage progress bar
  useEffect(() => {
    if (!visible) return
    let raf = 0
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, ctl.current.time / (CYCLE - T.X))})`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [visible])

  const jump = (next: number) => {
    const c = ctl.current
    if (next === c.idx && c.next == null) return
    c.next = next
    const reassemblyStart = T.A + T.B + T.C
    if (c.time < T.A) c.time = CYCLE - T.X
    else if (c.time < T.A + T.B) c.time = reassemblyStart + (1 - (c.time - T.A) / T.B) * T.D
    else if (c.time < reassemblyStart) c.time = reassemblyStart
  }

  const drag = useRef<{ x: number } | null>(null)
  const onMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    ctl.current.mouse = { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }
    if (drag.current) {
      const dx = (e.clientX - drag.current.x) * 0.008
      drag.current.x = e.clientX
      ctl.current.userRot += dx
      ctl.current.dragV = dx
    }
  }
  const s = SHOWCASE[idx]
  const seekStage = (i: number) => {
    ctl.current.time = STAGE_TIMES[i]
    ctl.current.stage = i
    setStage(i)
  }

  return (
    <section className="pb-4 md:pb-6">
      <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
        <div ref={box} className="relative overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_70%_40%,#ffffff_0%,#f3f6fb_55%,#e6ecf6_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#dfe6f2]/70 to-transparent" />
          <div className="relative grid md:grid-cols-[0.82fr_1.18fr] min-h-[520px] md:min-h-[480px]">
            {/* Copy */}
            <div className="relative z-10 order-2 md:order-1 flex flex-col justify-between p-5 md:p-8 lg:p-10 gap-6">
              <div key={idx} className="animate-[fadeUp_.6s_cubic-bezier(.22,1,.36,1)]">
                <div className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#0F48A2]">{s.kicker}</div>
                <h2 className="mt-2 font-heading text-2xl md:text-4xl font-bold tracking-tight text-gray-900">{s.title}, inside out.</h2>
                <p className="mt-3 text-sm md:text-base text-gray-600 max-w-md leading-relaxed">{s.blurb}</p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a href={cat ? href(`/products?category=${cat.id}&name=${encodeURIComponent(cat.name)}`) : href('/products')} className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-sm font-semibold shadow-[0_8px_20px_-8px_rgba(30,58,138,.6)] transition">
                    Shop {s.cat} <ArrowRight className="h-4 w-4" />
                  </a>
                  <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-gray-500"><Hand className="h-3.5 w-3.5" />Drag to inspect</span>
                </div>
                <a
                  href={s.source}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-block text-[10px] text-gray-400 underline decoration-gray-300 underline-offset-2 hover:text-gray-600"
                >
                  {s.credit}
                </a>
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 mb-2">
                  {STAGES.map((n, i) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => seekStage(i)}
                      className={`transition-colors hover:text-blue-900 ${i === stage ? 'text-gray-900' : ''}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="h-[3px] rounded-full bg-gray-200 overflow-hidden">
                  <div ref={bar} className="h-full origin-left bg-[#0F48A2] rounded-full" style={{ transform: 'scaleX(0)' }} />
                </div>
              </div>
            </div>

            {/* 3D stage */}
            <div
              className="relative order-1 md:order-2 h-[300px] md:h-auto cursor-grab active:cursor-grabbing touch-pan-y select-none"
              onPointerMove={onMove}
              onPointerDown={(e) => {
                drag.current = { x: e.clientX }
                ctl.current.dragging = true
              }}
              onPointerUp={() => {
                drag.current = null
                ctl.current.dragging = false
              }}
              onPointerLeave={() => {
                drag.current = null
                ctl.current.dragging = false
                ctl.current.mouse = { x: 0, y: 0 }
              }}
            >
              {/* labels are appended here imperatively by the scene; React never renders children into it */}
              <div ref={(el) => void (ctl.current.overlay = el)} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
              {mounted ? (
                <SceneBoundary fallback={<StageFallback />}>
                  <Suspense fallback={<StageFallback />}>
                    <Scene ctl={ctl.current} active={visible} />
                  </Suspense>
                </SceneBoundary>
              ) : (
                <StageFallback />
              )}
            </div>
          </div>

          <div className="relative z-10 grid grid-cols-4 border-t border-gray-200/80 bg-white/70 backdrop-blur">
            {SHOWCASE.map((item, i) => (
              <button
                key={item.title}
                type="button"
                onClick={() => jump(i)}
                className={`relative px-2 py-3 text-left transition md:px-5 ${i === idx ? 'bg-white' : 'hover:bg-white/80'}`}
              >
                <span className={`absolute inset-x-0 top-0 h-[2px] ${i === idx ? 'bg-[#0F48A2]' : 'bg-transparent'}`} />
                <span className="block text-[10px] font-bold tabular-nums text-gray-400">0{i + 1}</span>
                <span className={`block truncate text-xs font-semibold md:text-sm ${i === idx ? 'text-blue-900' : 'text-gray-700'}`}>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function StageFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="h-40 w-40 rounded-full bg-gradient-to-br from-white to-gray-200 shadow-[inset_0_-12px_30px_rgba(15,42,85,.12)] animate-pulse" />
    </div>
  )
}
