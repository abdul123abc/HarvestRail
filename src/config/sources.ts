export type PriceSource = {
  url: string;
  status: 'TODO';
};

export const MARKET_PRICE_SOURCES: Record<string, PriceSource[]> = {
  Maize: [
    { url: 'TODO - choose a public maize market page allowed by robots.txt', status: 'TODO' },
  ],
  Rice: [
    { url: 'TODO - choose a public rice market page allowed by robots.txt', status: 'TODO' },
  ],
  Cassava: [
    { url: 'TODO - choose a public cassava market page allowed by robots.txt', status: 'TODO' },
  ],
  Tomato: [
    { url: 'TODO - choose a public tomato market page allowed by robots.txt', status: 'TODO' },
  ],
  Other: [
    { url: 'TODO - choose a public crop market page allowed by robots.txt', status: 'TODO' },
  ],
};
