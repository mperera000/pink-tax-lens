import type { VercelRequest, VercelResponse } from '@vercel/node';

// Reports only WHETHER each key is set, never its value.
const KEYS = ['OPENAI_API_KEY', 'CONTEXT_DEV_API_KEY', 'RUNWARE_API_KEY', 'BOAT_API_KEY'];

export default function handler(_req: VercelRequest, res: VercelResponse) {
  const env = Object.fromEntries(KEYS.map((k) => [k, Boolean(process.env[k])]));
  res.status(200).json({ message: 'Hello from Pink Tax Lens 💗', env, time: new Date().toISOString() });
}
