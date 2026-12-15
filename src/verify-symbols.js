const { ASSETS, TIMEFRAMES } = require('./assets');
const { scanAll } = require('./scanner');

async function verify() {
  console.log(`Verifying ${ASSETS.length} assets across ${TIMEFRAMES.length} timeframes (${ASSETS.length * TIMEFRAMES.length} total checks)...`);
  const startedAt = Date.now();

  const { results, errors } = await scanAll(ASSETS, TIMEFRAMES, { concurrency: 4 });
  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);

  const fallbackHits = results.filter((r) => r.symbolUsed !== r.asset.symbol);
  if (fallbackHits.length > 0) {
    console.log('\nAssets resolved via fallback symbol:');
    for (const hit of fallbackHits) {
      console.log(`- ${hit.asset.id} (${hit.timeframe.label}): primary=${hit.asset.symbol} -> used=${hit.symbolUsed}`);
    }
  }

  console.log(`\nSummary: ${results.length}/${ASSETS.length * TIMEFRAMES.length} succeeded in ${elapsedSec}s.`);

  if (errors.length > 0) {
    console.error(`\nFailed (${errors.length}):`);
    for (const err of errors) {
      console.error(`- ${err.asset.id} (${err.timeframe.label}): ${err.error}`);
    }
    process.exit(1);
  }

  console.log(`\nAll ${ASSETS.length} assets verified across 4H, 1D, and 1W!`);
  process.exit(0);
}

verify().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
