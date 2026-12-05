import type { Analysis, Product, Store } from './types';

// Placeholder data until /api/identify and /api/analyze are wired in.
// Lumen is a made-up brand; prices are sample values.
export const sampleProduct: Product = {
  brand: 'Lumen',
  name: 'Petal Soft Body Wash',
  size: 16,
  unit: 'fl oz',
  price: 10.99,
  priceSource: 'shelf_tag',
  confidence: 0.92,
};

export const sampleAnalysis: Analysis = {
  verdict: 'pink_tax',
  her: { ...sampleProduct, perOz: 10.99 / 16 },
  twin: { brand: 'Lumen', name: 'Active Body Wash', size: 18, unit: 'fl oz', price: 7.99, perOz: 7.99 / 18 },
  premiumPerOz: 10.99 / 16 - 7.99 / 18,
  premiumPct: ((10.99 / 16 - 7.99 / 18) / (7.99 / 18)) * 100,
  match: { label: 'Very similar', pct: 92 },
  ingredients: {
    her: ['Water', 'Sodium Laureth Sulfate', 'Cocamidopropyl Betaine', 'Glycerin', 'Sodium Chloride', 'Fragrance', 'Red 33'],
    twin: ['Water', 'Sodium Laureth Sulfate', 'Cocamidopropyl Betaine', 'Glycerin', 'Sodium Chloride', 'Fragrance', 'Menthol'],
  },
  alternatives: [
    { brand: 'Store brand', name: 'Daily Body Wash', size: 18, unit: 'fl oz', price: 4.29, perOz: 4.29 / 18, matchPct: 88 },
  ],
};

export const sampleStores: Store[] = [
  { store: 'Amazon', price: 7.49, perOz: 7.49 / 18, url: 'https://www.amazon.com/' },
  { store: 'Walmart.com', price: 7.79, perOz: 7.79 / 18, url: 'https://www.walmart.com/' },
  { store: 'Target.com', price: 7.99, perOz: 7.99 / 18, url: 'https://www.target.com/' },
];
