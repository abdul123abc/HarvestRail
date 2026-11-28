export type PriceSource = {
  url: string;
  status: 'TODO';
};

export const MARKET_PRICE_SOURCES: Record<string, PriceSource[]> = {
  Maize: [
    // TODO: replace only with public pages whose terms and robots.txt allow scraping.
    { url: 'TODO - maize public market page 1', status: 'TODO' },
    { url: 'TODO - maize public market page 2', status: 'TODO' },
    { url: 'TODO - maize public market page 3', status: 'TODO' },
  ],
  Rice: [
    // TODO: replace only with public pages whose terms and robots.txt allow scraping.
    { url: 'TODO - rice public market page 1', status: 'TODO' },
    { url: 'TODO - rice public market page 2', status: 'TODO' },
    { url: 'TODO - rice public market page 3', status: 'TODO' },
  ],
  Cassava: [
    // TODO: replace only with public pages whose terms and robots.txt allow scraping.
    { url: 'TODO - cassava public market page 1', status: 'TODO' },
    { url: 'TODO - cassava public market page 2', status: 'TODO' },
    { url: 'TODO - cassava public market page 3', status: 'TODO' },
  ],
  Tomato: [
    // TODO: replace only with public pages whose terms and robots.txt allow scraping.
    { url: 'TODO - tomato public market page 1', status: 'TODO' },
    { url: 'TODO - tomato public market page 2', status: 'TODO' },
    { url: 'TODO - tomato public market page 3', status: 'TODO' },
  ],
  Other: [
    // TODO: replace only with public pages whose terms and robots.txt allow scraping.
    { url: 'TODO - other public crop market page 1', status: 'TODO' },
    { url: 'TODO - other public crop market page 2', status: 'TODO' },
    { url: 'TODO - other public crop market page 3', status: 'TODO' },
  ],
};
