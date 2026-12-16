/**
 * Live Load Test Runner for GovAssist AI
 * File: load tests/load-tests/run-load-suite.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runBaselineLoadTest } from './baseline-load-test.js';
import { generateLoadTestExcel } from './generate-load-report.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const targetUrl = process.env.LOAD_TARGET_URL || 'http://localhost:5173';
  const vus = parseInt(process.env.LOAD_VUS || '100', 10);
  const durationSec = parseInt(process.env.LOAD_DURATION_SEC || '20', 10);

  const metrics = await runBaselineLoadTest({ url: targetUrl, vus, durationSec });
  const payload = {
    ...metrics,
    targetUrl,
    executedAt: new Date().toISOString(),
  };

  fs.writeFileSync(path.resolve(__dirname, '../results.json'), JSON.stringify(payload, null, 2));
  await generateLoadTestExcel(payload);

  if (metrics.totalRequests === 0 || metrics.successfulRequests === 0) {
    console.error('Load test failed: zero successful HTTP responses recorded.');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
