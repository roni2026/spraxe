export const features = {
  orders: 'Orders',
  customers: 'Customers',
  sellers: 'Seller approvals',
  reviews: 'Product reviews',
  reports: 'Sales reports',
  support: 'Support tickets',
  inventory: 'Inventory',
  products: 'Add products',
  categories: 'Categories',
  seo: 'On-page SEO',
  featured: 'Featured images',
  vouchers: 'Vouchers',
  blogs: 'Blog posts',
};

export function featureLink(key: string) {
  return key === 'products' ? '/admin/products/new' : '/admin/' + key;
}
