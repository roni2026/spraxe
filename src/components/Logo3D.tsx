import { useRef } from 'react'

// Existing Spraxe white logo with subtle extrusion, highlight and perspective follow.
export default function Logo3D({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLImageElement>(null)
  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    if (ref.current) ref.current.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 16}deg) translateZ(6px)`
  }
  const leave = () => ref.current && (ref.current.style.transform = '')
  return (
    <span className="inline-block [perspective:600px]" onPointerMove={move} onPointerLeave={leave}>
      <img
        ref={ref}
        src="/header_white.png"
        alt="Spraxe"
        width={420}
        height={120}
        className={`w-auto transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)] [filter:drop-shadow(0_1px_0_rgb(160_190_235))_drop-shadow(0_2px_0_rgb(90_130_200))_drop-shadow(0_6px_8px_rgb(5_20_60/0.45))] ${className}`}
      />
    </span>
  )
}
