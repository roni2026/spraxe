import { StoreProvider, useStore } from './lib/store'
import { useRoute } from './lib/router'
import Header from './components/Header'
import Footer from './components/Footer'
import Home from './pages/Home'
import Cart from './pages/Cart'
import Products from './pages/Products'
import ProductDetail from './pages/ProductDetail'

function Toaster() {
  const { toasts } = useStore()
  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[60] space-y-2">
      {toasts.map((t) => (
        <div key={t.id} className="w-72 rounded-xl border bg-white p-3 shadow-lg animate-[fadeUp_.3s_ease-out]">
          <div className="text-sm font-semibold text-gray-900">{t.title}</div>
          {t.description && <div className="text-xs text-gray-600">{t.description}</div>}
        </div>
      ))}
    </div>
  )
}

function Routes() {
  const { path, params } = useRoute()
  let page
  if (path === '/cart') page = <Cart />
  else if (path === '/products') page = <Products params={params} />
  else if (path === '/wishlist') page = <Products params={params} wishlistOnly />
  else if (path.startsWith('/products/')) page = <ProductDetail slug={decodeURIComponent(path.slice(10))} />
  else page = <Home />
  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-clip">
      <Header />
      <main className="flex-1 flex flex-col">{page}</main>
      <Footer />
      <Toaster />
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Routes />
    </StoreProvider>
  )
}
