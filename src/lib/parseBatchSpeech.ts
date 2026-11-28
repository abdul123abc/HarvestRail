export type BatchSpeechConfidence = 'high' | 'medium' | 'low';

export interface BatchSpeechResult {
  crop: string | null;
  bags: number | null;
  bagWeightKg: number | null;
  askingPriceNgnPerBag: number | null;
  location: string | null;
  confidence: BatchSpeechConfidence;
}

const numberWords: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
  eighteen: 18,
  nineteen: 19,
  twenty: 20,
  thirty: 30,
  forty: 40,
  fifty: 50,
  sixty: 60,
  seventy: 70,
  eighty: 80,
  ninety: 90,
  hundred: 100,
};

function wordNumber(text: string): number | null {
  const words = text.toLowerCase().replace(/[^a-z ]/g, ' ').trim().split(/\s+/);
  if (words.length === 0) return null;

  let value = 0;
  let total = 0;
  for (const word of words) {
    if (!(word in numberWords)) return null;
    const n = numberWords[word];
    if (n === 100) {
      if (value === 0) value = 1;
      value *= 100;
    } else {
      value += n;
    }
  }
  total += value;
  return total > 0 ? total : null;
}

function parseNumberToken(token: string): number | null {
  const cleaned = token.toLowerCase().replace(/,/g, '');
  if (/^\d+$/.test(cleaned)) return Number(cleaned);
  const kMatch = cleaned.match(/^(\d+(?:\.\d+)?)k$/);
  if (kMatch) return Math.round(Number(kMatch[1]) * 1000);
  return wordNumber(cleaned);
}

function parseAmount(text: string): number | null {
  const spelledThousands = text.match(
    /\b((?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[\s-]+(?:one|two|three|four|five|six|seven|eight|nine))?|one hundred)\s+(?:thousand|k)\s+naira\b/i
  );
  if (spelledThousands) {
    const base = wordNumber(spelledThousands[1]);
    return base === null ? null : base * 1000;
  }

  const nairaSuffix = text.match(/(?:₦\s*)?([\d,]+(?:\.\d+)?)\s*(?:thousand|k)\s*naira\b/i);
  if (nairaSuffix) {
    return Math.round(Number(nairaSuffix[1].replace(/,/g, '')) * 1000);
  }

  const plainNaira = text.match(/(?:₦\s*)?([\d,]+(?:\.\d+)?)\s*naira\b/i);
  if (plainNaira) return Number(plainNaira[1].replace(/,/g, ''));

  const symbol = text.match(/₦\s*([\d,]+(?:\.\d+)?)/);
  return symbol ? Number(symbol[1].replace(/,/g, '')) : null;
}

function extractCount(text: string, labels: string[]): number | null {
  for (const label of labels) {
    const re = new RegExp(`(?:([0-9][0-9,]*k?)|([a-z]+(?:\\s+[a-z]+){0,2}))\\s*${label}`, 'i');
    const match = text.match(re);
    if (!match) continue;
    const token = (match[1] || match[2] || '').trim();
    const value = parseNumberToken(token);
    if (value !== null && value > 0) return value;
  }
  return null;
}

export function parseBatchSpeech(transcript: string): BatchSpeechResult {
  const text = transcript.trim().replace(/\bper\s+bag\b/gi, 'each');
  const lower = text.toLowerCase();

  const cropMatch = lower.match(/\b(maize|corn|rice|cassava|tomato|yams?|sorghum|millet|beans?)\b/);
  let crop: string | null = null;
  if (cropMatch) {
    const normalized = cropMatch[1];
    crop =
      normalized === 'corn' ? 'Maize'
      : normalized.startsWith('yam') ? 'Yam'
      : normalized[0].toUpperCase() + normalized.slice(1);
  }

  const bags = extractCount(lower, ['bags']);
  let bagWeightKg =
    extractCount(lower, ['kilograms?\\s+(?:each|per bag)|kg\\s+(?:each|per bag)|kilograms?']) ??
    extractCount(lower, ['kg']);
  if (!bagWeightKg) {
    const weightPhrase =
      lower.match(/\b(?:weigh(?:s|ing)?|at)\s+([a-z]+(?:[\s-]+[a-z]+){0,2}|[0-9]+k?)\s*(?:kilograms?|kg)\b/) ??
      lower.match(/\b([a-z]+(?:[\s-]+[a-z]+){0,2}|[0-9]+k?)\s*(?:kilograms?|kg)\b/);
    if (weightPhrase) bagWeightKg = parseNumberToken(weightPhrase[1].trim());
  }
  const askingPriceNgnPerBag = parseAmount(lower);

  const locationMatch = lower.match(/\b(?:in|from|at)\s+([a-z][a-z\s]{2,40}?)(?:\.|,|$)/);
  const location = locationMatch ? locationMatch[1].replace(/\s+(?:with|and)\s+.*/i, '').trim() : null;

  let confidence: BatchSpeechConfidence = 'low';
  if (crop && bags && bagWeightKg) confidence = 'high';
  else if (crop || bags || bagWeightKg) confidence = 'medium';

  return {
    crop,
    bags,
    bagWeightKg,
    askingPriceNgnPerBag,
    location: location ? location[0].toUpperCase() + location.slice(1) : null,
    confidence,
  };
}
