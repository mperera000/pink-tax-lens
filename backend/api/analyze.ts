import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cached } from '../lib/cache.js';
import { asText, search } from '../lib/context.js';
import { openaiJSON } from '../lib/openai.js';

export const config = { maxDuration: 60 };

type Product = { brand: string; name: string; size: number; unit: string; price: number };

/* ── Pass 1: what kind of product is this, and what makes something its twin? ── */
type Plan = { category: 'medicine' | 'personal_care' | 'tool' | 'other'; keyFacts: string; twinRule: string; queries: string[] };
const planSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['category', 'keyFacts', 'twinRule', 'queries'],
  properties: {
    category: { type: 'string', enum: ['medicine', 'personal_care', 'tool', 'other'] },
    keyFacts: { type: 'string', description: 'The facts that define an equivalent, e.g. "clotrimazole 1% topical cream, antifungal" or "5-blade cartridge razor"' },
    twinRule: { type: 'string', description: 'One sentence: what a twin must share with this product' },
    queries: { type: 'array', items: { type: 'string' }, description: '3 web searches that would find the best non-women-marketed twin and its price' },
  },
};

/* ── Pass 3: pick the twin and explain it ── */
type Pick = {
  twin: { found: boolean; brand: string; name: string; size: number; price: number; priceFromSource: boolean; url: string };
  twinType: 'Same medicine' | 'Same formula' | 'Same specs';
  whyTwin: string[];
  differences: string[];
  caution: string;
  herIngredients: string[];
  twinIngredients: string[];
  matchLabel: 'Same formula' | 'Very similar' | 'Different product';
  matchPct: number;
  alternatives: { brand: string; name: string; size: number; price: number; matchPct: number }[];
};
const alt = {
  type: 'object',
  additionalProperties: false,
  required: ['brand', 'name', 'size', 'price', 'matchPct'],
  properties: { brand: { type: 'string' }, name: { type: 'string' }, size: { type: 'number' }, price: { type: 'number' }, matchPct: { type: 'number' } },
};
const pickSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['twin', 'twinType', 'whyTwin', 'differences', 'caution', 'herIngredients', 'twinIngredients', 'matchLabel', 'matchPct', 'alternatives'],
  properties: {
    twin: {
      type: 'object',
      additionalProperties: false,
      required: ['found', 'brand', 'name', 'size', 'price', 'priceFromSource', 'url'],
      properties: {
        found: { type: 'boolean' },
        brand: { type: 'string' },
        name: { type: 'string' },
        size: { type: 'number', description: 'Size in the SAME unit as her product (convert if needed)' },
        price: { type: 'number', description: 'Single-package US price in USD' },
        priceFromSource: { type: 'boolean' },
        url: { type: 'string' },
      },
    },
    twinType: { type: 'string', enum: ['Same medicine', 'Same formula', 'Same specs'] },
    whyTwin: { type: 'array', items: { type: 'string' }, description: '1-3 short reasons they are equivalent, plain language' },
    differences: { type: 'array', items: { type: 'string' }, description: '0-3 real differences (applicator, scent, labeled use, count)' },
    caution: { type: 'string', description: 'Safety note when swapping is not simply fine (e.g. different labeled use for a medicine); empty string if none' },
    herIngredients: { type: 'array', items: { type: 'string' }, description: 'Label order, actives first for medicines, max 15' },
    twinIngredients: { type: 'array', items: { type: 'string' }, description: 'Label order, actives first for medicines, max 15' },
    matchLabel: { type: 'string', enum: ['Same formula', 'Very similar', 'Different product'] },
    matchPct: { type: 'number' },
    alternatives: { type: 'array', items: alt, description: 'Up to 2 cheaper store-brand or generic equivalents, sizes in her unit' },
  },
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const p = (req.body ?? {}).product as Product | undefined;
  if (!p?.brand || !p?.name || !p?.size || !p?.price) return res.status(400).json({ error: 'product {brand,name,size,unit,price} required' });

  const hit = cached('analyze', p.brand, p.name);
  if (hit) return res.status(200).json({ ...hit, cached: true });

  const her = `${p.brand} ${p.name}, ${p.size} ${p.unit}, $${p.price}`;
  try {
    const plan = await openaiJSON<Plan>({
      schemaName: 'plan',
      schema: planSchema,
      system:
        'You help find the "pink tax": a product marketed to women that costs more than an equivalent not marketed to women. ' +
        'Decide what an honest equivalent ("twin") is for this product:\n' +
        '- medicine (OTC drugs, creams, pain relievers): same active ingredient(s), same strength and similar form; ANY brand or generic not marketed to women; the twin is the CHEAPEST such equivalent, and store-brand generics (Equate, Up&Up, CVS Health, Walgreens, Amazon Basic Care) count (e.g. Midol Liquid Gels ibuprofen 200 mg -> store-brand ibuprofen 200 mg liquid-filled capsules; Gyne-Lotrimin clotrimazole 1% -> generic clotrimazole 1%). Never another product marketed for periods or to women (e.g. Pamprin, Midol).\n' +
        '- personal_care (washes, deodorant, lotion, shaving cream): prefer the same brand\'s men\'s or unisex line with the same core formula; otherwise another brand\'s men\'s/unisex equivalent.\n' +
        '- tool (razors, brushes): same specs (blade count, features), men\'s or unisex.\n' +
        'Write 3 web searches that would surface that twin and its US price (for medicine, include one for the store-brand generic, e.g. "Equate ibuprofen 200 mg liquid gels 20 count price"), plus her product\'s ingredients.',
      user: her,
    });

    const queries = [...plan.queries.slice(0, 3), `${p.brand} ${p.name} ingredients active ingredient`];
    const results = await Promise.all(queries.map((q) => search(q)));
    const evidence = queries.map((q, i) => `Search: ${q}\n${asText(results[i].slice(0, 5))}`).join('\n\n---\n\n');

    const f = await openaiJSON<Pick>({
      schemaName: 'twin',
      schema: pickSchema,
      system:
        `Category: ${plan.category}. Key facts: ${plan.keyFacts}. Twin rule: ${plan.twinRule}\n` +
        'Pick the single best twin that is NOT marketed to women and follows the twin rule. Never return the same product or another product marketed to women or for periods (e.g. Pamprin). ' +
        'For medicine, pick the cheapest equivalent with a price in the results, store-brand generics included; name a big brand (e.g. Advil) in alternatives instead. ' +
        'Twin price: Use the REGULAR everyday shelf price at a major US retailer (Walmart, Target, CVS, Walgreens, Amazon), never a sale, clearance, coupon, subscribe-and-save or multi-buy price. Compare like with like: if her price is from one of those retailers, use the twin\'s regular price at the SAME retailer when the results show it. ' +
        'Prefer prices that appear in the search results (single package; divide multi-packs). If none, use the typical regular US price and set priceFromSource=false. ' +
        'twinType: "Same medicine" for drugs with the same active ingredient and strength, "Same formula" for cosmetics, "Same specs" for tools. ' +
        'matchLabel: "Same formula" when actives/core ingredients and strength are identical; "Very similar" when the core is the same but inactive ingredients, scent or format differ; ' +
        '"Different product" when the core differs. matchPct: Same 90-100, Very similar 70-89, Different <70. ' +
        'whyTwin: concrete shared facts (e.g. "Both are clotrimazole 1% cream"). differences: honest differences (applicator, labeled use, treatment length, scent). ' +
        'caution: for medicines whose labeled use differs (e.g. vaginal vs skin), say to check with a pharmacist before swapping; otherwise empty. ' +
        'Twin size must be in the SAME unit as her product.',
      user: `Her product: ${her}\n\n${evidence}`,
    });

    const herPer = p.price / p.size;
    const t = f.twin;
    const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const same = norm(`${t.brand} ${t.name}`) === norm(`${p.brand} ${p.name}`);
    const twin = t.found && !same && t.size > 0 && t.price > 0
      ? { brand: t.brand, name: t.name, size: t.size, unit: p.unit, price: r2(t.price), perOz: t.price / t.size, url: t.url, priceEstimated: !t.priceFromSource }
      : null;
    const premiumPerOz = twin ? herPer - twin.perOz : 0;
    const premiumPct = twin ? (premiumPerOz / twin.perOz) * 100 : 0;
    const comparable = twin && f.matchLabel !== 'Different product';
    const verdict = !comparable ? 'no_twin' : premiumPerOz > 0 ? 'pink_tax' : 'no_tax';

    res.status(200).json({
      verdict,
      category: plan.category,
      twinType: f.twinType,
      whyTwin: f.whyTwin.slice(0, 3),
      differences: f.differences.slice(0, 3),
      caution: f.caution,
      her: { ...p, perOz: herPer },
      twin,
      premiumPerOz,
      premiumPct,
      match: { label: f.matchLabel, pct: Math.round(f.matchPct) },
      ingredients: { her: f.herIngredients.slice(0, 15), twin: twin ? f.twinIngredients.slice(0, 15) : [] },
      alternatives: f.alternatives.filter((a) => a.size > 0 && a.price > 0).map((a) => ({ ...a, unit: p.unit, perOz: a.price / a.size })),
      sources: results.flat().slice(0, 8).map((x) => x.url),
    });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
