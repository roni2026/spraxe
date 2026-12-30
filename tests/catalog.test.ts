// Compile with tsc --module commonjs --target es2022 --skipLibCheck --esModuleInterop --resolveJsonModule --outDir /tmp/spraxe-tests tests/catalog.test.ts
// Run with node --test /tmp/spraxe-tests/tests/catalog.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { categorySlug, availableSlug } from '../lib/seo/categories';
import aliases from '../lib/seo/category-aliases.json';
import { productCopy } from '../lib/seo/product';
import { categoryCopy, listingMeta } from '../lib/seo/listings';
import { jsonLdText } from '../lib/seo/json-ld';
import { buildCloudinaryUrl } from '../lib/cloudinary/url';

test('each category alias resolves once to a unique URL', () => {
  assert.equal(new Set(Object.values(aliases)).size, Object.keys(aliases).length);
  for (const [before, after] of Object.entries(aliases)) {
    assert.equal(categorySlug(before), after);
    assert.equal(categorySlug(after), after);
  }
  assert.equal(categorySlug('power-bank'), 'power-bank');
});

test('new categories avoid reserved routes, redirects, and sibling collisions', () => {
  assert.equal(availableSlug('Admin', '', []), 'admin-2');
  assert.equal(availableSlug('Electronics', '', []), 'electronics-2');
  assert.equal(availableSlug('T-shirt', 'women-s-fashion', ['t-shirt']), 'womens-fashion-t-shirt');
  assert.equal(availableSlug('T-shirt', 'women-s-fashion', ['t-shirt','womens-fashion-t-shirt']), 'womens-fashion-t-shirt-2');
  assert.notEqual(categoryCopy('Pant', 'Women’s Fashion').title, categoryCopy('Pant', 'Man’s Fashion').title);
});

test('search copy distinguishes variants and keeps product-specific editorial text', () => {
  const item = { name: 'Example Watch', price: 1250 };
  const black = productCopy({ ...item, color_name: 'Black' });
  const gold = productCopy({ ...item, color_name: 'Gold' });
  assert.notEqual(black.title, gold.title);
  assert.notEqual(black.description, gold.description);
  assert.match(black.description, /৳1,250/);
  assert.equal(productCopy({ ...item, seo_title: 'Example Watch with Blue Dial' }).title, 'Example Watch with Blue Dial');
});

test('pagination has its own canonical URL and filtered pages stay out of search', () => {
  assert.equal(listingMeta('/gadgets', { page: '2' }).canonical, '/gadgets?page=2');
  assert.equal(listingMeta('/gadgets', { page: '1' }).canonical, '/gadgets');
  assert.equal(listingMeta('/products', { search: 'chargers' }).robots?.index, false);
});

test('structured data preserves text without embedding raw markup', () => {
  const data = { name: 'Small < 10 cm & large > 20 cm' };
  const serialized = jsonLdText(data);
  assert.ok(!serialized.includes('<'));
  assert.deepEqual(JSON.parse(serialized), data);
});

test('native Cloudinary product photos request responsive derivatives', () => {
  const url = buildCloudinaryUrl('https://res.cloudinary.com/example/image/upload/v1/product.jpg', 512);
  assert.match(url, /f_auto,q_auto,c_limit,w_512/);
});
