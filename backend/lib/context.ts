// Context.dev web search. Uses the API key when set, else the keyless (rate-limited) tier.
export type SearchResult = { url: string; title: string; description: string };

export async function search(query: string, timeoutMs = 15000): Promise<SearchResult[]> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (process.env.CONTEXT_DEV_API_KEY) headers.Authorization = `Bearer ${process.env.CONTEXT_DEV_API_KEY}`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch('https://api.context.dev/v1/web/search', { method: 'POST', headers, body: JSON.stringify({ query }), signal: ctrl.signal });
    if (!r.ok) return [];
    const j: any = await r.json();
    return (j.results ?? []).map((x: any) => ({ url: x.url, title: x.title, description: x.description ?? '' }));
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

export const asText = (rs: SearchResult[]) => rs.map((x, i) => `[${i + 1}] ${x.title}\n${x.url}\n${x.description}`).join('\n\n');
