import type { VercelRequest, VercelResponse } from '@vercel/node';
import { boatOn, checkPages, destroy, startSandbox } from '../lib/boat.js';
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
          count: { type: 'number', description: 'Number of PACKAGES bundled in the listing (a multi-pack of 3 bottles = 3). A single pack of 4 razors is 1, not 4. Default 1.' },
          size: { type: 'number', description: 'Size of ONE unit in the same unit as the product, 0 if not shown' },
        },
      },
    },
  },
};

type Verify = { checks: { url: string; price: number | null; count: number }[] };
const verifySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['checks'],
  properties: {
    checks: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['url', 'price', 'count'],
        properties: {
          url: { type: 'string' },
          price: { type: ['number', 'null'], description: 'Current selling price in USD shown on the live page for this product; null if the page is blocked, unrelated or shows no price' },
          count: { type: 'number', description: 'Number of PACKAGES bundled in that listing (a single pack of 4 razors is 1). Default 1.' },
        },
      },
    },
  },
};

// Context.dev finds candidate store pages; Boat then opens each page in headless Chrome on a short-lived VM
// to read the live price. If Boat is off or slow, the search prices stand (marked live: false).
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const t = (req.body ?? {}).twin as Twin | undefined;
  if (!t?.brand || !t?.name || !t?.size) return res.status(400).json({ error: 'twin {brand,name,size,unit} required' });

  const hit = cached<{ stores: unknown[] }>('stores', t.brand, t.name);
  if (hit) return res.status(200).json({ ...hit, cached: true });

  // Boot the Boat VM while Context.dev searches, so the boot overlaps the search.
  const vm = boatOn() ? startSandbox() : Promise.resolve(null);
  try {
    const q = `${t.brand} ${t.name} ${t.size} ${t.unit}`;
    const [a, b] = await Promise.all([search(`${q} price`), search(`buy ${q} online amazon walmart target`)]);
    const results = [...a, ...b].filter((x, i, all) => all.findIndex((y) => y.url === x.url) === i);
    if (!results.length) return res.status(200).json({ stores: [], source: 'context.dev' });
    const t0 = Date.now();

    const ex = await openaiJSON<Extract>({
      schemaName: 'offers',
      schema,
      system:
        'Extract online store offers for one product from web search results. Only include a result if it is a retailer product page for this product ' +
        '(or a very close size variant) AND its text shows a price. Never guess a price. One offer per retailer (the cheapest per unit). Skip reviews, blogs and coupons.',
      user: `Product: ${q}\n\nSearch results:\n${asText(results)}`,
    });

    const offers = ex.offers.filter((o) => o.price > 0 && /^https?:\/\//.test(o.url)).slice(0, 5);

    // Live check on Boat.
    const live = new Map<string, { price: number; count: number }>();
    let pagesOpened = 0;
    const id = await vm;
    if (id && offers.length) {
      const pages = (await checkPages(id, offers.map((o) => o.url))).filter((p) => p.ok && (p.text || p.ld.length));
      pagesOpened = pages.length;
      console.log('boat pages', pages.length, 'of', offers.length, 'in', Date.now() - t0, 'ms');
      if (pages.length) {
        const v = await openaiJSON<Verify>({
          schemaName: 'live_prices',
          schema: verifySchema,
          system:
            'You get text captured from live store product pages (title, JSON-LD prices, and text around $ amounts). For each page, return the current price ' +
            'of the product named below as sold on that page. Only use a number that appears in the page text; null if blocked, unrelated or unclear.',
          user: `Product: ${q}\n\n${pages.map((p) => `URL: ${p.url}\nTITLE: ${p.title}\nJSON-LD prices: ${p.ld.join(', ')}\nTEXT: ${p.text}`).join('\n\n')}`,
        });
        for (const c of v.checks) if (c.price && c.price > 0) live.set(c.url, { price: c.price, count: c.count > 0 ? c.count : 1 });
      }
    }

    const stores = offers
      .map((o) => {
        const l = live.get(o.url);
        const count = l ? l.count : o.count > 0 ? o.count : 1;
        const size = o.size > 0 ? o.size : t.size;
        const price = (l ? l.price : o.price) / count;
        return { store: o.store, url: o.url, price: Math.round(price * 100) / 100, perOz: price / size, live: Boolean(l) };
      })
      .sort((x, y) => x.perOz - y.perOz)
      .slice(0, 4);

    res.status(200).json({ stores, source: id ? 'boat+context.dev' : 'context.dev', liveChecked: live.size, pagesOpened, boatVm: Boolean(id) });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  } finally {
    const id = await vm;
    if (id) await destroy(id);
  }
}
