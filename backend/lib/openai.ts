// Minimal OpenAI Chat Completions call that returns parsed JSON matching a schema.
export const MODEL = process.env.OPENAI_MODEL || 'gpt-5.4-mini';

export async function openaiJSON<T>(opts: {
  system: string;
  user: any; // string or content parts
  schemaName: string;
  schema: Record<string, unknown>;
  model?: string;
}): Promise<T> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY not set');
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model || MODEL,
      messages: [
        { role: 'system', content: opts.system },
        { role: 'user', content: opts.user },
      ],
      response_format: { type: 'json_schema', json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
    }),
  });
  const j: any = await r.json();
  if (!r.ok) throw new Error(`openai ${r.status}: ${j?.error?.message ?? 'error'}`);
  return JSON.parse(j.choices[0].message.content) as T;
}
