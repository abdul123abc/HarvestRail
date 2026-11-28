import assert from 'node:assert/strict';
import test from 'node:test';
import marketPrice from '../../api/market-price';
import speak from '../../api/speak';
import transcribe from '../../api/transcribe';

test('transcribe reports missing ElevenLabs key honestly', async () => {
  const response = await transcribe(
    new Request('http://localhost/api/transcribe', {
      method: 'POST',
      headers: {
        origin: 'http://localhost',
        'content-type': 'multipart/form-data',
      },
      body: new FormData(),
    })
  );
  assert.equal(response.status, 503);
  assert.match(await response.text(), /ElevenLabs API key is not configured/i);
});

test('speak reports missing ElevenLabs voice configuration honestly', async () => {
  const response = await speak(
    new Request('http://localhost/api/speak', {
      method: 'POST',
      headers: {
        origin: 'http://localhost',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        template: 'batch_confirm',
        params: { bags: 40, crop: 'Maize', kg: 2000 },
      }),
    })
  );
  assert.equal(response.status, 503);
  assert.match(await response.text(), /ElevenLabs voice is not configured/i);
});

test('market price returns explicitly labelled fixture data without live configuration', async () => {
  const response = await marketPrice(
    new Request('http://localhost/api/market-price?crop=Maize')
  );
  assert.equal(response.status, 200);
  const body = (await response.json()) as {
    mode: string;
    referencePricePerKgNgn: number | null;
  };
  assert.equal(body.mode, 'fixture');
  assert.equal(typeof body.referencePricePerKgNgn, 'number');
});

test('market price rejects unsupported crop input', async () => {
  const response = await marketPrice(
    new Request('http://localhost/api/market-price?crop=%3Cscript%3E')
  );
  assert.equal(response.status, 400);
});
