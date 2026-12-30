type ProductCopy = {
  name: string;
  color_name?: string | null;
  price?: number | null;
  base_price?: number | null;
  description?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
};

const clean = (s?: string | null) => (s || '').replace(/<[^>]*>/g, ' ')
  .replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

function clip(value: string, max: number) {
  const short = value.length <= max ? value : value.slice(0, max + 1).replace(/\s+\S*$/, '').slice(0, max);
  return short.replace(/\s+(?:with|and|for|&|the)$/i, '').replace(/[\s,;:|—–-]+$/, '').replace(/\s+\([^)]*$/, '');
}

// Keep model numbers and product types intact in compact search results.
const shortNames: Record<string, string> = {
  'RECCI RPB-P35 Mars Series 10000mAh 22.5W Fast Charging Power Bank': 'RECCI RPB-P35 Mars 10000mAh 22.5W Power Bank',
  'Udfine Watch GS 1.38″ HD Display Bluetooth Calling Alexa with GPS Smartwatch Double straps Desert Yellow Color': 'Udfine Watch GS GPS Smartwatch – Desert Yellow',
  'Joyroom JR-W030 20W 6000mAh Magnetic Wireless Power Bank with Ring Holder': 'Joyroom JR-W030 20W 6000mAh Magnetic Power Bank',
  'Kiam Electric Kettle BL002 Automatically turns Off – Automatic Over Heat Protection (1.8 L)': 'Kiam BL002 1.8L Electric Kettle with Auto Shut-Off',
  'Valdus VG54 Pro 4G LTE SIM Android Smart Watch with AMOLED Display, Camera, GPS & Calling Support': 'Valdus VG54 Pro 4G LTE Android Smartwatch with GPS',
  'Baseus Comet Series 22.5W 20000mAh Dual Cable Digital Display Power Bank': 'Baseus Comet 20000mAh 22.5W Dual Cable Power Bank',
  'Q2027 V380 Pro WiFi PTZ Camera – Two Way Audio and Night Vision, Motion Detection': 'Q2027 V380 Pro WiFi PTZ Camera with Night Vision',
  'SC05 Smart V380 4G + LAN PTZ Security Camera – Two Way Audio & Mobile App Monitoring': 'SC05 V380 4G + LAN PTZ Security Camera',
  'Titan Karishma Zing Quartz 1648SM01 Analog Green Dial Stainless Steel Strap Watch for Men': 'Titan Karishma Zing 1648SM01 Green Dial Quartz Watch',
  'GearUP WM30 Transparent Crystal 2.4G + Bluetooth Magnetic Wireless Mouse- Gray Color': 'GearUP WM30 Bluetooth & 2.4G Wireless Mouse – Gray',
  'Hoco HC9 Dazzling Pulse sports Portable Bluetooth Loudspeaker – Black Color': 'Hoco HC9 Dazzling Pulse Bluetooth Speaker – Black',
  'Mini Neck Portable Hanging Rechargeable Air Cooler Summer Sport Fan': 'Portable Rechargeable Neck Fan',
  'iPhone Wireless Magnetic Power Bank- 20W 10000mAh (USAMS US-CD184)': 'USAMS US-CD184 20W 10000mAh Magnetic Power Bank for iPhone',
  'WiWu SW01 Ultra Bluetooth Calling Smart Watch (IP68, Sports Modes, 2.1″ HD IPS)': 'WiWu SW01 Ultra IP68 Bluetooth Calling Smartwatch',
  'Jmary MW-15 Dual Wireless Microphone: The Ultimate Solution for Crystal Clear Audio': 'Jmary MW-15 Dual Wireless Microphone',
  'Anker 100W Smart Display Fast Charger Lite (B121B) – Chinese Version': 'Anker B121B 100W Smart Display Charger – Chinese Version',
  'Anker Tws Wairless AC-100 Buds Pro': 'Anker AC-100 Buds Pro TWS Wireless Earbuds',
  '100% Water proof High quality Rain Coat With Pant': 'Waterproof Raincoat with Pants',
  'Foldable Powerful Winds Turbo Fan - Multy Color': 'Foldable Turbo Fan – Multicolor',
  'WS-S9 MAX Smartwatch with AMOLED Display and 2 Strap': 'WS-S9 MAX AMOLED Smartwatch with Two Straps',
};

const buyingGuides: [RegExp, string][] = [
  [/power ?bank/i, 'Compare battery capacity, charging speeds and ports.'],
  [/earbud|earphone|neckband|buds/i, 'Check the fit, battery life and connection options.'],
  [/watch/i, 'Explore the dial, strap and functions before you buy.'],
  [/camera|CCTV/i, 'Review image quality, connectivity and setup details.'],
  [/trimmer|clipper/i, 'Check blade details and included grooming accessories.'],
  [/microphone/i, 'Review connections and recording specifications.'],
  [/cargo pant|raincoat/i, 'Check sizing and garment details before ordering.'],
  [/charger/i, 'Check charging output and device compatibility.'],
];

export function productCopy(p: ProductCopy) {
  const color = clean(p.color_name).replace(/ color$/i, '').replace(/^orenge$/i, 'Orange');
  let name = clean(p.name).replace(/[\s—–-]*price in (bangladesh|bd)$/i, '');
  const curated = Object.prototype.hasOwnProperty.call(shortNames, name);
  if (curated) name = shortNames[name];
  if (color) name = name.replace(/\s+[–—-]\s+\w+ color$/i, '');
  const variant = color && !name.toLowerCase().endsWith(' ' + color.toLowerCase()) ? ' – ' + color : '';
  const titleBase = clip(name, Math.max(28, 62 - variant.length)) + variant;
  const title = titleBase + (titleBase.length <= 41 ? ' Price in Bangladesh' : titleBase.length <= 51 ? ' | Spraxe' : '');
  const price = Number(p.price ?? p.base_price);
  const lead = titleBase + (price > 0 ? ' for ৳' + price.toLocaleString('en-US') : '') + ' at Spraxe Bangladesh.';
  const fact = clean(p.description).split(/(?<=[.!?])\s+/).find(sentence =>
    sentence.length >= 32 && sentence.length + lead.length < 155 &&
    /^(?:features |compatibility:|battery capacity:|supports |equipped with |built-in |powered by )/i.test(sentence) &&
    /[.!?]$/.test(sentence) && !/price|arrival|delivery|warranty|https?:|[|&]/i.test(sentence));
  const guide = buyingGuides.find(([pattern]) => pattern.test(name))?.[1];
  const description = lead + ' ' + (fact || guide || 'See photos, product details and current availability.');
  const custom = clean(p.seo_title);
  const summary = clean(p.seo_description);
  const hasColor = (s: string) => !color || s.toLowerCase().includes(color.toLowerCase());
  return {
    title: custom && hasColor(custom) && !/price in (bd|bangladesh)$|[–—-]$|dual cable digital$/i.test(custom) ? custom : title,
    description: summary.length >= 65 && summary.length < 159 && /[.!?]$/.test(summary) && hasColor(summary) &&
      !/best price|unbeatable|new arrival|price in bangladesh.*bangladesh/i.test(summary) ? summary : description,
  };
}
