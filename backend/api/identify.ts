import type { VercelRequest, VercelResponse } from '@vercel/node';
import { openaiJSON } from '../lib/openai.js';

export const config = { maxDuration: 60 };

type Out = { brand: string; name: string; size: number; unit: string; price: number | null; priceSource: 'shelf_tag' | 'none'; confidence: number };

const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['brand', 'name', 'size', 'unit', 'price', 'priceSource', 'confidence'],
  properties: {
    brand: { type: 'string', description: 'Brand only, e.g. "Dove"' },
    name: { type: 'string', description: 'Product name without the brand, e.g. "Deep Moisture Body Wash"' },
    size: { type: 'number', description: 'Net size as a number; 0 if not visible' },
    unit: { type: 'string', enum: ['fl oz', 'oz', 'ct', 'ml', 'g'] },
    price: { type: ['number', 'null'], description: 'Shelf tag price in USD if a tag is visible, else null' },
    priceSource: { type: 'string', enum: ['shelf_tag', 'none'] },
    confidence: { type: 'number', description: '0 to 1, how sure you are of brand, name and size' },
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const image = (req.body ?? {}).image as string | undefined;
  if (!image || image.length < 100) return res.status(400).json({ error: 'image (base64 jpeg) required' });
  const url = image.startsWith('data:') ? image : `data:image/jpeg;base64,${image}`;
  try {
    const out = await openaiJSON<Out>({
      schemaName: 'product',
      schema,
      system:
        'You read photos of personal-care products and their store shelf tags. Return the brand, product name, net size and the shelf tag price. ' +
        'Convert ml to fl oz and g to oz when the package shows both; otherwise keep the unit shown. Never invent a price: use null when no tag is readable.',
      user: [
        { type: 'text', text: 'Identify this product and read its shelf tag.' },
        { type: 'image_url', image_url: { url } },
      ],
    });
    res.status(200).json({ ...out, price: out.price ?? 0 });
  } catch (e) {
    res.status(502).json({ error: String(e) });
  }
}
