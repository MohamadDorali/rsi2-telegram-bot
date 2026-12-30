# RSI(2) Extremes Telegram Bot

Automated GitHub Actions scanner that monitors **58 financial instruments** across **4H, 1D, and 1W** timeframes using TradingView WebSocket data (`@mathieuc/tradingview`) and sends Telegram alerts whenever a closed candle simultaneously finishes in **overbought** (`RSI(2) > 90` and `RSI(14) > 70`) or **oversold** (`RSI(2) < 10` and `RSI(14) < 30`).

## Covered Assets (58 Total)
- **Forex (40 pairs):** All 7 majors, 21 crosses, and 12 exotic pairs (`OANDA:*` / TradingView feeds)
- **Metals (6):** Gold, Silver, Copper, Platinum, Palladium, Nickel
- **Agricultural Commodities (5):** Wheat, Soybeans, Corn, Cocoa, Coffee
- **Oil (2):** Brent (`TVC:UKOIL`), WTI (`TVC:USOIL`)
- **Crypto (2):** Bitcoin (`BINANCE:BTCUSDT`), Ethereum (`BINANCE:ETHUSDT`)
- **Indices (3):** Nasdaq 100, S&P 500, DAX

## Architecture & Scheduling
- **Zero broker API keys required:** Fetches OHLCV bars via TradingView's public WebSocket.
- **Exact Wilder's RSI(2) & RSI(14):** Drops currently forming candles and computes Wilder's RMA RSI on closed bars only (250-bar fetch window for RMA convergence).
- **Quiet Hours:** Automatically skips scans between `00:00` and `08:00` `Asia/Tehran` (IRST) unless manually triggered with `ignore_quiet_hours: true`.
- **Deduplication:** Persists alerted candle timestamps in GitHub Actions cache (`state.json`) so the same candle close is never alerted twice.
- **Telegram Safety:** Only invokes `sendMessage` (never `getUpdates` or `setWebhook`), preventing conflicts with other bots sharing the same bot token.
- **Trigger:** Invoked via `workflow_dispatch` from `cron-job.org` at exact candle-close offsets in `Asia/Tehran`.

## Required GitHub Secrets
- `TELEGRAM_BOT_TOKEN`: Telegram bot token from `@BotFather`
- `TELEGRAM_CHAT_IDS`: Comma-separated Telegram chat IDs

## Local Commands
```bash
npm install
npm test
npm run verify-symbols
npm run dry-run
```
