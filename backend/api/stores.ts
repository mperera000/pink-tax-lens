import type { VercelRequest, VercelResponse } from '@vercel/node';
import { cached } from '../lib/cache.js';
import { asText, search } from '../lib/context.js';
import { openaiJSON } from '../lib/openai.js';

export const config = { maxDuration: 60 };

type Twin = { brand: string; name: string; size: number; unit: string };
type Extract = { offers: { store: string; url: string; price: number; count: number; size: number }[] };

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['offers'],
  properties: {
    offers: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['store', 'url', 'price', 'count', 'size'],
        properties: {
          store: { type: 'string', description: 'Retailer name, e.g. Amazon, Walmart.com, Target.com, CVS.com' },
          url: { type: 'string' },
          price: { type: 'number', description: 'Total listed price in USD exactly as shown in the result' },
          count: { type: 'number', description: 'Number of bottles/units in the listing (1 if single)' },
          size: { type: 'number', description: 'Size of ONE unit in the same unit as the product, 0 if not shown' },
        },
      },
    },
  },
};

// Boat (live browser checks) plugs in here once credits arrive; Context.dev search is the source for now.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const t = (req.body ?? {}).twin as Twin | undefined;
  if (!t?.brand || !t?.name || !t?.size) return res.status(400).json({ error: 'twin {brand,name,size,unit} required' });

  const hit = cached<{ stores: unknown[] }>('stores', t.brand, t.name);
  if (hit) return res.status(200).json({ ...hit, cached: true });

  try {
    const q = `${t.brand} ${t.name} ${t.size} ${t.unit}`;
    const [a, b] = await Promise.all([search(`${q} price`), search(`buy ${q} online amazon walmart target`)]);
    const results = [...a, ...b].filter((x, i, all) => all.findIndex((y) => y.url === x.url) === i);
    if (!results.length) return res.status(200).json({ stores: [], source: 'context.dev' });

    const ex = await openaiJSON<Extract>({
      schemaName: 'offers',
      schema,
      system:
        'Extract online store offers for one product from web search results. Only include a result if it is a retailer product page for this product ' +
        '(or a very close size variant) AND its text shows a price. Never guess a price. One offer per retailer (the cheapest per unit). Skip reviews, blogs and coupons.',
      user: `Product: ${q}\n\nSearch results:\n${asText(results)}`,
    });

    const stores = ex.offers
      .filter((o) => o.price > 0 && /^https?:\/\//.test(o.url))
      .map((o) => {
        const count = o.count > 0 ? o.count : 1;
        const size = o.size > 0 ? o.size : t.size;
        const price = o.price / count;
        return { store: o.store, url: o.url, price: Math.round(price * 100) / 100, perOz: price / size };
      })
      .sort((x, y) => x.perOz - y.perOz)
      .slice(0, 4);

    res.status(200).json({ stores, source: 'context.dev' });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
