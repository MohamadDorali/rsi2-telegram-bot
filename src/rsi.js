/**
 * Calculate Wilder's RMA RSI matching TradingView's `ta.rsi(close, period)`.
 *
 * @param {number[]} closes Chronological array (oldest -> newest) of closed candle close prices.
 * @param {number} [period=2] RSI period.
 * @returns {number} Latest RSI value in [0, 100].
 */
function calculateRSI(closes, period = 2) {
  if (!Array.isArray(closes) || closes.length < period + 1) {
    throw new Error(`Need at least ${period + 1} close prices to calculate RSI(${period})`);
  }

  let gainSum = 0;
  let lossSum = 0;

  for (let i = 1; i <= period; i += 1) {
    const change = closes[i] - closes[i - 1];
    if (change > 0) gainSum += change;
    else if (change < 0) lossSum += -change;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgGain === 0 && avgLoss === 0) return 50;
  if (avgLoss === 0) return 100;
  if (avgGain === 0) return 0;

  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/**
 * Extract closed candles in chronological order (oldest -> newest),
 * dropping the latest candle if it is still forming.
 *
 * @param {Array<{time: number, close: number}>} periods Raw periods from TradingView chart.
 * @param {number} durationSec Timeframe duration in seconds.
 * @param {number} [nowSec=Math.floor(Date.now() / 1000)] Current Unix timestamp in seconds.
 * @returns {{ closedCandles: Array<{time: number, close: number}>, latestClosed: {time: number, close: number} }}
 */
function extractClosedCandles(periods, durationSec, nowSec = Math.floor(Date.now() / 1000)) {
  if (!Array.isArray(periods) || periods.length === 0) {
    throw new Error('No candle periods provided');
  }

  const valid = periods.filter(
    (p) => p && Number.isFinite(p.time) && Number.isFinite(p.close),
  );
  if (valid.length === 0) {
    throw new Error('No valid candle periods found');
  }

  const descending = [...valid].sort((a, b) => b.time - a.time);

  // TradingView period.time is the candle open timestamp in seconds.
  // If current time is still before candle close (time + durationSec), drop the forming candle.
  const closedDesc = nowSec < descending[0].time + durationSec
    ? descending.slice(1)
    : descending;

  if (closedDesc.length === 0) {
    throw new Error('No closed candles available');
  }

  const closedCandles = closedDesc.reverse();
  const latestClosed = closedCandles[closedCandles.length - 1];

  return { closedCandles, latestClosed };
}

module.exports = {
  calculateRSI,
  extractClosedCandles,
};
