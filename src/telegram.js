const MAX_TELEGRAM_LENGTH = 3900;

/**
 * Escape HTML special characters for Telegram HTML parse mode.
 *
 * @param {string} text
 * @returns {string}
 */
function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Format price cleanly depending on asset magnitude.
 *
 * @param {number} price
 * @returns {string}
 */
function formatPrice(price) {
  if (!Number.isFinite(price)) return String(price);
  if (Math.abs(price) >= 1000) return price.toFixed(2);
  if (Math.abs(price) >= 10) return price.toFixed(3);
  return price.toFixed(5).replace(/\.?0+$/, '');
}

/**
 * Format RSI(2) alerts grouped by timeframe (4H, 1D, 1W) and condition (>90 / <10).
 * Splits into multiple messages if content exceeds Telegram's 4096-char limit.
 *
 * @param {Array} alerts
 * @param {string} iranTimeStr
 * @returns {string[]}
 */
function formatAlertMessages(alerts, iranTimeStr) {
  if (!alerts || alerts.length === 0) return [];

  const header = `📊 <b>هشدار اشباع RSI(2)</b>\n🕒 <i>${escapeHtml(iranTimeStr)} (به وقت ایران)</i>`;
  const timeframeOrder = ['240', 'D', 'W'];
  const timeframeTitles = {
    '240': '⏱ تایم‌فریم ۴ ساعته (4H)',
    D: '⏱ تایم‌فریم روزانه (1D)',
    W: '⏱ تایم‌فریم هفتگی (1W)',
  };

  const lines = [];

  for (const tfCode of timeframeOrder) {
    const tfAlerts = alerts.filter((a) => a.timeframe.code === tfCode);
    if (tfAlerts.length === 0) continue;

    lines.push(`\n<b>${timeframeTitles[tfCode]}</b>`);

    const overbought = tfAlerts
      .filter((a) => a.rsi > 90)
      .sort((a, b) => b.rsi - a.rsi);
    const oversold = tfAlerts
      .filter((a) => a.rsi < 10)
      .sort((a, b) => a.rsi - b.rsi);

    if (overbought.length > 0) {
      lines.push('🔴 <b>اشباع خرید (RSI &gt; 90):</b>');
      for (const item of overbought) {
        lines.push(
          `• <b>${escapeHtml(item.asset.name)}</b> — RSI: <code>${item.rsi.toFixed(2)}</code> | Close: <code>${formatPrice(item.close)}</code>`,
        );
      }
    }

    if (oversold.length > 0) {
      lines.push('🟢 <b>اشباع فروش (RSI &lt; 10):</b>');
      for (const item of oversold) {
        lines.push(
          `• <b>${escapeHtml(item.asset.name)}</b> — RSI: <code>${item.rsi.toFixed(2)}</code> | Close: <code>${formatPrice(item.close)}</code>`,
        );
      }
    }
  }

  const messages = [];
  let current = header;

  for (const line of lines) {
    if (current.length + line.length + 1 > MAX_TELEGRAM_LENGTH) {
      messages.push(current);
      current = `${header}\n${line}`;
    } else {
      current += `\n${line}`;
    }
  }

  if (current !== header) {
    messages.push(current);
  }

  return messages;
}

/**
 * Send formatted HTML messages via Telegram Bot API (`sendMessage` only).
 * Never touches `getUpdates` or `setWebhook`, avoiding conflicts with other bots.
 *
 * @param {string} token
 * @param {string[]} chatIds
 * @param {string[]} messages
 * @returns {Promise<void>}
 */
async function sendTelegramAlerts(token, chatIds, messages) {
  if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN is missing');
  }
  if (!chatIds || chatIds.length === 0) {
    throw new Error('TELEGRAM_CHAT_IDS is empty');
  }
  if (!messages || messages.length === 0) return;

  const url = `https://api.telegram.org/bot${token}/sendMessage`;

  for (const chatId of chatIds) {
    for (const text of messages) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });

      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        throw new Error(
          `Telegram API error for chat ${chatId}: ${response.status} ${JSON.stringify(payload)}`,
        );
      }
    }
  }
}

module.exports = {
  escapeHtml,
  formatPrice,
  formatAlertMessages,
  sendTelegramAlerts,
};
