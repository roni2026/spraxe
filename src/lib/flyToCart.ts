// Product image detaches from its card and travels through depth into the visible cart icon.
export function flyToCart(source: HTMLElement | null, src?: string) {
  const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target]')).filter((el) => el.offsetParent !== null)
  const target = targets[0]
  const bump = () => window.dispatchEvent(new Event('cart:bump'))
  if (!source || !target || !src || matchMedia('(prefers-reduced-motion: reduce)').matches) return bump()

  const a = source.getBoundingClientRect()
  const b = target.getBoundingClientRect()
  const size = Math.min(a.width, a.height, 220)
  const wrap = document.createElement('div')
  wrap.style.cssText = `position:fixed;left:${a.left + a.width / 2 - size / 2}px;top:${a.top + a.height / 2 - size / 2}px;width:${size}px;height:${size}px;z-index:9999;pointer-events:none;perspective:900px`
  const card = document.createElement('div')
  card.style.cssText = `width:100%;height:100%;border-radius:16px;overflow:hidden;background:#f9fafb;transform-style:preserve-3d;will-change:transform,opacity`
  const img = document.createElement('img')
  img.src = src
  img.style.cssText = 'width:100%;height:100%;object-fit:cover'
  card.appendChild(img)
  wrap.appendChild(card)
  document.body.appendChild(wrap)

  const dx = b.left + b.width / 2 - (a.left + a.width / 2)
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const anim = card.animate(
    [
      { transform: 'translate3d(0,0,0) rotateX(0) rotateY(0) scale(1)', boxShadow: '0 4px 10px rgba(15,23,42,.15)', opacity: 1 },
      { transform: 'translate3d(0,-18px,80px) rotateX(12deg) rotateY(-14deg) scale(1.04)', boxShadow: '0 30px 50px -12px rgba(15,23,42,.45)', opacity: 1, offset: 0.18 },
      { transform: `translate3d(${dx * 0.55}px,${dy * 0.55 - 60}px,-40px) rotateX(-8deg) rotateY(22deg) rotateZ(-6deg) scale(.55)`, boxShadow: '0 20px 30px -12px rgba(15,23,42,.35)', opacity: 1, offset: 0.62 },
      { transform: `translate3d(${dx}px,${dy}px,-160px) rotateY(40deg) rotateZ(-12deg) scale(.08)`, boxShadow: '0 0 0 rgba(0,0,0,0)', opacity: 0.4 },
    ],
    { duration: 820, easing: 'cubic-bezier(.55,.05,.35,1)', fill: 'forwards' },
  )
  anim.onfinish = () => {
    wrap.remove()
    bump()
  }
}
