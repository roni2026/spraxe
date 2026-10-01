'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { SafeImage } from '@/components/ui/safe-image';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/auth-context';
import { useCart } from '@/lib/cart/cart-context';
import { useWishlist } from '@/lib/wishlist/wishlist-context';
import { PhoneAuthDialog } from '@/components/auth/phone-auth-dialog';
import { EmailAuthDialog } from '@/components/auth/email-auth-dialog';
import { CategorySidebar } from '@/components/layout/category-sidebar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  ShoppingCart,
  User,
  Search,
  Loader2,
  LogOut,
  Settings,
  ShoppingBag,
  Package,
  PackageSearch,
  Menu,
  Mail,
  Phone,
  ShieldCheck,
  Heart,
  Store,
  PlusCircle,
  X,
  Home,
} from 'lucide-react';

export function Header() {
  const { user, profile, signOut } = useAuth();
  const { itemCount } = useCart();
  const { count: wishlistCount } = useWishlist();
  const router = useRouter();
  const pathname = usePathname();

  const [searchQuery, setSearchQuery] = useState('');
  type SuggestProduct = {
    id: string;
    name: string;
    slug: string;
    price: number | null;
    retail_price: number | null;
    image: string | null;
    stock_quantity: number | null;
    supplier_name: string | null;
  };
  type SuggestCategory = { id: string; name: string; slug: string };

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestProducts, setSuggestProducts] = useState<SuggestProduct[]>([]);
  const [suggestCategories, setSuggestCategories] = useState<SuggestCategory[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  const formatBDT = (n?: number | null) => {
    const v = Number(n ?? 0);
    try {
      return new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', maximumFractionDigits: 0 }).format(v);
    } catch {
      return `৳${Math.round(v).toLocaleString()}`;
    }
  };

  const cancelBlurClose = () => {
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    blurTimerRef.current = null;
  };
  const scheduleBlurClose = () => {
    cancelBlurClose();
    blurTimerRef.current = window.setTimeout(() => setSuggestOpen(false), 160) as any;
  };

  // Fetch suggestions (debounced)
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestLoading(false);
      setSuggestProducts([]);
      setSuggestCategories([]);
      return;
    }

    setSuggestLoading(true);
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/search-suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = await res.json();
        setSuggestProducts(Array.isArray(data?.products) ? data.products : []);
        setSuggestCategories(Array.isArray(data?.categories) ? data.categories : []);
      } catch {
        // ignore
      } finally {
        setSuggestLoading(false);
      }
    }, 180);

    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [searchQuery]);

  const selectProduct = (p: SuggestProduct) => {
    setSuggestOpen(false);
    router.push(`/products/${p.slug}`);
  };
  const selectCategory = (c: SuggestCategory) => {
    setSuggestOpen(false);
    router.push(`/${c.slug}`);
  };

  const renderSuggestions = () => {
    const q = searchQuery.trim();
    if (!suggestOpen || q.length < 2) return null;

    const hasAny = suggestLoading || suggestProducts.length > 0 || suggestCategories.length > 0;

    if (!hasAny) {
      return (
        <div className="absolute z-50 mt-2 w-full rounded-xl border bg-white shadow-lg overflow-hidden">
          <div className="p-3 text-sm text-gray-500">No results</div>
        </div>
      );
    }

    return (
      <div className="absolute z-50 mt-2 w-full rounded-xl border bg-white shadow-lg overflow-hidden">
        {suggestLoading ? (
          <div className="p-3 text-sm text-gray-500 flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching…
          </div>
        ) : null}

        {suggestProducts.length ? (
          <div>
            <div className="px-3 pt-2 pb-1 text-xs font-semibold text-gray-500">Products</div>
            <div className="max-h-72 overflow-auto">
              {suggestProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectProduct(p)}
                  className="w-full text-left flex items-center gap-3 px-3 py-2 hover:bg-gray-50"
                >
                  <div className="h-9 w-9 rounded-lg bg-gray-100 overflow-hidden relative flex-shrink-0">
                    {p.image ? <SafeImage src={p.image} alt={p.name} fill sizes="36px" className="object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-gray-900 truncate">{p.name}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-2">
                      <span className="font-semibold text-blue-900">{formatBDT(p.price)}</span>
                      {p.stock_quantity != null && p.stock_quantity <= 0 ? <span className="text-red-600">Out of stock</span> : null}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {suggestCategories.length ? (
          <div className={suggestProducts.length ? 'border-t' : undefined}>
            <div className="px-3 pt-2 pb-1 text-xs font-semibold text-gray-500">Categories</div>
            <div className="max-h-40 overflow-auto">
              {suggestCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectCategory(c)}
                  className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm text-gray-800"
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    );
  };
  const [phoneAuthOpen, setPhoneAuthOpen] = useState(false);
  const [emailAuthOpen, setEmailAuthOpen] = useState(false);
  const [categorySidebarOpen, setCategorySidebarOpen] = useState(false);

  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  // Auto-hide the sticky header when scrolling down; reveal it on scroll up so
  // the nav is reachable without scrolling all the way to the top.
  const [hideHeader, setHideHeader] = useState(false);

  useEffect(() => {
    let timer = 0;
    let flyer: HTMLElement | null = null;
    let animation: Animation | null = null;
    let disposed = false;

    const launch = () => {
      if (disposed || !window.matchMedia('(max-width: 767px)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
      const source = document.querySelector<HTMLElement>('[data-mobile-logo-mark]');
      const target = document.querySelector<HTMLElement>('[data-mobile-cart-target]');
      if (!source || !target) return;
      const from = source.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      if (!from.width || from.top < 0 || from.bottom > window.innerHeight) return;

      flyer = source.cloneNode(true) as HTMLElement;
      flyer.removeAttribute('data-mobile-logo-mark');
      Object.assign(flyer.style, { position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, opacity: '1', zIndex: '9999', display: 'block', pointerEvents: 'none', transformStyle: 'preserve-3d', willChange: 'transform, opacity, filter' });
      document.body.appendChild(flyer);
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      animation = flyer.animate([
        { transform: 'translate3d(0,0,0) rotateY(0deg) scale(1)', opacity: 0 },
        { transform: 'translate3d(0,0,24px) rotateY(720deg) scale(1.2)', opacity: 1, offset: .3 },
        { transform: `translate3d(${dx * .3}px,-42px,38px) rotateY(1080deg) scale(1.05)`, opacity: 1, offset: .52 },
        { transform: `translate3d(${dx * .76}px,${dy * .58 - 28}px,12px) rotateY(1420deg) scale(.58)`, opacity: 1, offset: .8 },
        { transform: `translate3d(${dx}px,${dy}px,-40px) rotateY(1620deg) scale(.08)`, opacity: 0 },
      ], { duration: 1650, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' });
      animation.onfinish = () => {
        flyer?.remove(); flyer = null; animation = null;
        target.animate([{ transform: 'scale(1)' }, { transform: 'scale(.82) rotate(-8deg)' }, { transform: 'scale(1.18) rotate(5deg)' }, { transform: 'scale(1)' }], { duration: 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
      };
    };
    const repeat = () => { launch(); if (!disposed) timer = window.setTimeout(repeat, 8000); };
    timer = window.setTimeout(repeat, 2600);
    return () => { disposed = true; window.clearTimeout(timer); animation?.cancel(); flyer?.remove(); };
  }, []);

  // Close drawer when route changes
  useEffect(() => {
    setCategorySidebarOpen(false);
    setMobileSearchOpen(false);
    setSuggestOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // Header shadow + auto-hide on scroll direction (reveal on scroll up).
  useEffect(() => {
    let ticking = false;
    let lastY = window.scrollY || 0;
    let lastScrolled = false;
    let lastHidden = false;
    // Accumulate directional scroll distance so the header only toggles after a
    // deliberate gesture. This removes the flicker caused by tiny jitters and
    // momentum wobble around a single-pixel threshold.
    let accum = 0;
    const HIDE_AFTER = 64; // px of continuous downward scroll before hiding
    const SHOW_AFTER = 48; // px of continuous upward scroll before revealing

    const update = () => {
      ticking = false;
      const y = Math.max(0, window.scrollY || 0);

      const nextScrolled = y > 8;
      if (nextScrolled !== lastScrolled) {
        lastScrolled = nextScrolled;
        setIsScrolled(nextScrolled);
      }

      const delta = y - lastY;
      lastY = y;

      // Near the very top: always keep the header revealed.
      if (y < 120) {
        accum = 0;
        if (lastHidden) {
          lastHidden = false;
          setHideHeader(false);
        }
        return;
      }

      // Near the very bottom: always keep the header revealed.
      // This prevents flicker/jitter from momentum scroll bouncing at page end.
      const docHeight = Math.max(
        document.documentElement.scrollHeight,
        document.body.scrollHeight,
        document.documentElement.offsetHeight
      );
      const winHeight = window.innerHeight || document.documentElement.clientHeight;
      if (y + winHeight >= docHeight - 120) {
        accum = 0;
        if (lastHidden) {
          lastHidden = false;
          setHideHeader(false);
        }
        return;
      }

      // Reset the accumulator whenever the scroll direction flips so a change
      // of intent responds immediately instead of fighting stale distance.
      if ((delta > 0 && accum < 0) || (delta < 0 && accum > 0)) accum = 0;
      accum += delta;

      if (accum > HIDE_AFTER && !lastHidden) {
        lastHidden = true;
        setHideHeader(true);
        accum = 0;
      } else if (accum < -SHOW_AFTER && lastHidden) {
        lastHidden = false;
        setHideHeader(false);
        accum = 0;
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Focus the mobile search input when opened.
  useEffect(() => {
    if (!mobileSearchOpen) return;
    const t = window.setTimeout(() => mobileSearchInputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [mobileSearchOpen]);

  const adminName = useMemo(() => {
    return profile?.full_name || user?.email?.split('@')[0] || 'Account';
  }, [profile?.full_name, user?.email]);

  const handleSignOut = async () => {
    await signOut();
    router.push('/');
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q) {
      setSuggestOpen(false);
      router.push(`/products?search=${encodeURIComponent(q)}`);
    }
  };

  return (
    <>
      {/* Mobile-only micro bar */}
      <div className="bg-[#0F48A2] text-white border-b border-white/10 md:hidden">
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-1.5 text-center text-xs font-semibold tracking-wide">
          Welcome to Spraxe
        </div>
      </div>

      {/* Top announcement bar (desktop only — mobile already has the micro bar) */}
      <div className="hidden md:block bg-[#0F48A2] text-white border-b border-white/10">
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-2 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-2 font-semibold tracking-wide">
              <span>SPRAXE</span>
            </span>
            <span className="hidden md:inline text-white/70 truncate">
              Cash on Delivery • Fast delivery • Warranty support
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-4 text-white/80">
            <a
              href="tel:+8809638371951"
              className="inline-flex items-center gap-1 hover:text-white transition"
              aria-label="Call Spraxe"
            >
              <Phone className="h-4 w-4" />
              09638371951
            </a>
            <a
              href="mailto:spraxecare@gmail.com"
              className="inline-flex items-center gap-1 hover:text-white transition"
              aria-label="Email Spraxe"
            >
              <Mail className="h-4 w-4" />
              spraxecare@gmail.com
            </a>
            <Link href="/track-order" className="hover:text-white transition">
              Track order
            </Link>
          </div>
        </div>
      </div>

      {/* Main header */}
      <header
        className={`fixed top-0 left-0 right-0 z-40 border-b border-white/10 bg-[#0F48A2] md:bg-[#0F48A2]/95 md:backdrop-blur md:supports-[backdrop-filter]:bg-[#0F48A2]/80 transform-gpu [backface-visibility:hidden] will-change-transform transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
          hideHeader && !mobileSearchOpen && !suggestOpen && !categorySidebarOpen ? '-translate-y-full' : 'translate-y-0'
        } ${isScrolled ? 'shadow-sm' : ''}`}
      >
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 relative">
          {/* Slightly taller header so the brand mark can be clearly visible */}
          <div className="h-16 md:h-20 flex items-center justify-between gap-3">
            {/* Left: menu + brand */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCategorySidebarOpen(true)}
                className="rounded-xl text-white hover:bg-white/10"
                aria-label="Open categories"
              >
                <Menu className="h-6 w-6 text-white" />
              </Button>

              {/* Logo — hidden on mobile in this position (centered logo below for mobile) */}
              <Link href="/" className="flex items-center gap-2 hidden md:flex" aria-label="Spraxe home">
                <Image
                  src="/header_white.png"
                  alt="Spraxe"
                  // Bigger logo (white version for dark header background)
                  width={420}
                  height={120}
                  className="h-12 sm:h-14 md:h-20 w-auto"
                  priority
                />
              </Link>
            </div>

            {/* Mobile centered logo */}
            <div className="md:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <Link href="/" className="relative flex items-center gap-2" aria-label="Spraxe home">
                <Image
                  src="/header_white.png"
                  alt="Spraxe"
                  width={420}
                  height={120}
                  className="h-14 sm:h-16 w-auto"
                  priority
                />
                <span data-mobile-logo-mark aria-hidden="true" className="pointer-events-none absolute left-[2.8%] top-[30.7%] h-[45.8%] w-[16.8%] overflow-hidden opacity-0">
                  <img src="/header_white.png" alt="" className="absolute -left-[16.8%] -top-[67%] h-auto w-[595%] max-w-none" />
                </span>
              </Link>
            </div>

            {/* Center: search (desktop only) */}
            <form onSubmit={handleSearch} className="flex-1 max-w-2xl hidden md:block">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  type="search"
                  placeholder="Search products, brands, categories..."
                  value={searchQuery}
                  onFocus={() => { cancelBlurClose(); setSuggestOpen(true); }}
                  onBlur={scheduleBlurClose}
                  onChange={(e) => { setSearchQuery(e.target.value); setSuggestOpen(true); }}
                  className="pl-10 h-11 rounded-xl bg-white border-gray-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-gray-900"
                />
                {renderSuggestions()}
              </div>
            </form>

            {/* Right: actions */}
            <div className="flex items-center gap-1 flex-shrink-0">
              {/* Wishlist */}
              <Link href="/wishlist" className="hidden md:block">
                <Button variant="ghost" size="sm" className="relative gap-2 rounded-xl text-white hover:bg-white/10" aria-label="Wishlist">
                  <Heart className="h-5 w-5 text-white" />
                  <span className="hidden sm:inline font-semibold text-white">Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="absolute -top-1 -right-1">
                      <Badge className="bg-blue-900 hover:bg-blue-900 text-white px-2 py-0 text-[11px] rounded-full shadow">
                        {wishlistCount}
                      </Badge>
                    </span>
                  )}
                </Button>
              </Link>

              {/* Track order icon (mobile only - search is in bottom nav) */}
              <Link href="/track-order" className="md:hidden">
                <Button variant="ghost" size="icon" className="rounded-xl text-white hover:bg-white/10" aria-label="Track order">
                  <PackageSearch className="h-5 w-5 text-white" />
                </Button>
              </Link>

              {/* Cart */}
              <Link href="/cart" className="hidden md:block">
                <Button variant="ghost" size="sm" className="relative gap-2 rounded-xl text-white hover:bg-white/10">
                  <ShoppingCart className="h-5 w-5 text-white" />
                  <span className="hidden sm:inline font-semibold text-white">Cart</span>
                  {itemCount > 0 && (
                    <span className="absolute -top-1 -right-1">
                      <Badge className="bg-red-600 hover:bg-red-600 text-white px-2 py-0 text-[11px] rounded-full shadow">
                        {itemCount}
                      </Badge>
                    </span>
                  )}
                </Button>
              </Link>

              {/* Account - hidden on mobile (in bottom nav) */}
              <div className="hidden md:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-2 rounded-xl text-white hover:bg-white/10">
                    <User className="h-5 w-5 text-white" />
                    <span className="hidden sm:inline font-semibold text-white">
                      {user ? adminName : 'Account'}
                    </span>
                  </Button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-80 p-2">
                  {user ? (
                    <>
                      <DropdownMenuLabel className="px-2 py-2">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-900 font-extrabold">
                            {(adminName || 'A').slice(0, 1).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-extrabold text-gray-900 truncate">{adminName}</div>
                            <div className="text-xs text-gray-500 truncate">{user.email}</div>
                          </div>
                        </div>
                      </DropdownMenuLabel>

                      <DropdownMenuSeparator />

                      <DropdownMenuItem onClick={() => router.push('/dashboard')} className="rounded-lg cursor-pointer">
                        <ShoppingBag className="mr-2 h-4 w-4" />
                        My Dashboard
                      </DropdownMenuItem>

                      <DropdownMenuItem onClick={() => router.push('/dashboard')} className="rounded-lg cursor-pointer">
                        <Package className="mr-2 h-4 w-4" />
                        My Orders
                      </DropdownMenuItem>

                      {profile?.role === 'seller' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => router.push('/seller')} className="rounded-lg cursor-pointer">
                            <Store className="mr-2 h-4 w-4" />
                            Seller Dashboard
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => router.push('/seller/inventory')} className="rounded-lg cursor-pointer">
                            <Package className="mr-2 h-4 w-4" />
                            My Inventory
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => router.push('/seller/products/new')} className="rounded-lg cursor-pointer">
                            <PlusCircle className="mr-2 h-4 w-4" />
                            Add Product
                          </DropdownMenuItem>
                        </>
                      )}

                      {profile?.role === 'customer' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => router.push('/sell')} className="rounded-lg cursor-pointer">
                            <Store className="mr-2 h-4 w-4" />
                            Become a Seller
                          </DropdownMenuItem>
                        </>
                      )}

                      {profile?.role === 'admin' && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => router.push('/admin')} className="rounded-lg cursor-pointer">
                            <Settings className="mr-2 h-4 w-4" />
                            Admin Dashboard
                          </DropdownMenuItem>
                        </>
                      )}

                      <DropdownMenuSeparator />

                      <DropdownMenuItem
                        onClick={handleSignOut}
                        className="rounded-lg cursor-pointer text-red-600 focus:text-red-700"
                      >
                        <LogOut className="mr-2 h-4 w-4" />
                        Logout
                      </DropdownMenuItem>
                    </>
                  ) : (
                    <>
                      <DropdownMenuLabel className="px-2 py-2">
                        <div className="font-extrabold text-gray-900">Sign in</div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          Login to track orders and checkout faster.
                        </div>
                      </DropdownMenuLabel>

                      <DropdownMenuSeparator />

                      <DropdownMenuItem onClick={() => router.push('/track-order')} className="rounded-lg cursor-pointer">
                        <PackageSearch className="mr-2 h-4 w-4" />
                        Track an order
                      </DropdownMenuItem>

                      <DropdownMenuSeparator />

                      <div className="p-2 space-y-2">
                        <Button
                          onClick={() => setPhoneAuthOpen(true)}
                          className="w-full justify-start rounded-xl bg-blue-900 hover:bg-blue-800"
                        >
                          <Phone className="mr-2 h-4 w-4" />
                          Continue with Phone
                        </Button>

                        <Button
                          onClick={() => setEmailAuthOpen(true)}
                          className="w-full justify-start rounded-xl"
                          variant="outline"
                        >
                          <Mail className="mr-2 h-4 w-4" />
                          Continue with Email
                        </Button>
                      </div>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              </div>
            </div>
          </div>

          {/* ✅ Mobile search overlay (no layout expansion on scroll) */}
          <div
            className={`md:hidden absolute left-0 right-0 top-full z-50 px-3 sm:px-4 lg:px-6 pt-2 pb-3 bg-[#0F48A2] border-b border-white/10 shadow-sm transition-[transform,opacity] duration-200 ease-out ${
              mobileSearchOpen ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-2 pointer-events-none'
            }`}
            style={{ willChange: 'transform,opacity' }}
          >
            <form onSubmit={handleSearch}>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  ref={(el) => {
                    mobileSearchInputRef.current = el;
                  }}
                  type="search"
                  placeholder="Search products..."
                  value={searchQuery}
                  onFocus={() => {
                    cancelBlurClose();
                    setSuggestOpen(true);
                  }}
                  onBlur={scheduleBlurClose}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSuggestOpen(true);
                  }}
                  className="pl-10 h-11 rounded-xl bg-white border-gray-200 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                />
                {renderSuggestions()}
              </div>
            </form>
          </div>
        </div>
      </header>

      {/* Spacer to offset content below the fixed header.
          Collapses (height 0) when the header is hidden so there's no gap. */}
      <div
        className={`w-full transition-all duration-300 ${
          hideHeader && !mobileSearchOpen && !suggestOpen && !categorySidebarOpen
            ? 'h-0'
            : 'h-16 md:h-20'
        }`}
        aria-hidden="true"
      />

      <CategorySidebar isOpen={categorySidebarOpen} onClose={() => setCategorySidebarOpen(false)} />
      <PhoneAuthDialog open={phoneAuthOpen} onOpenChange={setPhoneAuthOpen} />
      <EmailAuthDialog open={emailAuthOpen} onOpenChange={setEmailAuthOpen} />

      {/* Mobile bottom navigation bar — mobile only (hidden on desktop/tablet ≥ md) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0F48A2] border-t border-white/10 shadow-[0_-2px_10px_rgba(0,0,0,0.08)]" style={{ touchAction: 'manipulation' }}>
        <div className="flex items-center justify-around h-16 px-1 pb-1">
          <Link href="/" prefetch className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full rounded-lg active:bg-white/10 transition-colors touch-manipulation focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]">
            <Home className="h-5 w-5 text-white" />
            <span className="text-[11px] font-medium text-white/90">Home</span>
          </Link>
          <button
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full rounded-lg active:bg-white/10 transition-colors touch-manipulation focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]"
            aria-label="Search products"
          >
            <Search className="h-5 w-5 text-white" />
            <span className="text-[11px] font-medium text-white/90">Search</span>
          </button>
          <Link href="/cart" prefetch className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full relative rounded-lg active:bg-white/10 transition-colors touch-manipulation focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]">
            <span data-mobile-cart-target className="inline-flex"><ShoppingCart className="h-5 w-5 text-white" /></span>
            <span className="text-[11px] font-medium text-white/90">Cart</span>
            {itemCount > 0 && (
              <span className="absolute top-0.5 right-1/4">
                <Badge className="bg-red-600 hover:bg-red-600 text-white px-1.5 py-0 text-[9px] rounded-full shadow">
                  {itemCount}
                </Badge>
              </span>
            )}
          </Link>
          <Link href="/wishlist" prefetch className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full relative rounded-lg active:bg-white/10 transition-colors touch-manipulation focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]">
            <Heart className="h-5 w-5 text-white" />
            <span className="text-[11px] font-medium text-white/90">Wishlist</span>
            {wishlistCount > 0 && (
              <span className="absolute top-0.5 right-1/4">
                <Badge className="bg-orange-500 hover:bg-orange-500 text-white px-1.5 py-0 text-[9px] rounded-full shadow">
                  {wishlistCount}
                </Badge>
              </span>
            )}
          </Link>
          <Link href={user ? '/dashboard' : '/login'} prefetch className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full rounded-lg active:bg-white/10 transition-colors touch-manipulation focus:outline-none focus-visible:outline-none [-webkit-tap-highlight-color:transparent]">
            <User className="h-5 w-5 text-white" />
            <span className="text-[11px] font-medium text-white/90">Account</span>
          </Link>
        </div>
        {/* Safe area padding for iOS notch devices */}
        <div style={{ height: 'env(safe-area-inset-bottom, 0px)' }} />
      </nav>
    </>
  );
}
