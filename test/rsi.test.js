const test = require('node:test');
const assert = require('node:assert/strict');

const { ASSETS, TIMEFRAMES } = require('../src/assets');
const { calculateRSI, extractClosedCandles } = require('../src/rsi');
const { formatAlertMessages, escapeHtml } = require('../src/telegram');
const { getIranTimeInfo } = require('../src/index');

test('assets list contains exactly 46 assets and 3 timeframes', () => {
  assert.equal(ASSETS.length, 46);
  assert.equal(TIMEFRAMES.length, 3);

  const forexCount = ASSETS.filter((a) => a.category === 'Forex').length;
  assert.equal(forexCount, 28);
});

test('calculateRSI(closes, 2) returns 100 for strictly rising closes', () => {
  const rsi = calculateRSI([10, 11, 12, 13, 14, 15], 2);
  assert.equal(rsi, 100);
});

test('calculateRSI(closes, 2) returns 0 for strictly falling closes', () => {
  const rsi = calculateRSI([15, 14, 13, 12, 11, 10], 2);
  assert.equal(rsi, 0);
});

test('calculateRSI(closes, 2) returns 50 for completely flat closes', () => {
  const rsi = calculateRSI([100, 100, 100, 100], 2);
  assert.equal(rsi, 50);
});

test('calculateRSI(closes, 2) matches exact Wilder RMA calculation', () => {
  // Deltas: +2, -1, +3, +1
  // Initial SMA(2): avgGain = (2+0)/2 = 1.0, avgLoss = (0+1)/2 = 0.5
  // Step i=3 (+3): avgGain = (1.0*1 + 3)/2 = 2.0, avgLoss = (0.5*1 + 0)/2 = 0.25
  // Step i=4 (+1): avgGain = (2.0*1 + 1)/2 = 1.5, avgLoss = (0.25*1 + 0)/2 = 0.125
  // RS = 1.5 / 0.125 = 12 -> RSI = 100 - 100 / 13 = 92.3076923077
  const rsi = calculateRSI([10, 12, 11, 14, 15], 2);
  assert.ok(Math.abs(rsi - (100 - 100 / 13)) < 1e-9);
});

test('calculateRSI throws when input has fewer than period + 1 values', () => {
  assert.throws(() => calculateRSI([10, 11], 2));
});

test('extractClosedCandles drops currently forming candle and sorts oldest->newest', () => {
  const durationSec = 14400; // 4H
  const periods = [
    { time: 1000 + durationSec * 2, close: 1.12 }, // forming at nowSec = 1000 + durationSec*2 + 60
    { time: 1000, close: 1.10 },
    { time: 1000 + durationSec, close: 1.11 },
  ];
  const nowSec = 1000 + durationSec * 2 + 60;

  const { closedCandles, latestClosed } = extractClosedCandles(periods, durationSec, nowSec);
  assert.equal(closedCandles.length, 2);
  assert.equal(closedCandles[0].time, 1000);
  assert.equal(closedCandles[1].time, 1000 + durationSec);
  assert.equal(latestClosed.close, 1.11);
});

test('extractClosedCandles keeps latest candle when market is closed past candle end', () => {
  const durationSec = 14400;
  const periods = [
    { time: 1000, close: 1.10 },
    { time: 1000 + durationSec, close: 1.11 },
  ];
  const nowSec = 1000 + durationSec * 3; // market closed well after last bar ended

  const { closedCandles, latestClosed } = extractClosedCandles(periods, durationSec, nowSec);
  assert.equal(closedCandles.length, 2);
  assert.equal(latestClosed.time, 1000 + durationSec);
});

test('formatAlertMessages escapes HTML and groups alerts cleanly', () => {
  const alerts = [
    {
      asset: { id: 'SPX500', name: 'S&P 500' },
      timeframe: TIMEFRAMES[0],
      rsi: 94.123,
      close: 5900.5,
    },
    {
      asset: { id: 'EURUSD', name: 'EUR/USD' },
      timeframe: TIMEFRAMES[1],
      rsi: 4.5,
      close: 1.05123,
    },
  ];

  const messages = formatAlertMessages(alerts, '13/12/2026, 12:00');
  assert.equal(messages.length, 1);
  assert.ok(messages[0].includes('S&amp;P 500'));
  assert.ok(messages[0].includes('94.12'));
  assert.ok(messages[0].includes('4.50'));
  assert.ok(!messages[0].includes('S&P 500'));
});

test('escapeHtml escapes &, <, >', () => {
  assert.equal(escapeHtml('A & B < C > D'), 'A &amp; B &lt; C &gt; D');
});

test('getIranTimeInfo handles midnight in Asia/Tehran cleanly', () => {
  // 2026-12-12T20:30:00Z is 2026-12-13 00:00:00 in Asia/Tehran (+03:30)
  const info = getIranTimeInfo(new Date('2026-12-12T20:30:00Z'));
  assert.equal(info.hour, 0);
});
