import { useEffect, useRef } from 'react'
import { animate } from 'motion'

// Smoothly tweens a currency/number value instead of swapping it instantly.
export default function AnimatedNumber({ value, format }: { value: number; format: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const prev = useRef(value)
  useEffect(() => {
    const from = prev.current
    prev.current = value
    if (!ref.current) return
    if (from === value) {
      ref.current.textContent = format(value)
      return
    }
    const c = animate(from, value, {
      duration: 0.6,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => ref.current && (ref.current.textContent = format(v)),
    })
    return () => c.stop()
  }, [value, format])
  return <span ref={ref} className="tabular-nums">{format(value)}</span>
}
