const TradingView = require('@mathieuc/tradingview');
const { calculateRSI, extractClosedCandles } = require('./rsi');

const DEFAULT_TIMEOUT_MS = 12000;
const DEFAULT_CONCURRENCY = 4;
const CANDLE_RANGE = 250;
const MIN_REQUIRED_CANDLES = 20;

/**
 * Fetch candle periods for a single symbol and timeframe using an active TradingView client.
 *
 * @param {InstanceType<typeof TradingView.Client>} client
 * @param {string} symbol
 * @param {string} timeframe
 * @param {number} [timeoutMs=12000]
 * @returns {Promise<Array<{time: number, close: number}>>}
 */
function fetchChartPeriods(client, symbol, timeframe, timeoutMs = DEFAULT_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const chart = new client.Session.Chart();
    let settled = false;
    let timer = null;

    const cleanup = () => {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      try {
        chart.delete();
      } catch (_) {
        // Ignore cleanup errors on closed socket
      }
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err instanceof Error ? err : new Error(String(err)));
    };

    const succeed = (periods) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(periods);
    };

    timer = setTimeout(() => {
      const count = chart.periods ? chart.periods.length : 0;
      fail(new Error(`Timeout after ${timeoutMs}ms for ${symbol} (${timeframe}), got ${count} candles`));
    }, timeoutMs);

    chart.onError((...msgs) => {
      fail(new Error(`Chart error for ${symbol} (${timeframe}): ${msgs.join(' ')}`));
    });

    chart.onUpdate((changes) => {
      if (settled) return;
      if (Array.isArray(changes) && !changes.includes('$prices')) return;
      if (chart.periods && chart.periods.length >= MIN_REQUIRED_CANDLES) {
        succeed(chart.periods);
      }
    });

    chart.setMarket(symbol, {
      timeframe,
      range: CANDLE_RANGE,
    });
  });
}

/**
 * Fetch candles for an asset with automatic retry and fallback symbols.
 *
 * @param {() => InstanceType<typeof TradingView.Client>} getClient
 * @param {{ id: string, symbol: string, fallbacks?: string[] }} asset
 * @param {string} timeframeCode
 * @returns {Promise<{ symbolUsed: string, periods: Array<{time: number, close: number}> }>}
 */
async function fetchAssetCandles(getClient, asset, timeframeCode) {
  const candidates = [asset.symbol, ...(asset.fallbacks || [])];
  const attemptErrors = [];

  for (const symbol of candidates) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const periods = await fetchChartPeriods(getClient(), symbol, timeframeCode);
        return { symbolUsed: symbol, periods };
      } catch (err) {
        attemptErrors.push(`${symbol} (try ${attempt + 1}): ${err.message}`);
      }
    }
  }

  throw new Error(`All symbol candidates failed for ${asset.id} (${timeframeCode}): ${attemptErrors.join(' | ')}`);
}

/**
 * Scan all asset/timeframe combinations with bounded concurrency.
 *
 * @param {Array} assets
 * @param {Array} timeframes
 * @param {{ concurrency?: number, nowSec?: number }} [options]
 * @returns {Promise<{ results: Array, errors: Array }>}
 */
async function scanAll(assets, timeframes, options = {}) {
  const concurrency = options.concurrency || DEFAULT_CONCURRENCY;
  const nowSec = options.nowSec || Math.floor(Date.now() / 1000);

  let client = null;
  const createClient = () => {
    const c = new TradingView.Client();
    c.onError((...msgs) => {
      console.error('[TradingView Client Error]', ...msgs);
    });
    return c;
  };

  const getClient = () => {
    if (!client || !client.isOpen) {
      if (client) {
        try {
          client.end();
        } catch (_) {
          // Ignore
        }
      }
      client = createClient();
    }
    return client;
  };

  // Initialize first connection
  getClient();

  const tasks = [];
  for (const asset of assets) {
    for (const timeframe of timeframes) {
      tasks.push({ asset, timeframe });
    }
  }

  const results = [];
  const errors = [];
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      const idx = cursor;
      cursor += 1;
      const { asset, timeframe } = tasks[idx];

      try {
        const { symbolUsed, periods } = await fetchAssetCandles(getClient, asset, timeframe.code);
        const { closedCandles, latestClosed } = extractClosedCandles(
          periods,
          timeframe.durationSec,
          nowSec,
        );
        const closes = closedCandles.map((c) => c.close);
        const rsi2 = calculateRSI(closes, 2);
        const rsi14 = calculateRSI(closes, 14);

        results.push({
          asset,
          timeframe,
          symbolUsed,
          rsi2,
          rsi14,
          close: latestClosed.close,
          candleTime: latestClosed.time,
          candleCount: closedCandles.length,
        });
      } catch (err) {
        errors.push({
          asset,
          timeframe,
          error: err.message,
        });
      }
    }
  }

  try {
    const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, () => worker());
    await Promise.all(workers);
  } finally {
    if (client) {
      try {
        await Promise.race([
          new Promise((resolve) => {
            client.onDisconnected(resolve);
            client.end();
          }),
          new Promise((resolve) => setTimeout(resolve, 1000)),
        ]);
      } catch (_) {
        // Ignore
      }
    }
  }

  return { results, errors };
}

module.exports = {
  fetchChartPeriods,
  fetchAssetCandles,
  scanAll,
};
