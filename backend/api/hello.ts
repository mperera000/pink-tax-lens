import type { VercelRequest, VercelResponse } from '@vercel/node';

// Reports only WHETHER each key is set, never its value.
const KEYS = ['OPENAI_API_KEY', 'CONTEXT_DEV_API_KEY', 'RUNWARE_API_KEY', 'BOAT_API_KEY'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const env = Object.fromEntries(KEYS.map((k) => [k, Boolean(process.env[k])]));
  let openaiWorks: boolean | undefined;
  let models: string[] | undefined;
  if (req.query?.check === '1' && process.env.OPENAI_API_KEY) {
    // Free call: lists models. Returns only whether the key is accepted.
    const r = await fetch('https://api.openai.com/v1/models', { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } });
    openaiWorks = r.ok;
    if (r.ok) {
      const j: any = await r.json();
      models = (j.data ?? []).map((m: any) => m.id).filter((id: string) => /^gpt-[45]/.test(id)).sort();
    }
  }
  res.status(200).json({ message: 'Hello from Pink Tax Lens 💗', env, openaiWorks, models, time: new Date().toISOString() });
}
