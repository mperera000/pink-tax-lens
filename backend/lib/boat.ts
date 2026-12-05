// Boat (https://docs.boat.dev/api/v1.md): Linux VMs for agents. We use one short-lived VM per store check to open
// each store page in headless Chrome and read the live price. The key lives only in Vercel (BOAT_API_KEY).
const BASE = 'https://boat.dev/api/v1';

const headers = () => ({ Authorization: `Bearer ${process.env.BOAT_API_KEY}`, 'Content-Type': 'application/json' });
export const boatOn = () => Boolean(process.env.BOAT_API_KEY);

/** POST /sandboxes -> sandbox.id. Small VM that stops itself after 5 minutes even if we never clean up. */
export async function startSandbox(): Promise<string | null> {
  try {
    const r = await fetch(`${BASE}/sandboxes`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ type: 'small', ttlSeconds: 300, name: 'pink-twin-price-check' }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) {
      console.error('boat create', r.status, (await r.text()).slice(0, 300));
      return null;
    }
    const j: any = await r.json();
    return j?.sandbox?.id ?? null;
  } catch (e) {
    console.error('boat create failed', String(e));
    return null;
  }
}

/** POST /sandboxes/{id}/commands, synchronous. The server holds the command while the VM finishes booting. */
export async function run(id: string, command: string, opts: { stdin?: string; env?: Record<string, string>; timeoutSeconds: number }) {
  try {
    const r = await fetch(`${BASE}/sandboxes/${id}/commands`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ command, stdin: opts.stdin, env: opts.env, timeoutSeconds: opts.timeoutSeconds }),
      signal: AbortSignal.timeout((opts.timeoutSeconds + 8) * 1000),
    });
    if (!r.ok) {
      console.error('boat exec', r.status, (await r.text()).slice(0, 300));
      return null;
    }
    const j: any = await r.json();
    return { stdout: String(j.stdout ?? ''), stderr: String(j.stderr ?? ''), exitCode: j.exitCode as number };
  } catch (e) {
    console.error('boat exec failed', String(e));
    return null;
  }
}

/** DELETE /sandboxes/{id} (needs the confirm header). Best effort: the VM also stops itself via ttlSeconds. */
export async function destroy(id: string) {
  try {
    await fetch(`${BASE}/sandboxes/${id}`, {
      method: 'DELETE',
      headers: { ...headers(), 'X-Ascii-Confirm-Delete': id },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    /* ttl cleans up */
  }
}

// Runs inside the Boat VM. Reads a JSON list of URLs on stdin, renders each in headless Chrome,
// and prints the page title, JSON-LD prices and the text around every $ amount.
const CHECK_PY = String.raw`
import json, sys, subprocess, re, html, concurrent.futures as cf
urls = json.load(sys.stdin)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0 Safari/537.36'
def get(u):
    try:
        dom = subprocess.run(['google-chrome-stable', '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
                              '--user-agent=' + UA, '--virtual-time-budget=5000', '--dump-dom', u],
                             capture_output=True, text=True, timeout=16).stdout
    except Exception:
        return {'url': u, 'ok': False, 'title': '', 'ld': [], 'text': ''}
    title = re.search(r'(?is)<title[^>]*>(.*?)</title>', dom)
    ld = re.findall(r'"price"\s*:\s*"?(\d+(?:\.\d+)?)', dom)[:4]
    t = re.sub(r'(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>', ' ', dom)
    t = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', t)))
    snips = [t[max(0, m.start() - 90):m.end() + 40] for m in re.finditer(r'\$\s?\d{1,3}\.\d{2}', t)][:8]
    return {'url': u, 'ok': len(t) > 200, 'title': html.unescape(title.group(1).strip())[:140] if title else '', 'ld': ld, 'text': ' | '.join(snips)[:1500]}
with cf.ThreadPoolExecutor(4) as ex:
    print(json.dumps(list(ex.map(get, urls))))
`;

export type PageCheck = { url: string; ok: boolean; title: string; ld: string[]; text: string };

/** Opens each URL in Chrome inside the Boat VM. Returns [] on any failure so the caller keeps search prices. */
export async function checkPages(id: string, urls: string[]): Promise<PageCheck[]> {
  const out = await run(id, 'python3 -c "$CHECK_PY"', { stdin: JSON.stringify(urls), env: { CHECK_PY }, timeoutSeconds: 28 });
  if (!out || out.exitCode !== 0) {
    if (out) console.error('boat check exit', out.exitCode, out.stderr.slice(0, 300));
    return [];
  }
  try {
    return JSON.parse(out.stdout.trim().split('\n').pop() || '[]');
  } catch {
    return [];
  }
}
