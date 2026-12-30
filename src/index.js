const fs = require('fs');
const path = require('path');
const { ASSETS, TIMEFRAMES } = require('./assets');
const { scanAll } = require('./scanner');
const { formatAlertMessages, sendTelegramAlerts } = require('./telegram');

const STATE_PATH = path.resolve(__dirname, '..', 'state.json');

/**
 * Get current hour (0-23) and formatted timestamp string in Iran timezone (Asia/Tehran).
 *
 * @param {Date} [date=new Date()]
 * @returns {{ hour: number, formatted: string }}
 */
function getIranTimeInfo(date = new Date()) {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tehran',
    hour: 'numeric',
    hour12: false,
  }).format(date);

  const hour = Number.parseInt(hourStr, 10) % 24;

  const formatted = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tehran',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return { hour, formatted };
}

function loadState() {
  try {
    if (!fs.existsSync(STATE_PATH)) return {};
    const raw = fs.readFileSync(STATE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    console.warn(`Failed to load state.json (${err.message}); starting with empty state.`);
    return {};
  }
}

function saveState(state) {
  fs.writeFileSync(STATE_PATH, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
}

/**
 * Classify simultaneous RSI(2) and RSI(14) extreme condition.
 *
 * @param {number} rsi2
 * @param {number} rsi14
 * @returns {'overbought' | 'oversold' | null}
 */
function classifySignal(rsi2, rsi14) {
  if (rsi2 > 90 && rsi14 > 70) return 'overbought';
  if (rsi2 < 10 && rsi14 < 30) return 'oversold';
  return null;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has('--dry-run') || process.env.DRY_RUN === 'true';
  const ignoreQuietHours = args.has('--force') || process.env.IGNORE_QUIET_HOURS === 'true';

  const now = new Date();
  const nowSec = Math.floor(now.getTime() / 1000);
  const iranTime = getIranTimeInfo(now);

  console.log(`Run started at ${iranTime.formatted} IRST (hour=${iranTime.hour}), dryRun=${dryRun}, ignoreQuietHours=${ignoreQuietHours}`);

  if (!ignoreQuietHours && iranTime.hour >= 0 && iranTime.hour < 8) {
    console.log('Within quiet hours (00:00-08:00 Asia/Tehran). Skipping scan.');
    return;
  }

  const state = loadState();
  const { results, errors } = await scanAll(ASSETS, TIMEFRAMES, { nowSec });

  const totalChecks = ASSETS.length * TIMEFRAMES.length;
  console.log(`Scanned ${results.length}/${totalChecks} pairs (${errors.length} failed).`);

  if (errors.length > 0) {
    for (const err of errors) {
      console.warn(`[WARN] ${err.asset.id} (${err.timeframe.label}): ${err.error}`);
    }
  }

  const alerts = [];
  for (const item of results) {
    const signal = classifySignal(item.rsi2, item.rsi14);
    if (!signal) continue;

    const key = `${item.asset.id}|${item.timeframe.code}`;
    const lastAlertedTime = Number(state[key] || 0);
    if (item.candleTime <= lastAlertedTime) {
      continue;
    }

    const candleCloseTime = item.candleTime + item.timeframe.durationSec;
    const ageSec = nowSec - candleCloseTime;
    if (ageSec > item.timeframe.maxAgeSec) {
      continue;
    }

    alerts.push({ ...item, signal });
  }

  console.log(`Found ${alerts.length} new combined RSI(2) & RSI(14) extreme alerts.`);

  if (alerts.length > 0) {
    const messages = formatAlertMessages(alerts, iranTime.formatted);

    if (dryRun) {
      console.log('--- DRY RUN: Formatted Telegram Message(s) ---');
      for (const msg of messages) {
        console.log(msg);
        console.log('---------------------------------------------');
      }
    } else {
      const token = process.env.TELEGRAM_BOT_TOKEN;
      const rawChatIds = process.env.TELEGRAM_CHAT_IDS || '';
      const chatIds = rawChatIds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await sendTelegramAlerts(token, chatIds, messages);
      console.log(`Sent ${messages.length} Telegram message(s) to ${chatIds.length} recipient(s).`);

      for (const item of alerts) {
        const key = `${item.asset.id}|${item.timeframe.code}`;
        state[key] = item.candleTime;
      }
      saveState(state);
      console.log(`Saved updated state.json (${Object.keys(state).length} tracked keys).`);
    }
  } else {
    console.log('No new alerts to send.');
  }

  if (errors.length > totalChecks * 0.5) {
    console.error(`More than 50% of checks failed (${errors.length}/${totalChecks}). Failing run.`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main()
    .then(() => {
      process.exit(process.exitCode || 0);
    })
    .catch((err) => {
      console.error('Fatal error:', err);
      process.exit(1);
    });
}

module.exports = {
  getIranTimeInfo,
  classifySignal,
  main,
};
