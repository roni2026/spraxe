'use client';

import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, Hand } from 'lucide-react';
import type { Controller } from './Scene';

const Scene = lazy(() => import('./Scene'));
const T = { A: 2.6, B: 2.2, C: 3.8, D: 2.2, F: 0.9, X: 2.4 };
const CYCLE = T.A + T.B + T.C + T.D + T.F + T.X;
const STAGES = ['Assembled', 'Disassembly', 'Detailed view', 'Reassembly'];
const STAGE_TIMES = [0, T.A + 0.05, T.A + T.B + 0.05, T.A + T.B + T.C + 0.05];

const SHOWCASE = [
  { title: 'JBL Boombox', kicker: 'Acoustic architecture', blurb: 'Body, fabric grille, housing, handle, end caps, passive radiators, controls and indicators separate in sequence.' },
  { title: 'QCY Earbuds', kicker: 'Compact audio engineering', blurb: 'Charging case, shells, faceplates, nozzle rings, ear tips, microphones and contacts form a complete exploded view.' },
  { title: 'Apple Watch', kicker: 'Original product geometry', blurb: 'Aluminum case, glass, display, ceramic back, crown, side button, connectors and band parts assemble with precision.' },
  { title: 'CCTV Camera', kicker: 'Security optics', blurb: 'Fifty-two parts reveal both optical assemblies, LED ring, antennas, mounting hardware, PCBs, speaker and pan motor.' },
];

class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function Showcase3D() {
  const box = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const [idx, setIdx] = useState(0);
  const [stage, setStage] = useState(0);
  const ctl = useRef<Controller>({ idx: 0, next: null, time: 0, scroll: 0, dragV: 0, dragging: false, userRot: 0, mouse: { x: 0, y: 0 }, stage: 0 });
  ctl.current.onChange = (product, nextStage) => { setIdx(product); setStage(nextStage); };

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setMounted(true);
    }, { rootMargin: '200px' });
    if (box.current) observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let raf = 0;
    const tick = () => {
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, ctl.current.time / (CYCLE - T.X))})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [visible]);

  const jump = (next: number) => {
    const controller = ctl.current;
    if (next === controller.idx && controller.next == null) return;
    controller.next = next;
    const reassemblyStart = T.A + T.B + T.C;
    if (controller.time < T.A) controller.time = CYCLE - T.X;
    else if (controller.time < T.A + T.B) controller.time = reassemblyStart + (1 - (controller.time - T.A) / T.B) * T.D;
    else if (controller.time < reassemblyStart) controller.time = reassemblyStart;
  };

  const seekStage = (next: number) => {
    ctl.current.time = STAGE_TIMES[next];
    ctl.current.stage = next;
    setStage(next);
  };

  const onMove = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect();
    ctl.current.mouse = { x: ((event.clientX - rect.left) / rect.width) * 2 - 1, y: -(((event.clientY - rect.top) / rect.height) * 2 - 1) };
    if (drag.current) {
      const dx = (event.clientX - drag.current.x) * 0.008;
      drag.current.x = event.clientX;
      ctl.current.userRot += dx;
      ctl.current.dragV = dx;
    }
  };
  const item = SHOWCASE[idx];

  return (
    <section className="pb-5 md:pb-8">
      <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
        <div ref={box} className="relative overflow-hidden rounded-2xl border bg-white shadow-sm">
          <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_70%_40%,#ffffff_0%,#f3f6fb_55%,#e6ecf6_100%)]" />
          <div className="relative grid min-h-[520px] md:min-h-[480px] md:grid-cols-[0.82fr_1.18fr]">
            <div className="relative z-10 order-2 flex flex-col justify-between gap-6 p-5 md:order-1 md:p-8 lg:p-10">
              <div key={idx} className="animate-[fadeUp_.6s_cubic-bezier(.22,1,.36,1)]">
                <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0F48A2]">{item.kicker}</div>
                <h2 className="mt-2 font-heading text-2xl font-bold tracking-tight text-gray-900 md:text-4xl">{item.title}, inside out.</h2>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-gray-600 md:text-base">{item.blurb}</p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <a href="/products" className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0F48A2] px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-blue-800">Shop products <ArrowRight className="h-4 w-4" /></a>
                  <span className="hidden items-center gap-1.5 text-xs text-gray-500 md:inline-flex"><Hand className="h-3.5 w-3.5" />Drag to inspect</span>
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-gray-500">
                  {STAGES.map((name, i) => <button key={name} type="button" onClick={() => seekStage(i)} className={i === stage ? 'text-gray-900' : 'hover:text-blue-900'}>{name}</button>)}
                </div>
                <div className="h-[3px] overflow-hidden rounded-full bg-gray-200"><div ref={bar} className="h-full origin-left rounded-full bg-[#0F48A2]" style={{ transform: 'scaleX(0)' }} /></div>
              </div>
            </div>
            <div className="relative order-1 h-[300px] cursor-grab select-none touch-pan-y active:cursor-grabbing md:order-2 md:h-auto" onPointerMove={onMove} onPointerDown={(event) => { drag.current = { x: event.clientX }; ctl.current.dragging = true; }} onPointerUp={() => { drag.current = null; ctl.current.dragging = false; }} onPointerLeave={() => { drag.current = null; ctl.current.dragging = false; ctl.current.mouse = { x: 0, y: 0 }; }}>
              <div ref={(element) => { ctl.current.overlay = element; }} className="pointer-events-none absolute inset-0 z-10 overflow-hidden" />
              {mounted ? <SceneBoundary fallback={<StageFallback />}><Suspense fallback={<StageFallback />}><Scene ctl={ctl.current} active={visible} /></Suspense></SceneBoundary> : <StageFallback />}
            </div>
          </div>
          <div className="relative z-10 grid grid-cols-4 border-t border-gray-200/80 bg-white/70 backdrop-blur">
            {SHOWCASE.map((product, i) => <button key={product.title} type="button" onClick={() => jump(i)} className={`relative px-2 py-3 text-left transition md:px-5 ${i === idx ? 'bg-white' : 'hover:bg-white/80'}`}><span className={`absolute inset-x-0 top-0 h-0.5 ${i === idx ? 'bg-[#0F48A2]' : 'bg-transparent'}`} /><span className="block text-[10px] font-bold text-gray-400">0{i + 1}</span><span className={`block truncate text-xs font-semibold md:text-sm ${i === idx ? 'text-blue-900' : 'text-gray-700'}`}>{product.title}</span></button>)}
          </div>
        </div>
      </div>
    </section>
  );
}

function StageFallback() {
  return <div className="absolute inset-0 flex items-center justify-center"><div className="h-40 w-40 animate-pulse rounded-full bg-gradient-to-br from-white to-gray-200 shadow-inner" /></div>;
}
