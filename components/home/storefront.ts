export const labels = {
  flash: 'Flash sale',
  arrivals: 'New arrivals',
  trending: 'Trending this month',
  recommended: 'Recommended for you',
  best: 'Best sellers',
  featured: 'Featured products',
};
export type Section = keyof typeof labels;
export const sections = Object.keys(labels) as Section[];
export function sectionOrder(order: unknown): Section[] {
  const known = Array.isArray(order) ? order.filter(k => sections.includes(k)) : [];
  return Array.from(new Set([...known, ...sections]));
}
export type Snapshot = {
  sections?: Section[];
  hidden?: Section[];
  brands?: string[];
  trending?: any[];
  ends?: string;
  deals?: any[];
};
