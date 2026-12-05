import type { VercelRequest, VercelResponse } from '@vercel/node';
import { asText, scrape, search } from '../lib/context.js';
import { openaiJSON } from '../lib/openai.js';

export const config = { maxDuration: 60 };

type Out = { brand: string; name: string; size: number; unit: string; price: number | null; typicalPrice: number; priceFromSource: boolean; confidence: number };

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['brand', 'name', 'size', 'unit', 'price', 'typicalPrice', 'priceFromSource', 'confidence'],
  properties: {
    brand: { type: 'string' },
    name: { type: 'string', description: 'Product name without the brand' },
    size: { type: 'number', description: 'Size of ONE unit; 0 if unknown' },
    unit: { type: 'string', enum: ['fl oz', 'oz', 'ct', 'ml', 'g'] },
    price: { type: ['number', 'null'], description: 'Price of ONE unit in USD (divide multi-packs); null if none shown' },
    typicalPrice: { type: 'number', description: 'Your best estimate of the typical current US single-package price in USD, always filled' },
    priceFromSource: { type: 'boolean' },
    confidence: { type: 'number' },
  },
};

/** POST { query } where query is a product name or a product page URL -> prefilled product. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const query = String((req.body ?? {}).query ?? '').trim().slice(0, 500);
  if (query.length < 3) return res.status(400).json({ error: 'query required' });

  const isUrl = /^https?:\/\/\S+$/i.test(query);
  try {
    let source = isUrl ? await scrape(query) : asText(await search(`${query} price size`));
    // Never dead-end: if Context.dev is rate-limited or the page blocks scraping, identify from the words
    // (or the URL slug) alone and use a typical price, which the app marks for the user to check.
    if (!source && !isUrl) source = asText(await search(query));
    if (!source) source = '(No web results available. Identify the product from the user\'s words or the URL path; price must be null.)';
    const out = await openaiJSON<Out>({
      schemaName: 'product',
      schema,
      system:
        'Identify one personal-care product from the text and return its brand, name, size and single-unit US price. ' +
        'If the user typed a brand, KEEP that exact brand and product line; never swap in a different brand from the results (e.g. Midol must stay Midol, not Motrin or Advil). Only use a price shown for that brand. ' +
        (isUrl ? 'The text is the product page itself.' : 'The text is web search results; pick the product that best matches the user\'s words, preferring the most common single-unit size. ') +
        'For count items (razors, pads) size is the count in one pack and price is that pack\'s price. Only use a price that appears in the text; otherwise null. Convert ml to fl oz only if the page shows fl oz. ' +
        'Use the REGULAR everyday shelf price at a major US retailer (Walmart, Target, CVS, Walgreens, Amazon), never a sale, clearance, coupon, subscribe-and-save or multi-buy price. typicalPrice is that regular price too.',
      user: `User typed: ${query}\n\n${source}`,
    });
    const found = out.price != null && out.price > 0;
    res.status(200).json({ brand: out.brand, name: out.name, size: out.size, unit: out.unit, price: found ? out.price : out.typicalPrice, priceSource: found ? (isUrl ? 'link' : 'search') : 'estimate', confidence: out.confidence });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
