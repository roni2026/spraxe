'use client';

import { useEffect, useMemo, useReducer, useRef, type MutableRefObject } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { useShowcaseModels, type ModelDef, type PartDef } from './models'

// Timeline (seconds): assembled → disassembly → detailed view → reassembly → lock → transition
export const T = { A: 2.6, B: 2.2, C: 3.8, D: 2.2, F: 0.9, X: 2.4 }
export const CYCLE = T.A + T.B + T.C + T.D + T.F + T.X
export const STAGES = ['Assembled', 'Disassembly', 'Detailed view', 'Reassembly'] as const

export type Controller = {
  idx: number
  next: number | null
  time: number
  scroll: number
  dragV: number
  dragging: boolean
  userRot: number
  mouse: { x: number; y: number }
  stage: number
  overlay?: HTMLDivElement | null // plain DOM layer for part labels (avoids nested React roots)
  onChange?: (idx: number, stage: number) => void
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

export function explodeAt(t: number) {
  if (t < T.A) return 0
  if (t < T.A + T.B) return (t - T.A) / T.B
  if (t < T.A + T.B + T.C) return 1
  if (t < T.A + T.B + T.C + T.D) return 1 - (t - T.A - T.B - T.C) / T.D
  return 0
}
function stageAt(t: number) {
  if (t < T.A) return 0
  if (t < T.A + T.B) return 1
  if (t < T.A + T.B + T.C) return 2
  if (t < T.A + T.B + T.C + T.D) return 3
  return 0
}

const _v = new THREE.Vector3()

function Part({ def, explode, showLabel, ctl }: { def: PartDef; explode: MutableRefObject<number>; showLabel: boolean; ctl: Controller }) {
  const g = useRef<THREE.Group>(null)
  const inner = useRef<THREE.Group>(null)
  const label = useRef<HTMLDivElement | null>(null)
  useEffect(() => {
    const host = ctl.overlay
    if (!showLabel || !def.label || !host) return
    const el = document.createElement('div')
    el.className = 'absolute left-0 top-0 whitespace-nowrap rounded-full border border-gray-200 bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-gray-700 shadow-sm backdrop-blur pointer-events-none'
    el.style.opacity = '0'
    el.textContent = def.label
    host.appendChild(el)
    label.current = el
    return () => {
      el.remove()
      label.current = null
    }
  }, [showLabel, def.label, ctl])
  const p = def.p ?? [0, 0, 0]
  const r = def.r ?? [0, 0, 0]
  const dr = def.dr ?? [0, 0, 0]
  const delay = def.delay ?? 0
  useFrame((state, dt) => {
    // per-part stagger so components separate in sequence and lock back in reverse
    const e = ease(clamp((explode.current - delay) / (1 - 0.4)))
    if (!g.current) return
    g.current.position.set(p[0] + def.d[0] * e, p[1] + def.d[1] * e, p[2] + def.d[2] * e)
    g.current.rotation.set(r[0] + dr[0] * e, r[1] + dr[1] * e, r[2] + dr[2] * e)
    if (def.spin && inner.current) inner.current.rotation.z += def.spin * dt * (0.25 + e * 1.5)
    if (label.current) {
      const o = clamp((explode.current - 0.82) / 0.18)
      g.current.localToWorld(_v.set(0, 0.32, 0)).project(state.camera)
      const x = ((_v.x + 1) / 2) * state.size.width
      const y = ((1 - _v.y) / 2) * state.size.height + (1 - o) * 6
      label.current.style.opacity = String(o)
      label.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`
    }
  })
  return (
    <group ref={g}>
      <group ref={inner}>{def.node}</group>
    </group>
  )
}

function Product({ def, slot, ctl, mobile }: { def: ModelDef; slot: 'current' | 'next'; ctl: Controller; mobile: boolean }) {
  const root = useRef<THREE.Group>(null)
  const explode = useRef(0)
  const labelKeys = useMemo(() => new Set(def.parts.filter((p) => p.label).slice(0, mobile ? 3 : 8).map((p) => p.key)), [def, mobile])
  useFrame((state) => {
    const t = ctl.time
    const tx = smoother(clamp((t - (CYCLE - T.X)) / T.X))
    const lockStart = T.A + T.B + T.C + T.D
    explode.current = slot === 'current' ? explodeAt(t) : 0
    if (!root.current) return
    root.current.visible = slot === 'current' || t >= CYCLE - T.X
    const now = state.clock.elapsedTime
    // slow idle rotation + user drag inertia
    const idle = Math.sin(now * 0.35) * 0.35 + (slot === 'current' ? ctl.userRot : 0)
    const lift = Math.sin(tx * Math.PI) * 0.16
    if (slot === 'current') {
      root.current.position.set(-tx * 3.2, lift + Math.sin(now * 0.8) * 0.03, -tx * 2.2)
      root.current.rotation.set(def.groupRot[0], def.groupRot[1] + idle - tx * 0.72, def.groupRot[2])
      const lock = t > lockStart && t < lockStart + T.F ? Math.sin(((t - lockStart) / T.F) * Math.PI) * 0.025 : 0
      root.current.scale.setScalar(def.scale * (1 + lock) * (1 - tx * 0.3))
    } else {
      root.current.position.set((1 - tx) * 3.2, lift, -(1 - tx) * 2.2)
      root.current.rotation.set(def.groupRot[0], def.groupRot[1] + (1 - tx) * 0.72 + Math.sin(now * 0.35) * 0.35, def.groupRot[2])
      root.current.scale.setScalar(def.scale * (0.7 + tx * 0.3))
    }
  })
  return (
    <group ref={root}>
      {def.parts.map((p) => (
        <Part key={p.key} def={p} explode={explode} showLabel={slot === 'current' && labelKeys.has(p.key)} ctl={ctl} />
      ))}
    </group>
  )
}

function Rig({ ctl, defs, mobile }: { ctl: Controller; defs: ModelDef[]; mobile: boolean }) {
  const { camera } = useThree()
  const key = useRef<THREE.DirectionalLight>(null)
  const tmp = useMemo(() => new THREE.Color(), [])
  const look = useMemo(() => new THREE.Vector3(), [])

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    // advance timeline: autoplay + scroll scrub (scroll up rewinds within the current product)
    ctl.time += dt + ctl.scroll
    ctl.scroll *= 0
    if (ctl.time < 0) ctl.time = 0
    if (ctl.time >= CYCLE) {
      ctl.idx = ctl.next ?? (ctl.idx + 1) % defs.length
      ctl.next = null
      ctl.time = 0
      ctl.userRot = 0
      ctl.stage = 0
      ctl.onChange?.(ctl.idx, 0)
    }
    if (!ctl.dragging) {
      ctl.userRot += ctl.dragV
      ctl.dragV *= 0.94
      ctl.userRot *= 0.985
    }
    const st = stageAt(ctl.time)
    if (st !== ctl.stage) {
      ctl.stage = st
      ctl.onChange?.(ctl.idx, st)
    }

    const cur = defs[ctl.idx]
    const nxt = defs[ctl.next ?? (ctl.idx + 1) % defs.length]
    const e = ease(explodeAt(ctl.time))
    const tx = smoother(clamp((ctl.time - (CYCLE - T.X)) / T.X))
    const detail = ctl.time > T.A + T.B && ctl.time < T.A + T.B + T.C ? (ctl.time - T.A - T.B) / T.C : 0
    const dist = THREE.MathUtils.lerp(cur.camDist[0], cur.camDist[1], e) * (mobile ? 1.18 : 1)
    const orbit = Math.sin(detail * Math.PI) * 0.45 // subtle orbit during detailed view
    const mx = ctl.mouse.x * 0.35
    const my = ctl.mouse.y * 0.2
    const tgt = new THREE.Vector3(Math.sin(orbit) * dist + mx, 0.35 + my + e * 0.2, Math.cos(orbit) * dist)
    camera.position.lerp(tgt, 1 - Math.pow(0.02, dt))
    // Keep the camera target stable while products cross; shifting it here
    // creates a visible snap when the incoming product becomes current.
    look.lerp(new THREE.Vector3(mx * 0.3, 0, 0), 1 - Math.pow(0.05, dt))
    camera.lookAt(look)

    if (key.current) {
      tmp.set(cur.light).lerp(new THREE.Color(nxt.light), tx)
      key.current.color.copy(tmp)
    }
  })

  return (
    <>
      <directionalLight ref={key} position={[3, 5, 4]} intensity={2.2} castShadow={false} />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} color="#c9d8ff" />
      <ambientLight intensity={0.25} />
      <IdxSwitch ctl={ctl} defs={defs} mobile={mobile} />
    </>
  )
}

// Mount the incoming product before the cross-slide begins. Large multipart
// models (notably the CCTV camera) can then prepare outside the visible motion.
function IdxSwitch({ ctl, defs, mobile }: { ctl: Controller; defs: ModelDef[]; mobile: boolean }) {
  const [, force] = useReducer((x: number) => x + 1, 0)
  const last = useRef(`${ctl.idx}-${ctl.next}`)
  const inTx = useRef(false)
  useFrame(() => {
    const k = `${ctl.idx}-${ctl.next}`
    const tx = ctl.time > T.A + T.B + T.C
    if (k !== last.current || tx !== inTx.current) {
      last.current = k
      inTx.current = tx
      force()
    }
  })
  const nextIdx = ctl.next ?? (ctl.idx + 1) % defs.length
  return (
    <>
      <Product key={`c${ctl.idx}`} def={defs[ctl.idx]} slot="current" ctl={ctl} mobile={mobile} />
      {inTx.current && <Product key={`n${nextIdx}`} def={defs[nextIdx]} slot="next" ctl={ctl} mobile={mobile} />}
    </>
  )
}

export default function Scene({ ctl, active }: { ctl: Controller; active: boolean }) {
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768
  return (
    <Canvas
      frameloop={active ? 'always' : 'never'}
      dpr={mobile ? [1, 1.25] : [1, 2]}
      gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0.4, 5.5], fov: 34 }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
    >
      <Models ctl={ctl} mobile={mobile} />
      <ContactShadows position={[0, -1.75, 0]} opacity={0.38} scale={9} blur={2.6} far={3.5} resolution={mobile ? 256 : 512} frames={mobile ? 1 : Infinity} color="#0f2a55" />
      {/* Procedural studio environment: soft boxes for PBR reflections, no HDR download */}
      <Environment resolution={mobile ? 64 : 256} frames={1}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 2]} scale={[8, 2, 1]} rotation-x={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.6} position={[-5, 1, 1]} scale={[3, 6, 1]} rotation-y={Math.PI / 2} />
        <Lightformer form="rect" intensity={1.2} color="#bcd2ff" position={[5, 1, -1]} scale={[3, 6, 1]} rotation-y={-Math.PI / 2} />
        <Lightformer form="ring" intensity={0.8} position={[0, 1, -6]} scale={4} />
      </Environment>
    </Canvas>
  )
}

function Models({ ctl, mobile }: { ctl: Controller; mobile: boolean }) {
  const defs = useShowcaseModels()
  return <Rig ctl={ctl} defs={defs} mobile={mobile} />
}
