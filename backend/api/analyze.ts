import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cached } from '../lib/cache.js';
import { asText, search } from '../lib/context.js';
import { openaiJSON } from '../lib/openai.js';

export const config = { maxDuration: 60 };

type Product = { brand: string; name: string; size: number; unit: string; price: number };
type Found = {
  twin: { found: boolean; brand: string; name: string; size: number; unit: string; price: number; priceFromSource: boolean; url: string };
  herIngredients: string[];
  twinIngredients: string[];
  matchLabel: 'Same formula' | 'Very similar' | 'Different product';
  matchPct: number;
  alternatives: { brand: string; name: string; size: number; unit: string; price: number; matchPct: number }[];
};

const item = {
  type: 'object',
  additionalProperties: false,
  required: ['brand', 'name', 'size', 'unit', 'price', 'matchPct'],
  properties: { brand: { type: 'string' }, name: { type: 'string' }, size: { type: 'number' }, unit: { type: 'string' }, price: { type: 'number' }, matchPct: { type: 'number' } },
};

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['twin', 'herIngredients', 'twinIngredients', 'matchLabel', 'matchPct', 'alternatives'],
  properties: {
    twin: {
      type: 'object',
      additionalProperties: false,
      required: ['found', 'brand', 'name', 'size', 'unit', 'price', 'priceFromSource', 'url'],
      properties: {
        found: { type: 'boolean' },
        brand: { type: 'string' },
        name: { type: 'string' },
        size: { type: 'number' },
        unit: { type: 'string' },
        price: { type: 'number', description: 'Single-unit US price in USD' },
        priceFromSource: { type: 'boolean', description: 'true if the price came from a search result' },
        url: { type: 'string' },
      },
    },
    herIngredients: { type: 'array', items: { type: 'string' }, description: 'Full INCI list in label order, max 15' },
    twinIngredients: { type: 'array', items: { type: 'string' }, description: 'Full INCI list in label order, max 15' },
    matchLabel: { type: 'string', enum: ['Same formula', 'Very similar', 'Different product'] },
    matchPct: { type: 'number', description: '0-100 formula similarity, weighting the first 5 ingredients most' },
    alternatives: { type: 'array', items: item, description: 'Up to 2 cheaper store-brand look-alikes' },
  },
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const p = (req.body ?? {}).product as Product | undefined;
  if (!p?.brand || !p?.name || !p?.size || !p?.price) return res.status(400).json({ error: 'product {brand,name,size,unit,price} required' });

  const hit = cached('analyze', p.brand, p.name);
  if (hit) return res.status(200).json({ ...hit, cached: true });

  try {
    const neutral = p.name.replace(/\b(women'?s?|woman|for her|for women|ladies|female|venus|pink)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    const [herRes, twinRes, altRes] = await Promise.all([
      search(`${p.brand} ${p.name} ${p.size} ${p.unit} ingredients`),
      search(`${p.brand} men ${neutral} price ingredients`),
      search(`store brand compare to ${p.brand} ${p.name} price`),
    ]);

    const f = await openaiJSON<Found>({
      schemaName: 'twin',
      schema,
      system:
        'You find the "pink tax": the same-brand men\'s or unisex twin of a product marketed to women. ' +
        'The twin must be the SAME brand and the SAME product type (body wash to body wash, razor to razor), marketed to men or unisex. ' +
        'Most big brands have a men\'s line (Degree Women -> Degree Men, Dove -> Dove Men+Care, Gillette Venus -> Gillette, Nivea -> Nivea Men, Schick Intuition -> Schick Hydro). ' +
        'Pick the closest men\'s/unisex product of the same type and size class from that line; set twin.found=false ONLY if the brand truly sells no men\'s or unisex version of this product type. ' +
        'Judge the formula separately from whether a twin exists. For antiperspirants the active ingredient and its percentage matter most. ' +
        'Prefer prices that appear in the search results (single unit, not multi-packs; divide pack prices by the count). ' +
        'If no price is in the results, give the typical current US online single-unit price and set priceFromSource=false. ' +
        'Use real ingredient lists as printed on labels; if unsure, give your best known list. ' +
        'The twin must be explicitly marketed to men (or unisex); never return the women\'s product itself or another women\'s product. ' +
        'matchLabel: "Same formula" when the first 5 ingredients are the same; "Very similar" when it does the same job with the same core system ' +
        '(same main surfactants for washes, same active ingredient for antiperspirants, same blade count for razors) even if order, fragrance or minor additives differ; ' +
        '"Different product" only when the core system differs. matchPct reflects that: Same formula 90-100, Very similar 70-89, Different below 70. ' +
        'Alternatives: up to 2 cheaper store-brand (e.g. retailer own-brand) look-alikes.',
      user:
        `Her product: ${p.brand} ${p.name}, ${p.size} ${p.unit}, $${p.price}.\n\n` +
        `Search results about her product:\n${asText(herRes)}\n\n` +
        `Search results for the twin:\n${asText(twinRes)}\n\n` +
        `Search results for store brands:\n${asText(altRes)}`,
    });

    const herPerOz = p.price / p.size;
    const t = f.twin;
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const isHerAgain = /\b(women|woman|for her|venus|ladies)\b/i.test(t.name) || norm(t.name) === norm(neutral) || norm(t.name) === norm(p.name);
    const twin = t.found && !isHerAgain && t.size > 0 && t.price > 0 ? { brand: t.brand, name: t.name, size: t.size, unit: t.unit, price: r2(t.price), perOz: t.price / t.size, url: t.url, priceEstimated: !t.priceFromSource } : null;
    const premiumPerOz = twin ? herPerOz - twin.perOz : 0;
    const premiumPct = twin ? (premiumPerOz / twin.perOz) * 100 : 0;
    const comparable = twin && f.matchLabel !== 'Different product';
    const verdict = !comparable ? 'no_twin' : premiumPerOz > 0 ? 'pink_tax' : 'no_tax';

    res.status(200).json({
      verdict,
      her: { ...p, perOz: herPerOz },
      twin,
      premiumPerOz,
      premiumPct,
      match: { label: f.matchLabel, pct: Math.round(f.matchPct) },
      ingredients: { her: f.herIngredients.slice(0, 15), twin: twin ? f.twinIngredients.slice(0, 15) : [] },
      alternatives: f.alternatives.filter((a) => a.size > 0 && a.price > 0).map((a) => ({ ...a, perOz: a.price / a.size })),
      sources: [...herRes, ...twinRes].slice(0, 6).map((x) => x.url),
    });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
