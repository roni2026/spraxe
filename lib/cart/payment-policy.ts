// Store category names are shared by the cart and server-side product lookup.
const electronics = new Set([
  'electronics','home electronics','others electronics','projector','laptop & computer accessories',
  'wireless mouse','wifi router','power strip','web camera','converters','keyboard','microphone',
  'usb hub','mouse','pen drive','bluetooth speaker','speaker','headphone','earbuds','neckband earbuds',
  'gaming headphone','bluetooth headphone','wired headphone','cctv camera','ip camera','security camera',
  'home appliances','electric kettle','blender','digital watch','smartwatches','smart watch','gadgets',
  'attendance machine','air humidifier','power bank','torch light','smart ring','electric trimmer',
  'power charger','wireless charger','cable','rechargeable fan','gimbal','mobile charger','rgb light','desk lamp',
]);

export function requiresAdvance(lines: {category?:string|null; price:number; quantity:number}[]) {
  return lines.some(line => electronics.has(line.category?.trim().toLowerCase() || '') &&
    Number(line.price) > 5000);
}
export const bkashNumber = process.env.NEXT_PUBLIC_BKASH_NUMBER?.trim() || '01XXXXXXXXX';
export const bkashAvailable = /^01[3-9][0-9]{8}$/.test(bkashNumber);
export const advanceMethod = 'bKash delivery advance + COD';
