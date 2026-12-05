export type Product = {
  brand: string;
  name: string;
  size: number; // in ounces (fl oz or oz)
  unit: string;
  price: number;
  priceSource?: 'shelf_tag' | 'typed' | 'estimate' | 'link' | 'search' | 'none';
  confidence?: number;
};

export type Item = Product & { perOz: number; priceEstimated?: boolean; url?: string };

export type MatchLabel = 'Same formula' | 'Very similar' | 'Different product';

export type Analysis = {
  verdict: 'pink_tax' | 'no_tax' | 'no_twin';
  her: Item;
  twin: Item | null;
  premiumPerOz: number; // her perOz - twin perOz
  premiumPct: number; // premiumPerOz / twin perOz * 100
  match: { label: MatchLabel; pct: number };
  ingredients: { her: string[]; twin: string[] };
  alternatives: (Item & { matchPct: number })[];
  category?: 'medicine' | 'personal_care' | 'tool' | 'other';
  twinType?: 'Same medicine' | 'Same formula' | 'Same specs';
  whyTwin?: string[];
  differences?: string[];
  caution?: string;
};

export type Store = { store: string; price: number; perOz: number; url: string; live?: boolean };

export type HistoryEntry = {
  id: string;
  date: string; // ISO
  product: string;
  verdict: Analysis['verdict'];
  premiumPct: number;
  saved: number; // dollars per bottle added when the user switched, else 0
};
