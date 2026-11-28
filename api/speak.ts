import { checkRateLimit, getElevenLabsEnv, isSameOrigin, jsonResponse } from './_elevenlabs';

export const config = {
  runtime: 'edge',
};

type SpeakParams = Record<string, unknown>;

function shortString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 64;
}

function numberInRange(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= max;
}

function renderTemplate(template: unknown, params: SpeakParams): string | null {
  if (template === 'batch_confirm') {
    if (
      !numberInRange(params.bags, 10000) ||
      !shortString(params.crop) ||
      !numberInRange(params.kg, 1000000)
    ) return null;
    return `Batch of ${params.bags} bags of ${params.crop.trim()}, ${params.kg} kilograms. Is this correct?`;
  }
  if (template === 'escrow_funded') {
    return 'The buyer has funded escrow for this batch.';
  }
  if (template === 'delivery_confirmed') {
    return 'Physical delivery was confirmed for this batch.';
  }
  if (template === 'payment_released') {
    if (!numberInRange(params.amount, 1000000)) return null;
    return `Payment of ${params.amount} SOL has been released for your batch.`;
  }
  return null;
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: 'Same-origin requests only' }, 403);
  }
  if (!checkRateLimit(request)) {
    return jsonResponse({ error: 'Too many requests' }, 429);
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 16 * 1024) {
    return jsonResponse({ error: 'Request is too large' }, 413);
  }

  const { ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID } = getElevenLabsEnv();
  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) {
    return jsonResponse({ error: 'ElevenLabs voice is not configured' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON body' }, 400);
  }
  if (!body || typeof body !== 'object') {
    return jsonResponse({ error: 'Invalid request body' }, 400);
  }

  const payload = body as { template?: unknown; params?: unknown };
  if (!payload.params || typeof payload.params !== 'object') {
    return jsonResponse({ error: 'Invalid template parameters' }, 400);
  }
  const text = renderTemplate(payload.template, payload.params as SpeakParams);
  if (!text) {
    return jsonResponse({ error: 'Invalid or unsupported template' }, 400);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(ELEVENLABS_VOICE_ID)}?output_format=mp3_44100_128`,
      {
        method: 'POST',
        headers: {
          'xi-api-key': ELEVENLABS_API_KEY,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ text, model_id: 'eleven_multilingual_v2' }),
        signal: controller.signal,
      }
    );
    if (!upstream.ok) {
      return jsonResponse({ error: 'Speech generation failed' }, upstream.status);
    }
    const audio = await upstream.arrayBuffer();
    return new Response(audio, {
      status: 200,
      headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' },
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return jsonResponse({ error: 'Speech generation timed out' }, 504);
    }
    return jsonResponse({ error: 'Speech generation unavailable' }, 502);
  } finally {
    clearTimeout(timer);
  }
}
