import { MARKET_PRICE_SOURCES } from '../src/config/sources';

export const config = {
  runtime: 'edge',
};

type MarketItem = {
  name: string;
  price_ngn: number;
  pack_size_kg: number | null;
};

type MarketResponse = {
  crop: string;
  referencePricePerKgNgn: number | null;
  sourceCount: number;
  discarded: number;
  sources: Array<{ url: string; itemsUsed: number }>;
  fetchedAt: string;
  mode: 'live' | 'cached' | 'fixture' | 'insufficient';
};

const cache = new Map<string, { value: MarketResponse; expiresAt: number }>();
const limits = new Map<string, { count: number; resetAt: number }>();

function getEnv(): { FIRECRAWL_API_KEY?: string } {
  const runtime = globalThis as unknown as { process?: { env?: { FIRECRAWL_API_KEY?: string } } };
  return runtime.process?.env ?? {};
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });
}

function checkLimit(request: Request): boolean {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  const entry = limits.get(ip);
  if (!entry || entry.resetAt <= now) {
    limits.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 20) return false;
  entry.count += 1;
  return true;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function medianAbsoluteDeviation(values: number[]): { result: number | null; discarded: number } {
  if (values.length < 3) return { result: null, discarded: 0 };
  const reference = median(values);
  const deviations = values.map((value) => Math.abs(value - reference));
  const mad = median(deviations);
  const threshold = 2 * mad;
  const kept = threshold === 0
    ? values
    : values.filter((value) => Math.abs(value - reference) <= threshold);
  return { result: kept.length ? median(kept) : null, discarded: values.length - kept.length };
}

function fixtureResponse(crop: string): MarketResponse {
  const fixtureValues: Record<string, number> = {
    Maize: 650,
    Rice: 1100,
    Cassava: 350,
    Tomato: 900,
    Other: 600,
  };
  return {
    crop,
    referencePricePerKgNgn: fixtureValues[crop] ?? 600,
    sourceCount: 0,
    discarded: 0,
    sources: [],
    fetchedAt: new Date().toISOString(),
    mode: 'fixture',
  };
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) {
        return json({ error: 'Same-origin requests only' }, 403);
      }
    } catch {
      return json({ error: 'Invalid origin' }, 403);
    }
  }
  if (!checkLimit(request)) return json({ error: 'Too many requests' }, 429);

  const url = new URL(request.url);
  const crop = (url.searchParams.get('crop') || 'Maize').trim().slice(0, 32);
  if (!/^[a-zA-Z ]+$/.test(crop)) return json({ error: 'Invalid crop' }, 400);

  const now = Date.now();
  const cached = cache.get(crop);
  if (cached && cached.expiresAt > now) {
    return json({ ...cached.value, mode: 'cached' });
  }

  const apiKey = getEnv().FIRECRAWL_API_KEY;
  const sourceEntries = MARKET_PRICE_SOURCES[crop] || [];
  if (!apiKey || sourceEntries.length === 0) {
    const fallback = fixtureResponse(crop);
    cache.set(crop, { value: fallback, expiresAt: now + 10 * 60_000 });
    return json(fallback);
  }

  const normalized: number[] = [];
  const sourceUsage: Array<{ url: string; itemsUsed: number }> = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    for (const source of sourceEntries) {
      if (!/^https?:\/\//i.test(source.url)) continue;
      const upstream = await fetch('https://api.firecrawl.dev/v1/scrape', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          url: source.url,
          formats: ['json'],
          jsonOptions: {
            schema: {
              type: 'object',
              properties: {
                items: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      name: { type: 'string' },
                      price_ngn: { type: 'number' },
                      pack_size_kg: { type: ['number', 'null'] },
                    },
                  },
                },
              },
            },
            prompt: `Extract only public ${crop} prices with item name, NGN price, and pack size in kg.`,
          },
        }),
        signal: controller.signal,
      });
      if (!upstream.ok) continue;
      const data = (await upstream.json()) as {
        data?: { json?: { items?: MarketItem[] } };
        json?: { items?: MarketItem[] };
      };
      const items = data.data?.json?.items || data.json?.items || [];
      let used = 0;
      for (const item of items) {
        if (!item.name || typeof item.price_ngn !== 'number' || !item.pack_size_kg) continue;
        if (!item.name.toLowerCase().includes(crop.toLowerCase())) continue;
        normalized.push(item.price_ngn / item.pack_size_kg);
        used += 1;
      }
      sourceUsage.push({ url: source.url, itemsUsed: used });
    }
  } catch {
    if (cached) {
      return json({ ...cached.value, mode: 'cached', fetchedAt: cached.value.fetchedAt });
    }
  } finally {
    clearTimeout(timer);
  }

  if (normalized.length === 0) {
    if (cached) {
      return json({ ...cached.value, mode: 'cached' });
    }
    const fallback = fixtureResponse(crop);
    cache.set(crop, { value: fallback, expiresAt: now + 10 * 60_000 });
    return json(fallback);
  }

  const mad = medianAbsoluteDeviation(normalized);
  if (mad.result === null) {
    return json({
      crop,
      referencePricePerKgNgn: null,
      sourceCount: sourceUsage.filter((source) => source.itemsUsed > 0).length,
      discarded: 0,
      sources: sourceUsage,
      fetchedAt: new Date().toISOString(),
      mode: 'insufficient',
    });
  }

  const live: MarketResponse = {
    crop,
    referencePricePerKgNgn: mad.result,
    sourceCount: sourceUsage.filter((source) => source.itemsUsed > 0).length,
    discarded: mad.discarded,
    sources: sourceUsage,
    fetchedAt: new Date().toISOString(),
    mode: 'live',
  };
  cache.set(crop, { value: live, expiresAt: now + 10 * 60_000 });
  return json(live);
}
