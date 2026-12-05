import { demo } from '../data/demo-results.js';

// Demo safety: saved results keyed by normalized "brand name".
export const keyOf = (brand: string, name: string) => `${brand} ${name}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function cached<T>(section: 'analyze' | 'stores', brand: string, name: string): T | null {
  const table = (demo as any)[section] ?? {};
  return (table[keyOf(brand, name)] as T) ?? null;
}
