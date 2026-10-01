import type { ReactNode } from 'react'
import { ArrowRight, BadgeCheck, Camera, Mail, MapPin, Phone, Play, ShieldCheck, Truck } from 'lucide-react'
import { href } from '../lib/router'

const S = 'https://spraxe.com'
const L = ({ to, children }: { to: string; children: ReactNode }) => (
  <li><a href={to} className="text-white/80 hover:text-white transition">{children}</a></li>
)
const H = ({ children }: { children: ReactNode }) => <h3 className="text-white font-extrabold mb-4 tracking-tight">{children}</h3>

export default function Footer() {
  return (
    <footer className="bg-[#0F48A2] text-white border-t border-white/10 pb-16 md:pb-0">
      <div className="border-b border-white/10">
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            [<Truck className="h-5 w-5" />, 'Fast Delivery', 'Inside Dhaka & Nationwide'],
            [<ShieldCheck className="h-5 w-5" />, 'Secure Checkout', 'Safe payments & privacy'],
            [<BadgeCheck className="h-5 w-5" />, 'Quality Assured', 'Checked products & support'],
          ].map(([i, t, d]) => (
            <div key={t as string} className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/10 p-4">
              <div className="h-10 w-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">{i}</div>
              <div><div className="text-sm font-extrabold">{t}</div><div className="text-xs text-white/70 mt-0.5">{d}</div></div>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-8 md:py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10">
          <div className="md:col-span-4 space-y-4">
            <a href={href('/')} className="inline-flex"><img src="/footer_white.png" alt="Spraxe" className="h-12 sm:h-14 md:h-16 w-auto" /></a>
            <p className="text-sm leading-relaxed text-white/80 max-w-sm">Bangladesh’s modern e-commerce store for quality products at fair prices — with reliable delivery and real support.</p>
            <div className="pt-2">
              <div className="text-xs font-semibold text-white/90 mb-2">Get updates</div>
              <form onSubmit={(e) => e.preventDefault()} className="flex items-center gap-2">
                <input type="email" placeholder="Your email" className="h-10 w-full rounded-xl border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 outline-none focus:border-white/40 focus:ring-2 focus:ring-white/30" />
                <button className="h-10 px-4 rounded-xl bg-white text-[#0F48A2] text-sm font-bold hover:bg-white/90 transition inline-flex items-center gap-2">Subscribe <ArrowRight className="h-4 w-4" /></button>
              </form>
              <div className="text-xs text-white/60 mt-2">No spam. Unsubscribe anytime.</div>
            </div>
          </div>
          <div className="md:col-span-2"><H>Shop</H><ul className="space-y-2 text-sm">
            <L to={href('/')}>Home</L><L to={href('/products')}>Products</L><L to={`${S}/categories`}>Categories</L><L to={`${S}/featured`}>Featured</L>
            <L to={`${S}/compare`}>Compare</L><L to={`${S}/apple-accessories`}>Apple Accessories</L><L to={`${S}/usb-c-hubs-for-macbook`}>USB-C Hubs for MacBook</L><L to={`${S}/thunderbolt-docks`}>Thunderbolt Docks</L>
          </ul></div>
          <div className="md:col-span-3"><H>Support</H><ul className="space-y-2 text-sm">
            {['About Us:about', 'Support Desk:support', 'Track Order:track-order', 'FAQ:faq', 'Blog:blog', 'Terms & Conditions:terms', 'Privacy Policy:privacy', 'Returns & Refunds:returns'].map((x) => {
              const [t, p] = x.split(':')
              return <L key={p} to={`${S}/${p}`}>{t}</L>
            })}
          </ul></div>
          <div className="md:col-span-3"><H>Contact</H>
            <ul className="space-y-3 text-sm text-white/80">
              <li className="flex gap-2"><Mail className="w-4 h-4 mt-0.5 text-white/70" /><a href="mailto:spraxecare@gmail.com" className="hover:text-white">spraxecare@gmail.com</a></li>
              <li className="flex gap-2"><Phone className="w-4 h-4 mt-0.5 text-white/70" /><a href="tel:+8809638371951" className="hover:text-white">09638371951</a></li>
              <li className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 text-white/70" />Vatara, Dhaka, Bangladesh</li>
            </ul>
            <div className="mt-5"><div className="text-xs font-semibold text-white/90 mb-2">Follow</div><div className="flex gap-2">
              {[[(p: any) => <span {...p} style={{ fontWeight: 800, lineHeight: '16px', textAlign: 'center' }}>f</span>, 'https://facebook.com'], [Camera, 'https://instagram.com'], [Play, 'https://youtube.com']].map(([I, u]: any) => (
                <a key={u} href={u} target="_blank" rel="noreferrer" className="h-10 w-10 rounded-xl border border-white/20 bg-white/10 inline-flex items-center justify-center hover:border-white/40 hover:bg-white/20 transition"><I className="h-4 w-4" /></a>
              ))}
            </div></div>
          </div>
        </div>
        <div className="mt-10 pt-8 border-t border-white/10 flex flex-col md:flex-row gap-4 items-center justify-between text-xs text-white/60">
          <p>© {new Date().getFullYear()} Spraxe. All rights reserved. Developed and Managed by <a href="https://www.facebook.com/hridoy.hossen.roni.2025" target="_blank" rel="noreferrer" className="text-white/80 hover:text-white">Roni</a>.</p>
          <div className="flex gap-4"><a href={`${S}/terms`} className="hover:text-white">Terms</a><a href={`${S}/privacy`} className="hover:text-white">Privacy</a><a href={`${S}/support`} className="hover:text-white">Support</a></div>
        </div>
      </div>
    </footer>
  )
}
