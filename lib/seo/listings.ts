type Query = Record<string, string | string[] | undefined>;

export function listingMeta(path: string, query: Query) {
  const page = typeof query.page === 'string' ? Math.floor(Number(query.page)) : 1;
  const filtered = ['search','price','sort','stock','featured','suppliers','tags','per','category']
    .some(key => !!query[key]);
  const paged = !filtered && Number.isSafeInteger(page) && page > 1;
  return {
    canonical: paged ? path + '?page=' + page : path,
    suffix: paged ? ' – Page ' + page : '',
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export function categoryCopy(name: string, parent?: string, title?: string | null, description?: string | null) {
  const label = [parent, name].filter(Boolean).map(n => n!.trim()).join(' – ');
  const custom = title?.trim();
  const specific = (text?: string | null) => !parent || text?.toLowerCase().includes(parent.toLowerCase());
  const heading = custom && specific(custom) && !/best price/i.test(custom) ? custom : label;
  return {
    title: /bangladesh|spraxe/i.test(heading) ? heading : heading + ' | Spraxe Bangladesh',
    description: (specific(description) && description?.trim()) ||
      `Shop ${label} in Bangladesh at Spraxe. Compare current prices, product details and availability.`,
  };
}
