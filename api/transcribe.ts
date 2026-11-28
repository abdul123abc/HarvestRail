import { checkRateLimit, getElevenLabsEnv, isSameOrigin, jsonResponse } from './_elevenlabs';

export const config = {
  runtime: 'edge',
};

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
  if (contentLength > 5 * 1024 * 1024) {
    return jsonResponse({ error: 'Audio must be 5 MB or smaller' }, 413);
  }

  const { ELEVENLABS_API_KEY } = getElevenLabsEnv();
  if (!ELEVENLABS_API_KEY) {
    return jsonResponse({ error: 'ElevenLabs API key is not configured' }, 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonResponse({ error: 'Invalid multipart form' }, 400);
  }

  const file = form.get('file');
  if (!(file instanceof Blob)) {
    return jsonResponse({ error: 'A file field is required' }, 400);
  }
  if (file.size > 5 * 1024 * 1024) {
    return jsonResponse({ error: 'Audio must be 5 MB or smaller' }, 413);
  }

  const filename =
    typeof (file as Blob & { name?: string }).name === 'string'
      ? (file as Blob & { name: string }).name.toLowerCase()
      : '';
  const allowedName = /\.(webm|wav|mp4|m4a)$/i.test(filename);
  const allowedType = /^(audio\/(webm|wav|mpeg|mp4|x-m4a)|video\/mp4)$/i.test(file.type);
  if (!allowedName && !allowedType) {
    return jsonResponse({ error: 'Unsupported audio format' }, 415);
  }

  const upstreamForm = new FormData();
  upstreamForm.append('file', file, filename || 'recording.webm');
  upstreamForm.append('model_id', 'scribe_v2');
  const languageHint = form.get('languageCode');
  if (typeof languageHint === 'string' && /^[a-z]{2,3}$/i.test(languageHint)) {
    upstreamForm.append('language_code', languageHint);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const upstream = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
      method: 'POST',
      headers: { 'xi-api-key': ELEVENLABS_API_KEY },
      body: upstreamForm,
      signal: controller.signal,
    });
    if (!upstream.ok) {
      return jsonResponse({ error: 'Speech transcription failed' }, upstream.status);
    }
    const data = (await upstream.json()) as {
      text?: string;
      language_code?: string;
      languageCode?: string;
    };
    if (typeof data.text !== 'string') {
      return jsonResponse({ error: 'ElevenLabs returned no transcript' }, 502);
    }
    return jsonResponse({
      text: data.text,
      languageCode: data.language_code || data.languageCode || null,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return jsonResponse({ error: 'Speech transcription timed out' }, 504);
    }
    return jsonResponse({ error: 'Speech transcription unavailable' }, 502);
  } finally {
    clearTimeout(timer);
  }
}
