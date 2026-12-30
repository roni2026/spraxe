'use client';

import { useMemo, type ReactNode } from 'react'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'

export type V3 = [number, number, number]
export type PartDef = {
  key: string
  node: ReactNode
  p?: V3 // assembled position
  r?: V3 // assembled rotation
  d: V3 // exploded offset
  dr?: V3 // extra rotation when exploded
  delay?: number // 0..0.4 stagger
  label?: string
  spin?: number // continuous spin (gears) while exploded
}
export type ModelDef = {
  parts: PartDef[]
  groupRot: V3
  scale: number
  camDist: [number, number] // assembled, exploded
  light: string
}

export function useMaterials() {
  return useMemo(() => {
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o)
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o)
    return {
      white: phys({ color: '#f3f3f1', roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }),
      silicone: phys({ color: '#e4e5e3', roughness: 0.55, sheen: 0.4, transparent: true, opacity: 0.92 }),
      darkMetal: std({ color: '#2a2e35', metalness: 0.85, roughness: 0.32 }),
      steel: std({ color: '#cfd2d8', metalness: 1, roughness: 0.18 }),
      gold: std({ color: '#d7aa4f', metalness: 1, roughness: 0.22 }),
      brass: std({ color: '#c49a4c', metalness: 1, roughness: 0.3 }),
      copper: std({ color: '#b8693a', metalness: 1, roughness: 0.3 }),
      pcb: std({ color: '#1d5a3c', roughness: 0.55, metalness: 0.1 }),
      chip: std({ color: '#141619', roughness: 0.35, metalness: 0.4 }),
      glass: phys({ color: '#eaf2ff', roughness: 0.02, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.22, depthWrite: false }),
      mesh: std({ color: '#3b3f46', roughness: 0.7, metalness: 0.5 }),
      rubber: std({ color: '#33363b', roughness: 0.9 }),
      leather: std({ color: '#2a1d17', roughness: 0.72 }),
      dial: phys({ color: '#0e1c33', roughness: 0.35, clearcoat: 0.6, metalness: 0.2 }),
      display: phys({ color: '#05070c', roughness: 0.08, metalness: 0.3, clearcoat: 1, emissive: '#0d2a5c', emissiveIntensity: 0.35 }),
      alu: std({ color: '#9ea3ac', metalness: 0.92, roughness: 0.28 }),
      backGlass: phys({ color: '#1a2433', roughness: 0.12, metalness: 0.2, clearcoat: 1 }),
      battery: std({ color: '#2b2e33', roughness: 0.45, metalness: 0.3 }),
      lens: phys({ color: '#0a0b0d', roughness: 0.05, metalness: 0.6, clearcoat: 1 }),
      ir: std({ color: '#3a1d24', roughness: 0.3, metalness: 0.2 }),
    }
  }, [])
}
type M = ReturnType<typeof useMaterials>

function gearGeometry(r: number, teeth: number, depth: number) {
  const s = new THREE.Shape()
  const n = teeth * 4
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2
    const rr = i % 4 < 2 ? r : r * 0.84
    i === 0 ? s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  const hole = new THREE.Path()
  hole.absarc(0, 0, r * 0.18, 0, Math.PI * 2, true)
  s.holes.push(hole)
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 })
  g.translate(0, 0, -depth / 2)
  return g
}

const H = Math.PI / 2

export function earbud(m: M, s: number): ModelDef {
  return {
    groupRot: [0.1, -0.55, 0.05],
    scale: 1.25,
    camDist: [5.2, 7.2],
    light: '#eef4ff',
    parts: [
      { key: 'tip', label: 'Silicone ear tip', p: [-0.5, 0, 0], d: [-1.75, 0.1, 0], node: <mesh material={m.silicone} rotation={[0, 0, H]}><sphereGeometry args={[0.26, s, s, 0, Math.PI * 2, 0, H]} /></mesh> },
      { key: 'front', label: 'Outer shell', d: [-1.25, 0.32, 0.1], delay: 0.05, node: <mesh material={m.white} rotation={[0, 0, H]} scale={[1, 1, 0.92]}><sphereGeometry args={[0.5, s, s, 0, Math.PI * 2, 0, H]} /></mesh> },
      { key: 'grille', p: [-0.4, 0, 0], d: [-0.82, -0.05, 0], delay: 0.1, node: <mesh material={m.mesh} rotation={[0, 0, H]}><cylinderGeometry args={[0.26, 0.26, 0.02, s]} /></mesh> },
      {
        key: 'driver', label: 'Speaker driver', p: [-0.22, 0, 0], d: [-0.42, 0.06, 0], delay: 0.14,
        node: (
          <group rotation={[0, 0, H]}>
            <mesh material={m.darkMetal}><cylinderGeometry args={[0.3, 0.27, 0.09, s]} /></mesh>
            <mesh material={m.copper} position={[0, -0.06, 0]} rotation={[H, 0, 0]}><torusGeometry args={[0.13, 0.03, 10, s]} /></mesh>
            <mesh material={m.steel} position={[0, 0.05, 0]}><coneGeometry args={[0.24, 0.05, s]} /></mesh>
          </group>
        ),
      },
      { key: 'battery', label: 'Battery cell', p: [0.08, 0, 0], d: [0.05, 0.95, 0.1], delay: 0.2, node: <mesh material={m.steel} rotation={[0, 0, H]}><cylinderGeometry args={[0.2, 0.2, 0.15, s]} /></mesh> },
      {
        key: 'pcb', label: 'PCB', p: [0.3, 0, 0], d: [0.75, 0.55, -0.1], dr: [0, 0.5, 0], delay: 0.24,
        node: (
          <group>
            <mesh material={m.pcb}><boxGeometry args={[0.04, 0.42, 0.32]} /></mesh>
            <mesh material={m.chip} position={[0.03, 0.06, 0.04]}><boxGeometry args={[0.03, 0.14, 0.12]} /></mesh>
            <mesh material={m.gold} position={[0.03, -0.12, -0.08]}><boxGeometry args={[0.025, 0.06, 0.06]} /></mesh>
          </group>
        ),
      },
      { key: 'back', d: [1.25, 0.15, 0], delay: 0.08, node: <mesh material={m.white} rotation={[0, 0, -H]} scale={[1, 1, 0.92]}><sphereGeometry args={[0.5, s, s, 0, Math.PI * 2, 0, H]} /></mesh> },
      { key: 'stem', p: [0.22, -0.78, 0], r: [0, 0, 0.18], d: [0.95, -0.45, 0], delay: 0.12, node: <mesh material={m.white}><capsuleGeometry args={[0.12, 0.95, 6, s]} /></mesh> },
      { key: 'mic', label: 'Microphone', p: [0.31, -1.28, 0], r: [0, 0, 0.18], d: [1.25, -0.95, 0.2], delay: 0.28, node: <mesh material={m.chip}><cylinderGeometry args={[0.06, 0.06, 0.12, 16]} /></mesh> },
      {
        key: 'contacts', label: 'Charging contacts', p: [0.34, -1.4, 0], r: [0, 0, 0.18], d: [1.35, -1.35, 0], delay: 0.32,
        node: (
          <group>
            <mesh material={m.gold} position={[0, 0, 0.05]}><cylinderGeometry args={[0.035, 0.035, 0.02, 16]} /></mesh>
            <mesh material={m.gold} position={[0, 0, -0.05]}><cylinderGeometry args={[0.035, 0.035, 0.02, 16]} /></mesh>
          </group>
        ),
      },
    ],
  }
}

export function watch(m: M, s: number): ModelDef {
  const g1 = gearGeometry(0.34, 18, 0.04)
  const g2 = gearGeometry(0.22, 12, 0.04)
  const g3 = gearGeometry(0.16, 10, 0.04)
  const idx = Array.from({ length: 12 }, (_, i) => i)
  return {
    groupRot: [0.25, -0.85, 0],
    scale: 1.05,
    camDist: [5.6, 7.4],
    light: '#fff1dc',
    parts: [
      { key: 'glass', label: 'Sapphire glass', p: [0, 0, 0.24], d: [0, 0, 1.7], delay: 0.0, node: <mesh material={m.glass} rotation={[H, 0, 0]}><cylinderGeometry args={[0.82, 0.82, 0.05, s]} /></mesh> },
      {
        key: 'hands', label: 'Hands', p: [0, 0, 0.2], d: [0, 0, 1.2], delay: 0.06,
        node: (
          <group>
            <mesh material={m.steel} position={[0, 0.22, 0]}><boxGeometry args={[0.05, 0.44, 0.012]} /></mesh>
            <mesh material={m.steel} position={[0.21, 0.12, 0.01]} rotation={[0, 0, -1.05]}><boxGeometry args={[0.04, 0.6, 0.012]} /></mesh>
            <mesh material={m.gold} position={[0, 0, 0.02]} rotation={[H, 0, 0]}><cylinderGeometry args={[0.04, 0.04, 0.03, 16]} /></mesh>
          </group>
        ),
      },
      {
        key: 'dial', label: 'Dial', p: [0, 0, 0.17], d: [0, 0, 0.72], delay: 0.1,
        node: (
          <group>
            <mesh material={m.dial} rotation={[H, 0, 0]}><cylinderGeometry args={[0.78, 0.78, 0.02, s]} /></mesh>
            {idx.map((i) => (
              <mesh key={i} material={m.steel} position={[Math.sin((i / 12) * Math.PI * 2) * 0.66, Math.cos((i / 12) * Math.PI * 2) * 0.66, 0.015]} rotation={[0, 0, -(i / 12) * Math.PI * 2]}>
                <boxGeometry args={[0.03, i % 3 === 0 ? 0.14 : 0.08, 0.01]} />
              </mesh>
            ))}
          </group>
        ),
      },
      {
        key: 'case', label: 'Case', d: [0, 0, 0],
        node: (
          <group>
            <mesh material={m.steel} rotation={[H, 0, 0]}><cylinderGeometry args={[0.9, 0.88, 0.34, s, 1, true]} /></mesh>
            <mesh material={m.steel} position={[0, 0, 0.17]}><torusGeometry args={[0.86, 0.05, 12, s]} /></mesh>
            {[1, -1].map((y) => [0.42, -0.42].map((x) => (
              <mesh key={`${x}${y}`} material={m.steel} position={[x, y * 0.92, 0]}><boxGeometry args={[0.16, 0.3, 0.2]} /></mesh>
            )))}
          </group>
        ),
      },
      { key: 'crown', label: 'Crown', p: [0.98, 0, 0], d: [0.85, 0, 0.1], delay: 0.14, node: <mesh material={m.steel} rotation={[0, 0, H]}><cylinderGeometry args={[0.09, 0.09, 0.16, 24]} /></mesh> },
      { key: 'movement', label: 'Movement', p: [0, 0, -0.04], d: [0, 0, -0.6], delay: 0.12, node: <mesh material={m.brass} rotation={[H, 0, 0]}><cylinderGeometry args={[0.74, 0.74, 0.06, s]} /></mesh> },
      { key: 'g1', label: 'Gear train', p: [-0.18, 0.12, -0.1], d: [-0.15, 0.1, -1.0], delay: 0.18, spin: 0.6, node: <mesh material={m.gold} geometry={g1} /> },
      { key: 'g2', p: [0.32, -0.12, -0.1], d: [0.25, -0.1, -1.2], delay: 0.22, spin: -0.93, node: <mesh material={m.brass} geometry={g2} /> },
      { key: 'g3', p: [0.12, 0.42, -0.1], d: [0.1, 0.3, -1.38], delay: 0.26, spin: 1.3, node: <mesh material={m.gold} geometry={g3} /> },
      { key: 'back', p: [0, 0, -0.18], d: [0, 0, -1.85], delay: 0.3, node: <mesh material={m.steel} rotation={[H, 0, 0]}><cylinderGeometry args={[0.84, 0.8, 0.05, s]} /></mesh> },
      { key: 'strapT', label: 'Strap', p: [0, 1.6, -0.02], d: [0, 0.75, -0.1], delay: 0.04, node: <mesh material={m.leather}><boxGeometry args={[0.7, 1.15, 0.09]} /></mesh> },
      { key: 'strapB', p: [0, -1.6, -0.02], d: [0, -0.75, -0.1], delay: 0.04, node: <mesh material={m.leather}><boxGeometry args={[0.7, 1.15, 0.09]} /></mesh> },
    ],
  }
}

export function phone(m: M, s: number): ModelDef {
  const W = 1.1, Hh = 2.2
  return {
    groupRot: [0.15, -0.95, 0.08],
    scale: 1.05,
    camDist: [5.4, 7.2],
    light: '#f2f5ff',
    parts: [
      { key: 'glass', label: 'Cover glass', p: [0, 0, 0.085], d: [0, 0.05, 1.5], node: <mesh material={m.glass}><boxGeometry args={[W, Hh, 0.02]} /></mesh> },
      { key: 'display', label: 'Display', p: [0, 0, 0.06], d: [0, 0.03, 1.0], delay: 0.06, node: <mesh material={m.display}><boxGeometry args={[W - 0.04, Hh - 0.04, 0.025]} /></mesh> },
      {
        key: 'frame', label: 'Frame', d: [0, 0, 0],
        node: (
          <group>
            <mesh material={m.alu} position={[W / 2, 0, 0]}><boxGeometry args={[0.04, Hh, 0.14]} /></mesh>
            <mesh material={m.alu} position={[-W / 2, 0, 0]}><boxGeometry args={[0.04, Hh, 0.14]} /></mesh>
            <mesh material={m.alu} position={[0, Hh / 2, 0]}><boxGeometry args={[W + 0.04, 0.04, 0.14]} /></mesh>
            <mesh material={m.alu} position={[0, -Hh / 2, 0]}><boxGeometry args={[W + 0.04, 0.04, 0.14]} /></mesh>
            <mesh material={m.alu} position={[0, 0, 0.02]}><boxGeometry args={[W - 0.04, Hh - 0.04, 0.012]} /></mesh>
          </group>
        ),
      },
      {
        key: 'buttons', label: 'Buttons', p: [W / 2 + 0.03, 0.45, 0], d: [0.45, 0, 0], delay: 0.1,
        node: (
          <group>
            <mesh material={m.alu}><boxGeometry args={[0.025, 0.28, 0.05]} /></mesh>
            <mesh material={m.alu} position={[0, -0.4, 0]}><boxGeometry args={[0.025, 0.16, 0.05]} /></mesh>
          </group>
        ),
      },
      {
        key: 'pcb', label: 'Logic board', p: [0.1, 0.62, -0.02], d: [0.1, 0.3, -0.62], delay: 0.14,
        node: (
          <group>
            <mesh material={m.pcb}><boxGeometry args={[0.82, 0.78, 0.02]} /></mesh>
            <mesh material={m.chip} position={[-0.12, 0.08, -0.02]}><boxGeometry args={[0.26, 0.26, 0.03]} /></mesh>
            <mesh material={m.steel} position={[0.2, -0.16, -0.02]}><boxGeometry args={[0.24, 0.2, 0.025]} /></mesh>
            <mesh material={m.chip} position={[0.22, 0.2, -0.02]}><boxGeometry args={[0.12, 0.16, 0.03]} /></mesh>
          </group>
        ),
      },
      { key: 'battery', label: 'Battery', p: [0, -0.32, -0.025], d: [-0.1, -0.15, -0.8], delay: 0.18, node: <mesh material={m.battery}><boxGeometry args={[0.92, 1.15, 0.05]} /></mesh> },
      {
        key: 'speaker', label: 'Speakers', p: [0, -1.0, -0.02], d: [0, -0.55, -0.55], delay: 0.22,
        node: (
          <group>
            <mesh material={m.chip} position={[-0.25, 0, 0]}><boxGeometry args={[0.36, 0.14, 0.05]} /></mesh>
            <mesh material={m.gold} position={[0.3, 0, 0]}><boxGeometry args={[0.16, 0.08, 0.04]} /></mesh>
          </group>
        ),
      },
      {
        key: 'camera', label: 'Camera module', p: [-0.26, 0.78, -0.08], d: [-0.2, 0.35, -1.2], delay: 0.26,
        node: (
          <group>
            <mesh material={m.darkMetal}><boxGeometry args={[0.42, 0.42, 0.04]} /></mesh>
            {[0.1, -0.1].map((y) => (
              <mesh key={y} material={m.lens} position={[0, y, -0.03]} rotation={[H, 0, 0]}><cylinderGeometry args={[0.07, 0.08, 0.05, s]} /></mesh>
            ))}
          </group>
        ),
      },
      { key: 'back', p: [0, 0, -0.075], d: [0, 0, -1.65], delay: 0.3, node: <mesh material={m.backGlass}><boxGeometry args={[W, Hh, 0.02]} /></mesh> },
    ],
  }
}

export function cctv(m: M, s: number): ModelDef {
  return {
    groupRot: [0.12, 0.62, 0],
    scale: 1.05,
    camDist: [5.4, 7.2],
    light: '#eaf3ff',
    parts: [
      { key: 'cover', label: 'Front glass', p: [-0.82, 0.05, 0], d: [-1.55, 0, 0], node: <mesh material={m.glass} rotation={[0, 0, H]}><cylinderGeometry args={[0.36, 0.36, 0.03, s]} /></mesh> },
      {
        key: 'ir', label: 'IR ring', p: [-0.76, 0.05, 0], d: [-1.15, 0, 0], delay: 0.05,
        node: (
          <group rotation={[0, H, 0]}>
            <mesh material={m.chip}><torusGeometry args={[0.31, 0.04, 10, s]} /></mesh>
            {Array.from({ length: 8 }).map((_, i) => (
              <mesh key={i} material={m.ir} position={[Math.cos((i / 8) * Math.PI * 2) * 0.31, Math.sin((i / 8) * Math.PI * 2) * 0.31, 0.03]}><sphereGeometry args={[0.035, 12, 12]} /></mesh>
            ))}
          </group>
        ),
      },
      {
        key: 'lens', label: 'Lens assembly', p: [-0.6, 0.05, 0], d: [-0.78, 0, 0], delay: 0.1,
        node: (
          <group rotation={[0, 0, H]}>
            <mesh material={m.darkMetal}><cylinderGeometry args={[0.2, 0.22, 0.32, s]} /></mesh>
            <mesh material={m.lens} position={[0, 0.17, 0]}><sphereGeometry args={[0.16, s, s, 0, Math.PI * 2, 0, 1.1]} /></mesh>
          </group>
        ),
      },
      { key: 'sensor', label: 'Image sensor PCB', p: [-0.35, 0.05, 0], d: [-0.38, 0.55, 0], dr: [0, 0.4, 0], delay: 0.16, node: <group><mesh material={m.pcb} rotation={[0, 0, H]}><cylinderGeometry args={[0.3, 0.3, 0.025, s]} /></mesh><mesh material={m.chip} position={[-0.02, 0, 0]}><boxGeometry args={[0.03, 0.14, 0.14]} /></mesh></group> },
      { key: 'housing', label: 'Housing', d: [0, 0, 0], node: <mesh material={m.white} position={[0, 0.05, 0]} rotation={[0, 0, H]}><cylinderGeometry args={[0.42, 0.42, 1.6, s, 1, true]} /></mesh> },
      { key: 'shield', label: 'Sun shield', p: [-0.08, 0.12, 0], d: [-0.1, 0.78, 0], delay: 0.08, node: <mesh material={m.white} rotation={[0, 0, H]}><cylinderGeometry args={[0.5, 0.5, 1.85, s, 1, true, 0, Math.PI]} /></mesh> },
      { key: 'cap', p: [0.8, 0.05, 0], d: [0.9, 0, 0], delay: 0.12, node: <mesh material={m.white} rotation={[0, 0, -H]}><sphereGeometry args={[0.42, s, s, 0, Math.PI * 2, 0, 0.6]} /></mesh> },
      {
        key: 'mount', label: 'Mount bracket', p: [0.35, -0.4, 0], d: [0.35, -0.75, 0], delay: 0.2,
        node: (
          <group>
            <mesh material={m.white}><cylinderGeometry args={[0.07, 0.07, 0.5, 20]} /></mesh>
            <mesh material={m.white} position={[0, -0.28, 0]}><cylinderGeometry args={[0.3, 0.32, 0.08, s]} /></mesh>
            {[0, 1, 2].map((i) => (
              <mesh key={i} material={m.steel} position={[Math.cos(i * 2.1) * 0.22, -0.23, Math.sin(i * 2.1) * 0.22]}><cylinderGeometry args={[0.025, 0.025, 0.03, 10]} /></mesh>
            ))}
          </group>
        ),
      },
    ],
  }
}

export const MODELS = [earbud, watch, phone, cctv]

type ProductKind = 'speaker' | 'earbuds' | 'watch' | 'camera'
type PartsModelOptions = {
  kind: ProductKind
  prefix: string
  rotation: V3
  targetSize: number
  light: string
}

const modelAssets: Record<string, string> = {
  "/models/apple_watch_parts/00_apple_watch_assembled.glb": "/3d/apple_watch_parts/00_apple_watch_assembled.glb",
  "/models/apple_watch_parts/01_case_gold_aluminum.glb": "/3d/apple_watch_parts/01_case_gold_aluminum.glb",
  "/models/apple_watch_parts/02_front_glass.glb": "/3d/apple_watch_parts/02_front_glass.glb",
  "/models/apple_watch_parts/03_display_watch_face.glb": "/3d/apple_watch_parts/03_display_watch_face.glb",
  "/models/apple_watch_parts/04_back_ceramic_crystal.glb": "/3d/apple_watch_parts/04_back_ceramic_crystal.glb",
  "/models/apple_watch_parts/05_digital_crown.glb": "/3d/apple_watch_parts/05_digital_crown.glb",
  "/models/apple_watch_parts/06_side_button.glb": "/3d/apple_watch_parts/06_side_button.glb",
  "/models/apple_watch_parts/07_microphone_port.glb": "/3d/apple_watch_parts/07_microphone_port.glb",
  "/models/apple_watch_parts/08_band_connector_top.glb": "/3d/apple_watch_parts/08_band_connector_top.glb",
  "/models/apple_watch_parts/09_band_connector_bottom.glb": "/3d/apple_watch_parts/09_band_connector_bottom.glb",
  "/models/apple_watch_parts/10_band_long_with_holes.glb": "/3d/apple_watch_parts/10_band_long_with_holes.glb",
  "/models/apple_watch_parts/11_band_short_pin_side.glb": "/3d/apple_watch_parts/11_band_short_pin_side.glb",
  "/models/apple_watch_parts/12_band_pin_and_retainer.glb": "/3d/apple_watch_parts/12_band_pin_and_retainer.glb",
  "/models/cctv_camera_parts/01_upper_housing_shell.glb": "/3d/cctv_camera_parts/01_upper_housing_shell.glb",
  "/models/cctv_camera_parts/02_upper_window_panel.glb": "/3d/cctv_camera_parts/02_upper_window_panel.glb",
  "/models/cctv_camera_parts/03_lower_housing_shell.glb": "/3d/cctv_camera_parts/03_lower_housing_shell.glb",
  "/models/cctv_camera_parts/04_seam_gasket.glb": "/3d/cctv_camera_parts/04_seam_gasket.glb",
  "/models/cctv_camera_parts/05_upper_lens_chrome_ring.glb": "/3d/cctv_camera_parts/05_upper_lens_chrome_ring.glb",
  "/models/cctv_camera_parts/06_upper_lens_barrel.glb": "/3d/cctv_camera_parts/06_upper_lens_barrel.glb",
  "/models/cctv_camera_parts/07_upper_lens_glass_element.glb": "/3d/cctv_camera_parts/07_upper_lens_glass_element.glb",
  "/models/cctv_camera_parts/08_upper_lens_coating_ring.glb": "/3d/cctv_camera_parts/08_upper_lens_coating_ring.glb",
  "/models/cctv_camera_parts/09_upper_lens_iris_cap.glb": "/3d/cctv_camera_parts/09_upper_lens_iris_cap.glb",
  "/models/cctv_camera_parts/10_lower_pod_housing.glb": "/3d/cctv_camera_parts/10_lower_pod_housing.glb",
  "/models/cctv_camera_parts/11_lower_led_plate.glb": "/3d/cctv_camera_parts/11_lower_led_plate.glb",
  "/models/cctv_camera_parts/12_led_ir_1.glb": "/3d/cctv_camera_parts/12_led_ir_1.glb",
  "/models/cctv_camera_parts/13_led_white_2.glb": "/3d/cctv_camera_parts/13_led_white_2.glb",
  "/models/cctv_camera_parts/14_led_ir_3.glb": "/3d/cctv_camera_parts/14_led_ir_3.glb",
  "/models/cctv_camera_parts/15_led_white_4.glb": "/3d/cctv_camera_parts/15_led_white_4.glb",
  "/models/cctv_camera_parts/16_led_ir_5.glb": "/3d/cctv_camera_parts/16_led_ir_5.glb",
  "/models/cctv_camera_parts/17_led_white_6.glb": "/3d/cctv_camera_parts/17_led_white_6.glb",
  "/models/cctv_camera_parts/18_led_ir_7.glb": "/3d/cctv_camera_parts/18_led_ir_7.glb",
  "/models/cctv_camera_parts/19_led_white_8.glb": "/3d/cctv_camera_parts/19_led_white_8.glb",
  "/models/cctv_camera_parts/20_led_trim_rings.glb": "/3d/cctv_camera_parts/20_led_trim_rings.glb",
  "/models/cctv_camera_parts/21_light_sensor.glb": "/3d/cctv_camera_parts/21_light_sensor.glb",
  "/models/cctv_camera_parts/22_lower_lens_chrome_ring.glb": "/3d/cctv_camera_parts/22_lower_lens_chrome_ring.glb",
  "/models/cctv_camera_parts/23_lower_lens_barrel.glb": "/3d/cctv_camera_parts/23_lower_lens_barrel.glb",
  "/models/cctv_camera_parts/24_lower_lens_glass_element.glb": "/3d/cctv_camera_parts/24_lower_lens_glass_element.glb",
  "/models/cctv_camera_parts/25_lower_lens_coating_ring.glb": "/3d/cctv_camera_parts/25_lower_lens_coating_ring.glb",
  "/models/cctv_camera_parts/26_lower_lens_iris_cap.glb": "/3d/cctv_camera_parts/26_lower_lens_iris_cap.glb",
  "/models/cctv_camera_parts/27_status_slot.glb": "/3d/cctv_camera_parts/27_status_slot.glb",
  "/models/cctv_camera_parts/28_microphone_port.glb": "/3d/cctv_camera_parts/28_microphone_port.glb",
  "/models/cctv_camera_parts/29_bracket_neck.glb": "/3d/cctv_camera_parts/29_bracket_neck.glb",
  "/models/cctv_camera_parts/30_wall_plate.glb": "/3d/cctv_camera_parts/30_wall_plate.glb",
  "/models/cctv_camera_parts/31_clip_tab.glb": "/3d/cctv_camera_parts/31_clip_tab.glb",
  "/models/cctv_camera_parts/32_wall_screw_1.glb": "/3d/cctv_camera_parts/32_wall_screw_1.glb",
  "/models/cctv_camera_parts/33_wall_screw_2.glb": "/3d/cctv_camera_parts/33_wall_screw_2.glb",
  "/models/cctv_camera_parts/34_wall_screw_3.glb": "/3d/cctv_camera_parts/34_wall_screw_3.glb",
  "/models/cctv_camera_parts/35_wall_screw_4.glb": "/3d/cctv_camera_parts/35_wall_screw_4.glb",
  "/models/cctv_camera_parts/36_antenna_left_base.glb": "/3d/cctv_camera_parts/36_antenna_left_base.glb",
  "/models/cctv_camera_parts/37_antenna_left_hinge.glb": "/3d/cctv_camera_parts/37_antenna_left_hinge.glb",
  "/models/cctv_camera_parts/38_antenna_left_rod.glb": "/3d/cctv_camera_parts/38_antenna_left_rod.glb",
  "/models/cctv_camera_parts/39_antenna_right_base.glb": "/3d/cctv_camera_parts/39_antenna_right_base.glb",
  "/models/cctv_camera_parts/40_antenna_right_hinge.glb": "/3d/cctv_camera_parts/40_antenna_right_hinge.glb",
  "/models/cctv_camera_parts/41_antenna_right_rod.glb": "/3d/cctv_camera_parts/41_antenna_right_rod.glb",
  "/models/cctv_camera_parts/42_main_pcb.glb": "/3d/cctv_camera_parts/42_main_pcb.glb",
  "/models/cctv_camera_parts/43_wifi_shield_can.glb": "/3d/cctv_camera_parts/43_wifi_shield_can.glb",
  "/models/cctv_camera_parts/44_sd_card_slot.glb": "/3d/cctv_camera_parts/44_sd_card_slot.glb",
  "/models/cctv_camera_parts/45_speaker.glb": "/3d/cctv_camera_parts/45_speaker.glb",
  "/models/cctv_camera_parts/46_upper_camera_pcb.glb": "/3d/cctv_camera_parts/46_upper_camera_pcb.glb",
  "/models/cctv_camera_parts/47_upper_lens_holder.glb": "/3d/cctv_camera_parts/47_upper_lens_holder.glb",
  "/models/cctv_camera_parts/48_lower_camera_pcb.glb": "/3d/cctv_camera_parts/48_lower_camera_pcb.glb",
  "/models/cctv_camera_parts/49_lower_lens_holder.glb": "/3d/cctv_camera_parts/49_lower_lens_holder.glb",
  "/models/cctv_camera_parts/50_led_ring_pcb.glb": "/3d/cctv_camera_parts/50_led_ring_pcb.glb",
  "/models/cctv_camera_parts/51_pan_motor.glb": "/3d/cctv_camera_parts/51_pan_motor.glb",
  "/models/cctv_camera_parts/52_pan_gear_plate.glb": "/3d/cctv_camera_parts/52_pan_gear_plate.glb",
  "/models/jbl_boombox_parts/00_jbl_boombox_assembled.glb": "/3d/jbl_boombox_parts/00_jbl_boombox_assembled.glb",
  "/models/jbl_boombox_parts/01_body_fabric_grille.glb": "/3d/jbl_boombox_parts/01_body_fabric_grille.glb",
  "/models/jbl_boombox_parts/02_top_housing.glb": "/3d/jbl_boombox_parts/02_top_housing.glb",
  "/models/jbl_boombox_parts/03_handle.glb": "/3d/jbl_boombox_parts/03_handle.glb",
  "/models/jbl_boombox_parts/04_end_cap_left.glb": "/3d/jbl_boombox_parts/04_end_cap_left.glb",
  "/models/jbl_boombox_parts/04_end_cap_right.glb": "/3d/jbl_boombox_parts/04_end_cap_right.glb",
  "/models/jbl_boombox_parts/05_passive_radiator_left.glb": "/3d/jbl_boombox_parts/05_passive_radiator_left.glb",
  "/models/jbl_boombox_parts/05_passive_radiator_right.glb": "/3d/jbl_boombox_parts/05_passive_radiator_right.glb",
  "/models/jbl_boombox_parts/06_bottom_foot.glb": "/3d/jbl_boombox_parts/06_bottom_foot.glb",
  "/models/jbl_boombox_parts/07_jbl_logo.glb": "/3d/jbl_boombox_parts/07_jbl_logo.glb",
  "/models/jbl_boombox_parts/08_top_control_buttons.glb": "/3d/jbl_boombox_parts/08_top_control_buttons.glb",
  "/models/jbl_boombox_parts/09_front_control_icons.glb": "/3d/jbl_boombox_parts/09_front_control_icons.glb",
  "/models/jbl_boombox_parts/10_led_indicator.glb": "/3d/jbl_boombox_parts/10_led_indicator.glb",
  "/models/qcy_earbuds_parts/00_qcy_earbuds_assembled.glb": "/3d/qcy_earbuds_parts/00_qcy_earbuds_assembled.glb",
  "/models/qcy_earbuds_parts/01_case_lid.glb": "/3d/qcy_earbuds_parts/01_case_lid.glb",
  "/models/qcy_earbuds_parts/02_case_base.glb": "/3d/qcy_earbuds_parts/02_case_base.glb",
  "/models/qcy_earbuds_parts/03_case_led_indicator.glb": "/3d/qcy_earbuds_parts/03_case_led_indicator.glb",
  "/models/qcy_earbuds_parts/04_earbud_left_shell.glb": "/3d/qcy_earbuds_parts/04_earbud_left_shell.glb",
  "/models/qcy_earbuds_parts/05_earbud_left_faceplate.glb": "/3d/qcy_earbuds_parts/05_earbud_left_faceplate.glb",
  "/models/qcy_earbuds_parts/06_earbud_left_qcy_logo.glb": "/3d/qcy_earbuds_parts/06_earbud_left_qcy_logo.glb",
  "/models/qcy_earbuds_parts/07_earbud_left_nozzle_ring.glb": "/3d/qcy_earbuds_parts/07_earbud_left_nozzle_ring.glb",
  "/models/qcy_earbuds_parts/08_earbud_left_ear_tip.glb": "/3d/qcy_earbuds_parts/08_earbud_left_ear_tip.glb",
  "/models/qcy_earbuds_parts/09_earbud_left_mic_and_contacts.glb": "/3d/qcy_earbuds_parts/09_earbud_left_mic_and_contacts.glb",
  "/models/qcy_earbuds_parts/10_earbud_right_shell.glb": "/3d/qcy_earbuds_parts/10_earbud_right_shell.glb",
  "/models/qcy_earbuds_parts/11_earbud_right_faceplate.glb": "/3d/qcy_earbuds_parts/11_earbud_right_faceplate.glb",
  "/models/qcy_earbuds_parts/12_earbud_right_qcy_logo.glb": "/3d/qcy_earbuds_parts/12_earbud_right_qcy_logo.glb",
  "/models/qcy_earbuds_parts/13_earbud_right_nozzle_ring.glb": "/3d/qcy_earbuds_parts/13_earbud_right_nozzle_ring.glb",
  "/models/qcy_earbuds_parts/14_earbud_right_ear_tip.glb": "/3d/qcy_earbuds_parts/14_earbud_right_ear_tip.glb",
  "/models/qcy_earbuds_parts/15_earbud_right_mic_and_contacts.glb": "/3d/qcy_earbuds_parts/15_earbud_right_mic_and_contacts.glb",
}

function getPartEntries(prefix: string) {
  return Object.entries(modelAssets)
    .filter(([path]) => path.includes(`/models/${prefix}/`) && !path.includes('/00_'))
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
}

function partLabel(path: string) {
  const filename = path.split('/').pop()?.replace(/\.glb$/, '').replace(/^\d+_/, '') ?? 'Component'
  return filename.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function explodedOffset(kind: ProductKind, path: string, index: number, size: number): V3 {
  const name = path.toLowerCase()
  const distance = size * 0.42
  const side = name.includes('left') ? -1 : name.includes('right') ? 1 : 0

  if (kind === 'speaker') {
    if (side) return [side * distance, 0, name.includes('radiator') ? distance * 0.15 : 0]
    if (name.includes('handle') || name.includes('top_')) return [0, distance, distance * 0.12]
    if (name.includes('foot')) return [0, -distance, 0]
    if (name.includes('logo') || name.includes('icon') || name.includes('led')) return [0, 0, distance]
  }

  if (kind === 'earbuds') {
    if (name.includes('case_lid')) return [0, distance * 0.65, distance * 0.45]
    if (name.includes('case_base')) return [0, -distance * 0.45, -distance * 0.25]
    if (name.includes('case_led')) return [0, -distance * 0.15, distance * 0.75]
    const depth =
      name.includes('faceplate') || name.includes('logo') ? 0.65 :
      name.includes('nozzle') || name.includes('tip') ? 0.95 :
      name.includes('contact') ? -0.45 : 0.12
    return [side * distance * 0.8, (index % 3 - 1) * distance * 0.16, depth * distance]
  }

  if (kind === 'watch') {
    if (name.includes('band_long') || name.includes('connector_top')) return [0, distance, -distance * 0.12]
    if (name.includes('band_short') || name.includes('connector_bottom') || name.includes('pin_')) return [0, -distance, -distance * 0.12]
    if (name.includes('glass')) return [0, 0, distance]
    if (name.includes('display')) return [0, 0, distance * 0.62]
    if (name.includes('back_')) return [0, 0, -distance]
    if (name.includes('crown') || name.includes('button') || name.includes('microphone')) return [distance, (index % 3 - 1) * distance * 0.2, 0]
  }

  if (kind === 'camera') {
    if (name.includes('antenna')) return [side * distance, distance * 0.45, -distance * 0.2]
    if (name.includes('wall_') || name.includes('bracket') || name.includes('clip_')) return [side * distance * 0.5, -distance * 0.75, -distance * 0.55]
    if (name.includes('screw')) return [side * distance * 0.65 || (index % 2 ? distance : -distance), -distance, -distance * 0.65]
    if (name.includes('pcb') || name.includes('shield') || name.includes('motor') || name.includes('speaker')) return [(index % 3 - 1) * distance * 0.32, 0, -distance]
    if (name.includes('lens') || name.includes('iris')) return [0, name.includes('upper') ? distance * 0.28 : -distance * 0.28, distance]
    if (name.includes('led') || name.includes('sensor')) return [(index % 3 - 1) * distance * 0.35, -distance * 0.25, distance * 0.72]
    if (name.includes('upper_')) return [0, distance * 0.6, 0]
    if (name.includes('lower_')) return [0, -distance * 0.6, 0]
  }

  const angle = index * 2.39996
  return [Math.cos(angle) * distance, Math.sin(angle) * distance, (index % 3 - 1) * distance * 0.35]
}

function usePartsModel(options: PartsModelOptions): ModelDef {
  const entries = useMemo(() => getPartEntries(options.prefix), [options.prefix])
  const loaded = useGLTF(entries.map(([, url]) => url)) as unknown as Array<{ scene: THREE.Group }>
  return useMemo(() => {
    const bounds = new THREE.Box3()
    loaded.forEach(({ scene }) => {
      scene.updateMatrixWorld(true)
      bounds.expandByObject(scene)
    })
    const center = bounds.getCenter(new THREE.Vector3())
    const modelSize = Math.max(...bounds.getSize(new THREE.Vector3()).toArray())
    const parts = loaded.map(({ scene }, index): PartDef => {
      const [path] = entries[index]
      return {
        key: path,
        label: partLabel(path),
        p: [-center.x, -center.y, -center.z],
        d: explodedOffset(options.kind, path, index, modelSize),
        dr: [index % 2 ? 0.08 : -0.08, index % 3 ? 0.12 : -0.12, 0],
        delay: Math.min(0.36, index * (0.36 / Math.max(1, loaded.length - 1))),
        node: <primitive object={scene.clone(true)} dispose={null} />,
      }
    })

    return {
      parts,
      groupRot: options.rotation,
      scale: options.targetSize / modelSize,
      camDist: [6.2, 8.2],
      light: options.light,
    }
  }, [entries, loaded, options.kind, options.light, options.rotation, options.targetSize])
}

const SPEAKER_OPTIONS: PartsModelOptions = { kind: 'speaker', prefix: 'jbl_boombox_parts', rotation: [0.08, -0.45, 0], targetSize: 3.7, light: '#edf3ff' }
const EARBUD_OPTIONS: PartsModelOptions = { kind: 'earbuds', prefix: 'qcy_earbuds_parts', rotation: [0.2, -0.6, 0.08], targetSize: 3.3, light: '#f3f6ff' }
const WATCH_OPTIONS: PartsModelOptions = { kind: 'watch', prefix: 'apple_watch_parts', rotation: [0.22, -0.48, 0.08], targetSize: 3.7, light: '#eef4ff' }
const CAMERA_OPTIONS: PartsModelOptions = { kind: 'camera', prefix: 'cctv_camera_parts', rotation: [0.12, 0.58, 0], targetSize: 3.8, light: '#eaf3ff' }

export function useShowcaseModels(): ModelDef[] {
  const speaker = usePartsModel(SPEAKER_OPTIONS)
  const earphones = usePartsModel(EARBUD_OPTIONS)
  const watch = usePartsModel(WATCH_OPTIONS)
  const camera = usePartsModel(CAMERA_OPTIONS)
  return useMemo(() => [speaker, earphones, watch, camera], [speaker, earphones, watch, camera])
}
