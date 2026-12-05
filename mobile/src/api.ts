import { API_URL } from './config';
import { sampleAnalysis, sampleProduct, sampleStores } from './sample';
import type { Analysis, Product, Store } from './types';

async function post<T>(path: string, body: unknown, timeoutMs = 45000): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error(`${path} ${r.status}`);
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

// Each call falls back to sample data so the demo never dead-ends.
export async function identify(base64: string): Promise<Product> {
  try {
    return await post<Product>('/api/identify', { image: base64 });
  } catch (e) {
    console.warn('identify fallback', e);
    return sampleProduct;
  }
}

export async function lookup(query: string): Promise<Product | null> {
  try {
    return await post<Product>('/api/lookup', { query });
  } catch (e) {
    console.warn('lookup failed', e);
    return null;
  }
}

export async function analyze(product: Product): Promise<Analysis> {
  try {
    return await post<Analysis>('/api/analyze', { product });
  } catch (e) {
    console.warn('analyze fallback', e);
    return sampleAnalysis;
  }
}

export async function stores(a: Analysis): Promise<Store[]> {
  try {
    const r = await post<{ stores: Store[] }>('/api/stores', { twin: a.twin }, 58000);
    return r.stores.length ? r.stores : sampleStores;
  } catch (e) {
    console.warn('stores fallback', e);
    return sampleStores;
  }
}

export async function shareCard(a: Analysis): Promise<string | null> {
  try {
    const r = await post<{ imageURL: string }>('/api/paint', { product: `${a.her.brand} ${a.her.name}` }, 60000);
    return r.imageURL;
  } catch (e) {
    console.warn('paint fallback', e);
    return null;
  }
}
