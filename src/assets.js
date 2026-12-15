const TIMEFRAMES = [
  {
    code: '240',
    label: '4H',
    persianLabel: '۴ ساعته',
    durationSec: 14400,
    maxAgeSec: 43200,
  },
  {
    code: 'D',
    label: '1D',
    persianLabel: 'روزانه',
    durationSec: 86400,
    maxAgeSec: 172800,
  },
  {
    code: 'W',
    label: '1W',
    persianLabel: 'هفتگی',
    durationSec: 604800,
    maxAgeSec: 691200,
  },
];

const FOREX_PAIRS = [
  'EURUSD', 'GBPUSD', 'USDJPY', 'USDCHF', 'USDCAD', 'AUDUSD', 'NZDUSD',
  'EURGBP', 'EURJPY', 'EURCHF', 'EURCAD', 'EURAUD', 'EURNZD',
  'GBPJPY', 'GBPCHF', 'GBPCAD', 'GBPAUD', 'GBPNZD',
  'AUDJPY', 'AUDCHF', 'AUDCAD', 'AUDNZD',
  'NZDJPY', 'NZDCHF', 'NZDCAD',
  'CADJPY', 'CADCHF',
  'CHFJPY',
  'EURHKD', 'EURMXN', 'EURPLN', 'EURSGD',
  'GBPSEK', 'GBPSGD',
  'USDDKK', 'USDHKD', 'USDNOK', 'USDSEK', 'USDSGD', 'USDBRL',
];

const FOREX_PRIMARY_OVERRIDES = {
  EURMXN: 'PEPPERSTONE:EURMXN',
  GBPSEK: 'PEPPERSTONE:GBPSEK',
  USDBRL: 'PEPPERSTONE:USDBRL',
};

const forexAssets = FOREX_PAIRS.map((pair) => {
  const primary = FOREX_PRIMARY_OVERRIDES[pair] || `OANDA:${pair}`;
  const candidates = [
    `OANDA:${pair}`,
    `FX:${pair}`,
    `PEPPERSTONE:${pair}`,
    `FX_IDC:${pair}`,
    `CAPITALCOM:${pair}`,
  ];
  return {
    id: pair,
    name: `${pair.slice(0, 3)}/${pair.slice(3)}`,
    category: 'Forex',
    symbol: primary,
    fallbacks: candidates.filter((s) => s !== primary),
  };
});

const OTHER_ASSETS = [
  // Metals (6)
  {
    id: 'XAUUSD',
    name: 'Gold (طلا)',
    category: 'Metals',
    symbol: 'OANDA:XAUUSD',
    fallbacks: ['TVC:GOLD', 'FX:XAUUSD'],
  },
  {
    id: 'XAGUSD',
    name: 'Silver (نقره)',
    category: 'Metals',
    symbol: 'OANDA:XAGUSD',
    fallbacks: ['TVC:SILVER', 'FX:XAGUSD'],
  },
  {
    id: 'COPPER',
    name: 'Copper (مس)',
    category: 'Metals',
    symbol: 'OANDA:XCUUSD',
    fallbacks: ['CAPITALCOM:COPPER', 'PEPPERSTONE:COPPER', 'COMEX:HG1!'],
  },
  {
    id: 'PLATINUM',
    name: 'Platinum (پلاتینیوم)',
    category: 'Metals',
    symbol: 'OANDA:XPTUSD',
    fallbacks: ['TVC:PLATINUM', 'CAPITALCOM:PLATINUM'],
  },
  {
    id: 'PALLADIUM',
    name: 'Palladium (پالادیوم)',
    category: 'Metals',
    symbol: 'OANDA:XPDUSD',
    fallbacks: ['TVC:PALLADIUM', 'CAPITALCOM:PALLADIUM'],
  },
  {
    id: 'NICKEL',
    name: 'Nickel (نیکل)',
    category: 'Metals',
    symbol: 'CAPITALCOM:NICKEL',
    fallbacks: ['PEPPERSTONE:NICKEL', 'EASYMARKETS:NIUSD', 'LME:NI1!'],
  },

  // Agricultural Commodities (5)
  {
    id: 'WHEAT',
    name: 'Wheat (گندم)',
    category: 'Agriculture',
    symbol: 'OANDA:WHEATUSD',
    fallbacks: ['CAPITALCOM:WHEAT', 'CBOT:ZW1!'],
  },
  {
    id: 'SOYBEAN',
    name: 'Soybeans (سویا)',
    category: 'Agriculture',
    symbol: 'OANDA:SOYBNUSD',
    fallbacks: ['CAPITALCOM:SOYBEAN', 'CBOT:ZS1!'],
  },
  {
    id: 'CORN',
    name: 'Corn (ذرت)',
    category: 'Agriculture',
    symbol: 'OANDA:CORNUSD',
    fallbacks: ['CAPITALCOM:CORN', 'CBOT:ZC1!'],
  },
  {
    id: 'COCOA',
    name: 'Cocoa (کاکائو)',
    category: 'Agriculture',
    symbol: 'CAPITALCOM:COCOA',
    fallbacks: ['PEPPERSTONE:COCOA', 'ICEUS:CC1!'],
  },
  {
    id: 'COFFEE',
    name: 'Coffee (قهوه)',
    category: 'Agriculture',
    symbol: 'CAPITALCOM:COFFEEARABICA',
    fallbacks: ['PEPPERSTONE:COFFEE', 'ICEUS:KC1!'],
  },

  // Oil (2)
  {
    id: 'UKOIL',
    name: 'Brent Oil (نفت برنت)',
    category: 'Oil',
    symbol: 'TVC:UKOIL',
    fallbacks: ['OANDA:BCOUSD', 'CAPITALCOM:OIL_BRENT'],
  },
  {
    id: 'USOIL',
    name: 'WTI Oil (نفت WTI)',
    category: 'Oil',
    symbol: 'TVC:USOIL',
    fallbacks: ['OANDA:WTICOUSD', 'CAPITALCOM:OIL_CRUDE'],
  },

  // Crypto (2)
  {
    id: 'BTCUSDT',
    name: 'Bitcoin (بیت‌کوین)',
    category: 'Crypto',
    symbol: 'BINANCE:BTCUSDT',
    fallbacks: ['BITSTAMP:BTCUSD', 'COINBASE:BTCUSD'],
  },
  {
    id: 'ETHUSDT',
    name: 'Ethereum (اتریوم)',
    category: 'Crypto',
    symbol: 'BINANCE:ETHUSDT',
    fallbacks: ['BITSTAMP:ETHUSD', 'COINBASE:ETHUSD'],
  },

  // Indices (3)
  {
    id: 'NAS100',
    name: 'Nasdaq 100 (نزدک)',
    category: 'Indices',
    symbol: 'OANDA:NAS100USD',
    fallbacks: ['CAPITALCOM:US100', 'TVC:NDX'],
  },
  {
    id: 'SPX500',
    name: 'S&P 500',
    category: 'Indices',
    symbol: 'OANDA:SPX500USD',
    fallbacks: ['CAPITALCOM:US500', 'TVC:SPX'],
  },
  {
    id: 'DE40',
    name: 'DAX (دکس)',
    category: 'Indices',
    symbol: 'OANDA:DE30EUR',
    fallbacks: ['TVC:DEU40', 'CAPITALCOM:DE40'],
  },
];

const ASSETS = [...forexAssets, ...OTHER_ASSETS];

module.exports = {
  TIMEFRAMES,
  ASSETS,
};
