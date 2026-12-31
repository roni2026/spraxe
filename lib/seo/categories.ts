import aliases from './category-aliases.json';

export function categorySlug(slug: string): string {
  return Object.prototype.hasOwnProperty.call(aliases, slug) ? aliases[slug as keyof typeof aliases] : slug;
}

const reserved = new Set([
  'about', 'admin', 'api', 'apple-accessories', 'auth', 'blog', 'brands', 'cart', 'categories',
  'compare', 'dashboard', 'faq', 'featured', 'invoice', 'login', 'privacy', 'products',
  'register', 'returns', 'sell', 'seller', 'support', 'terms', 'thunderbolt-docks',
  'track-order', 'usb-c-hubs-for-macbook', 'wishlist', ...Object.keys(aliases),
]);

export function availableSlug(name: string, parent: string, taken: string[]) {
  const base = name.trim().toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!base) return '';
  const busy = (value: string) => reserved.has(value) || taken.includes(value);
  if (!busy(base)) return base;
  const qualified = parent ? categorySlug(parent) + '-' + base : base;
  let candidate = qualified;
  for (let n = 2; busy(candidate); n++) candidate = qualified + '-' + n;
  return candidate;
}
