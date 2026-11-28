import assert from 'node:assert/strict';
import test from 'node:test';
import { parseBatchSpeech } from './parseBatchSpeech';

const cases: Array<[string, Partial<ReturnType<typeof parseBatchSpeech>>]> = [
  ['Forty bags of maize, fifty kilograms each, in Kaduna', { crop: 'Maize', bags: 40, bagWeightKg: 50, location: 'Kaduna' }],
  ['20 bags of rice, 25 kg per bag', { crop: 'Rice', bags: 20, bagWeightKg: 25 }],
  ['Thirty bags of cassava each weighing fifty kilograms', { crop: 'Cassava', bags: 30, bagWeightKg: 50 }],
  ['Tomato 12 bags 20 kilograms each', { crop: 'Tomato', bags: 12, bagWeightKg: 20 }],
  ['Five bags of yam, 100 kilograms each', { crop: 'Yam', bags: 5, bagWeightKg: 100 }],
  ['Twenty eight thousand naira per bag, 40 bags maize', { crop: 'Maize', bags: 40, askingPriceNgnPerBag: 28000 }],
  ['₦28,000 per bag for 30 bags of rice', { crop: 'Rice', bags: 30, askingPriceNgnPerBag: 28000 }],
  ['3k bags of millet, 50 kg each', { bags: 3000, crop: 'Millet', bagWeightKg: 50 }],
  ['Six bags of beans, 25 kg each, from Zaria', { crop: 'Beans', bags: 6, bagWeightKg: 25, location: 'Zaria' }],
  ['Seventy bags of sorghum at ten kilograms each', { crop: 'Sorghum', bags: 70, bagWeightKg: 10 }],
  ['Maize batch', { crop: 'Maize', bags: null, bagWeightKg: null }],
  ['Forty bags', { bags: 40, crop: null, bagWeightKg: null }],
  ['Fifty kilograms each', { bagWeightKg: 50, crop: null, bags: null }],
  ['Corn in Kano, 15 bags, 60kg each', { crop: 'Maize', bags: 15, bagWeightKg: 60, location: 'Kano' }],
  ['Rice: 8 bags weighing 25 kilograms per bag', { crop: 'Rice', bags: 8, bagWeightKg: 25 }],
  ['Uncertain details', { crop: null, bags: null, bagWeightKg: null, confidence: 'low' }],
  ['2 bags cassava 5 kg per bag at Lagos', { crop: 'Cassava', bags: 2, bagWeightKg: 5, location: 'Lagos' }],
  ['One hundred bags of maize, 40 kilograms each', { crop: 'Maize', bags: 100, bagWeightKg: 40 }],
  ['Nineteen bags of tomato and 30 kilograms each', { crop: 'Tomato', bags: 19, bagWeightKg: 30 }],
  ['Twenty five bags of rice, 50kg each, 25,000 naira', { crop: 'Rice', bags: 25, bagWeightKg: 50, askingPriceNgnPerBag: 25000 }],
];

for (const [index, [text, expected]] of cases.entries()) {
  test(`parses batch speech case ${index + 1}`, () => {
    const result = parseBatchSpeech(text);
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(result[key as keyof typeof result], value, `${key} mismatch for "${text}"`);
    }
  });
}
