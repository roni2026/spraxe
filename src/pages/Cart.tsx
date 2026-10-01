import { useCallback, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus, ShoppingBag, ShoppingCart, Trash2 } from 'lucide-react'
import { bdt } from '../lib/api'
import { useStore, type CartItem } from '../lib/store'
import { href } from '../lib/router'
import AnimatedNumber from '../components/AnimatedNumber'

const SHIPPING_INSIDE_DHAKA = 60
const SHIPPING_OUTSIDE_DHAKA = 120
const spring = { type: 'spring', stiffness: 260, damping: 22 } as const

// Product image with spring-eased tilt that follows the cursor.
function TiltImage({ item, pulse }: { item: CartItem; pulse: number }) {
  const [t, setT] = useState({ x: 0, y: 0, on: false })
  return (
    <div className="[perspective:600px] flex-shrink-0">
      <motion.div
        key={pulse}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setT({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5, on: true })
        }}
        onPointerLeave={() => setT({ x: 0, y: 0, on: false })}
        initial={pulse ? { scale: 0.92, rotateZ: -3 } : false}
        animate={{ rotateY: t.x * 22, rotateX: -t.y * 22, z: t.on ? 24 : 0, scale: 1, rotateZ: 0, boxShadow: t.on ? '0 18px 30px -12px rgba(15,23,42,.35)' : '0 1px 2px rgba(15,23,42,.06)' }}
        transition={spring}
        className="relative h-20 w-20 sm:h-24 sm:w-24 overflow-hidden rounded-lg border border-gray-200 bg-gray-100 [transform-style:preserve-3d]"
      >
        {item.product.images[0] ? <img src={item.product.images[0]} alt={item.product.name} className="h-full w-full object-cover" /> : <div className="h-full w-full flex items-center justify-center text-xs text-gray-500">No image</div>}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/40 via-transparent to-transparent transition-opacity" style={{ opacity: t.on ? 1 : 0 }} />
      </motion.div>
    </div>
  )
}

function Qty({ value }: { value: number }) {
  const dir = useRef(0)
  const prev = useRef(value)
  if (prev.current !== value) {
    dir.current = value > prev.current ? 1 : -1
    prev.current = value
  }
  return (
    <div className="relative h-9 min-w-[44px] px-3 overflow-hidden flex items-center justify-center text-sm font-semibold text-gray-900 border-x">
      <AnimatePresence initial={false} custom={dir.current}>
        <motion.span
          key={value}
          custom={dir.current}
          variants={{ enter: (d: number) => ({ y: d * 14, opacity: 0, rotateX: d * -60 }), center: { y: 0, opacity: 1, rotateX: 0 }, exit: (d: number) => ({ y: d * -14, opacity: 0, rotateX: d * 60 }) }}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="absolute tabular-nums"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

function EmptyCart3D() {
  return (
    <div className="mx-auto h-28 w-28 [perspective:600px]">
      <div className="relative h-full w-full [transform-style:preserve-3d] animate-[float-y_4.5s_ease-in-out_infinite]">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="absolute inset-3 rounded-3xl border border-blue-100" style={{ transform: `translateZ(${-i * 3}px)`, background: i === 0 ? 'linear-gradient(145deg,#f5f8ff,#dbe6fb)' : '#c9d8f4', opacity: i === 0 ? 1 : 0.9 - i * 0.1 }} />
        ))}
        <div className="absolute inset-3 flex items-center justify-center" style={{ transform: 'translateZ(14px)' }}>
          <ShoppingBag className="h-10 w-10 text-blue-900 drop-shadow-[0_6px_6px_rgba(15,42,85,.25)]" />
        </div>
      </div>
      <div className="mx-auto -mt-1 h-3 w-16 rounded-[50%] bg-blue-900/15 blur-[3px] animate-pulse" />
    </div>
  )
}

export default function Cart() {
  const { items, subtotal, updateQuantity, removeItem, toast } = useStore()
  const [checkout, setCheckout] = useState(false)
  const [loc, setLoc] = useState<'inside' | 'outside'>('inside')
  const [pulse, setPulse] = useState<Record<string, number>>({})
  const fmt = useCallback((n: number) => bdt(n), [])
  const shipping = loc === 'inside' ? SHIPPING_INSIDE_DHAKA : SHIPPING_OUTSIDE_DHAKA

  const setQty = (id: string, q: number) => {
    updateQuantity(id, q)
    setPulse((p) => ({ ...p, [id]: (p[id] ?? 0) + 1 }))
  }

  const panel = (
    <div className="rounded-xl border bg-white shadow-sm">
      <div className="border-b px-5 py-4 text-base font-semibold text-gray-900">Items (আইটেম)</div>
      <motion.div layout className="lg:max-h-[520px] lg:overflow-y-auto [perspective:900px]">
        <AnimatePresence initial={false}>
          {items.map((item) => {
            const lineTotal = item.product.price * item.quantity
            return (
              <motion.div
                key={item.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0, rotateX: 0, z: 0 }}
                exit={{ opacity: 0, y: -10, rotateX: 18, rotateY: -14, z: -160, scale: 0.9, transition: { duration: 0.32, ease: [0.55, 0, 0.6, 1] } }}
                transition={{ layout: spring }}
                className="p-4 sm:p-5 border-b last:border-b-0 bg-white origin-left"
              >
                <div className="flex gap-4">
                  <TiltImage item={item} pulse={pulse[item.id] ?? 0} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <a href={href(`/products/${item.product.slug}`)} className="font-semibold text-gray-900 truncate block hover:text-blue-900">{item.product.name}</a>
                        <div className="text-xs text-gray-500 mt-0.5">Unit price: <span className="font-medium text-gray-700">{bdt(item.product.price)}</span></div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold text-gray-900"><AnimatedNumber value={lineTotal} format={fmt} /></div>
                        <div className="text-xs text-gray-500">Line total</div>
                      </div>
                    </div>
                    <div className="mt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div className="inline-flex items-center rounded-lg border bg-white shadow-sm overflow-hidden self-start">
                        <button className="h-9 w-10 flex items-center justify-center hover:bg-gray-50 disabled:opacity-50 active:scale-90 transition" onClick={() => setQty(item.id, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Decrease quantity"><Minus className="h-4 w-4" /></button>
                        <Qty value={item.quantity} />
                        <button className="h-9 w-10 flex items-center justify-center hover:bg-gray-50 active:scale-90 transition" onClick={() => setQty(item.id, item.quantity + 1)} aria-label="Increase quantity"><Plus className="h-4 w-4" /></button>
                      </div>
                      <button className="inline-flex items-center self-start h-9 px-3 rounded-md text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50" onClick={() => removeItem(item.id)}>
                        <Trash2 className="h-4 w-4 mr-2" />Remove (সরান)
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </motion.div>
    </div>
  )

  const summaryCard = 'rounded-xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,.05),0_12px_24px_-12px_rgba(15,42,85,.18),0_40px_60px_-40px_rgba(15,42,85,.25)]'
  const row = 'flex justify-between text-sm text-gray-600'

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 md:px-6 py-10 flex-1">
      <AnimatePresence mode="wait">
        {items.length === 0 ? (
          <motion.div key="empty" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border bg-white shadow-sm">
            <div className="p-10 text-center space-y-4">
              <EmptyCart3D />
              <h2 className="text-xl font-semibold text-gray-900">Your cart is empty (কার্ট খালি)</h2>
              <p className="text-sm text-gray-600">Browse products and add items to continue to checkout (পণ্য যোগ করে চেকআউট করুন)।</p>
              <div className="flex flex-col sm:flex-row justify-center gap-3 max-w-sm mx-auto">
                <a href={href('/products')} className="h-10 px-4 inline-flex items-center justify-center rounded-md bg-blue-900 hover:bg-blue-800 text-white text-sm font-medium">Start Shopping</a>
                <a href={href('/')} className="h-10 px-4 inline-flex items-center justify-center rounded-md border text-sm font-medium hover:bg-gray-50">Back to Home</a>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div key="full" className="grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-8">
            {checkout ? (
              <div className="rounded-xl border bg-white shadow-sm">
                <div className="border-b px-6 py-4 text-xl font-semibold text-gray-900">অর্ডার করতে নিচের তথ্যগুলি দিন</div>
                <div className="p-6 space-y-5">
                  {['নাম:আপনার নাম', 'মোবাইল নাম্বার:01XXXXXXXXX'].map((f) => {
                    const [l, ph] = f.split(':')
                    return <label key={l} className="block space-y-2"><span className="text-base font-semibold text-gray-900">{l}</span><input placeholder={ph} className="w-full h-10 rounded-md border px-3 text-sm outline-none focus:ring-2 focus:ring-blue-600/20" /></label>
                  })}
                  <label className="block space-y-2"><span className="text-base font-semibold text-gray-900">ঠিকানা</span><textarea rows={3} placeholder="আপনার বাসার সম্পূর্ণ ঠিকানা" className="w-full rounded-md border p-3 text-sm outline-none focus:ring-2 focus:ring-blue-600/20" /></label>
                  <div className="space-y-3">
                    <span className="text-base font-semibold text-gray-900">ডেলিভারি এলাকা</span>
                    {(['inside', 'outside'] as const).map((v) => (
                      <button key={v} onClick={() => setLoc(v)} className={`w-full flex items-center justify-between rounded-xl border p-4 transition ${loc === v ? 'border-emerald-500 bg-emerald-50' : 'bg-white'}`}>
                        <span className="flex items-center gap-3 font-semibold text-gray-900"><span className={`h-4 w-4 rounded-full border-2 ${loc === v ? 'border-emerald-600 bg-emerald-600 shadow-[inset_0_0_0_2px_white]' : 'border-gray-300'}`} />{v === 'inside' ? 'ঢাকা সিটির ভিতরে' : 'ঢাকা সিটির বাইরে'}</span>
                        <span className="text-lg font-bold text-gray-900">{bdt(v === 'inside' ? SHIPPING_INSIDE_DHAKA : SHIPPING_OUTSIDE_DHAKA)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div>{panel}</div>
            )}
            <div className="lg:sticky lg:top-24 lg:self-start space-y-4">
              {checkout && panel}
              <motion.div layout transition={spring} className={summaryCard}>
                <div className="border-b px-5 py-4 text-base font-semibold text-gray-900">{checkout ? 'Payment & Summary' : 'Order Summary'}</div>
                <div className="space-y-4 p-5">
                  <div className={row}><span>Subtotal ({items.length} items)</span><span className="font-semibold text-gray-900"><AnimatedNumber value={subtotal} format={fmt} /></span></div>
                  <div className={row}><span>Shipping</span><span className="font-semibold">{checkout ? <AnimatedNumber value={shipping} format={fmt} /> : 'Calculated at checkout'}</span></div>
                  <div className="h-px bg-gray-200" />
                  <div className="flex justify-between text-2xl font-bold text-gray-900"><span>Total</span><AnimatedNumber value={subtotal + (checkout ? shipping : 0)} format={fmt} /></div>
                  {checkout ? (
                    <button className="w-full h-11 rounded-md bg-blue-900 hover:bg-blue-800 text-white font-medium" onClick={() => toast('Order', 'Orders are confirmed through the Spraxe checkout service.')}>Confirm Order</button>
                  ) : (
                    <button className="w-full h-12 rounded-md bg-gray-900 hover:bg-black text-white font-medium inline-flex items-center justify-center gap-2" onClick={() => setCheckout(true)}><ShoppingCart className="h-4 w-4" />Place Order</button>
                  )}
                  <a href={href('/products')} className="w-full h-11 rounded-md border inline-flex items-center justify-center text-sm font-medium hover:bg-gray-50">Continue Shopping</a>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
