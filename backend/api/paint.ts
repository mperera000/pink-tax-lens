import type { VercelRequest, VercelResponse } from '@vercel/node';
import { randomUUID } from 'node:crypto';

export const config = { maxDuration: 60 };

// Style is described in plain words; never name or imitate a specific living artist.
const STYLE =
  'expressive gouache still life painting, chunky visible brushstrokes, glossy chrome and glass full of iridescent reflections, ' +
  'small white sparkle highlights, pastel palette dominated by bubblegum pink #FFBAFF with mint green, lilac and butter yellow, ' +
  'soft teal shadows, tight dramatic close-up crop, painterly, no text, no logos, no people';

// Fixed scenes keep this public endpoint from being used as a free image generator.
const SCENES: Record<string, string> = {
  faucet: 'a chrome bathroom faucet over a pink porcelain sink, water running, a pink bar of soap on the ledge',
  twins: 'two nearly identical plastic body wash bottles side by side on a pink sink ledge, one pink bottle and one pale blue bottle',
  coins: 'a pink ceramic soap dish holding a small stack of shiny coins, water droplets around it',
  jar: 'a glass jar on a pink tiled shelf, half full of shiny coins, light glinting through the glass',
  basket: 'a pink wire shopping basket on a glossy store shelf holding a pale blue bottle and a pink bottle, small blank paper price tags hanging from the shelf edge',
  gallery: 'a pink tiled wall hung with small ornate gold picture frames each holding a tiny painting of a bottle, a glass jar of shiny coins on a ledge below',
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const key = process.env.RUNWARE_API_KEY;
  if (!key) return res.status(500).json({ error: 'RUNWARE_API_KEY not set' });

  const { scene, product, model } = (req.body ?? {}) as { scene?: string; product?: string; model?: string };
  let subject: string | undefined;
  if (scene && SCENES[scene]) subject = SCENES[scene];
  else if (product && typeof product === 'string') {
    const clean = product.replace(/[^\p{L}\p{N} .,'&+-]/gu, '').slice(0, 80);
    subject = `a single bottle of ${clean} standing on a pink porcelain sink ledge`;
  }
  if (!subject) return res.status(400).json({ error: `scene must be one of ${Object.keys(SCENES).join(', ')}, or pass product` });

  const allowedModels = ['bfl:flux@3-image-klein', 'bytedance:seedream@5.5'];
  const task = {
    taskType: 'imageInference',
    taskUUID: randomUUID(),
    model: allowedModels.includes(model ?? '') ? model : allowedModels[0],
    positivePrompt: `${subject}. ${STYLE}`,
    width: 768,
    height: 1344,
  };

  const r = await fetch('https://api.runware.ai/v1', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify([task]),
  });
  const json: any = await r.json().catch(() => ({}));
  const out = json?.data?.find((d: any) => d.imageURL);
  if (!r.ok || !out) return res.status(502).json({ error: 'runware failed', status: r.status, errors: json?.errors ?? json });
  res.status(200).json({ imageURL: out.imageURL, model: task.model, cost: out.cost ?? null });
}
