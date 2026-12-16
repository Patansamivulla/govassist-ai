/**
 * Real Metrics Excel Report Generator for GovAssist AI Load Test
 * File: load tests/load-tests/generate-load-report.js
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_FILE = path.join(__dirname, 'load-test-report.xlsx');
const RESULTS_FILE = path.resolve(__dirname, '../results.json');

export async function generateLoadTestExcel(metricsData) {
  const data =
    metricsData ||
    (fs.existsSync(RESULTS_FILE)
      ? JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'))
      : null);

  if (!data) {
    throw new Error('No real load test metrics provided. Run run-load-suite.mjs first.');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'GovAssist AI Performance QA';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Load Test Summary', { views: [{ showGridLines: true }] });
  summarySheet.mergeCells('A1:F1');
  const title = summarySheet.getCell('A1');
  title.value = `GovAssist AI Baseline Load Test Report (${data.vus} VUs / ${data.durationSec.toFixed(1)}s)`;
  title.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  title.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B4F9C' } };
  title.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 38;

  const successPct = data.totalRequests > 0 ? ((data.successfulRequests / data.totalRequests) * 100).toFixed(2) : '0.00';
  const failPct = data.totalRequests > 0 ? ((data.failedRequests / data.totalRequests) * 100).toFixed(2) : '0.00';
  const overall = data.failedRequests === 0 && data.latency.p95 <= 1000 ? 'PASSED' : 'WARNING';

  const metaRows = [
    ['Target:', data.targetUrl || 'http://localhost:5173', 'Concurrent VUs:', `${data.vus}`, 'Executed At:', data.executedAt || new Date().toISOString()],
    ['Duration:', `${data.durationSec.toFixed(1)}s`, 'Total Requests:', `${data.totalRequests}`, 'Throughput (RPS):', `${data.rps} req/sec`],
    ['Success Rate:', `${successPct}%`, 'Failure Rate:', `${failPct}%`, 'Assessment:', overall],
  ];
  metaRows.forEach((row) => {
    const r = summarySheet.addRow(row);
    r.height = 22;
    r.font = { name: 'Segoe UI', size: 10 };
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
    r.getCell(5).font = { bold: true };
  });

  summarySheet.addRow([]);
  const latHeader = summarySheet.addRow(['Latency Metric', 'Observed Value', 'Target SLA', 'Status']);
  latHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  latHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };

  const latencyTable = [
    ['Minimum Latency', `${data.latency.min} ms`, '<= 150 ms', data.latency.min <= 150 ? 'PASS' : 'WARN'],
    ['Average Latency (Mean)', `${data.latency.avg} ms`, '<= 300 ms', data.latency.avg <= 300 ? 'PASS' : 'WARN'],
    ['Median (p50)', `${data.latency.p50} ms`, '<= 250 ms', data.latency.p50 <= 250 ? 'PASS' : 'WARN'],
    ['90th Percentile (p90)', `${data.latency.p90} ms`, '<= 600 ms', data.latency.p90 <= 600 ? 'PASS' : 'WARN'],
    ['95th Percentile (p95)', `${data.latency.p95} ms`, '<= 1000 ms', data.latency.p95 <= 1000 ? 'PASS' : 'WARN'],
    ['99th Percentile (p99)', `${data.latency.p99} ms`, '<= 1500 ms', data.latency.p99 <= 1500 ? 'PASS' : 'WARN'],
    ['Maximum Latency', `${data.latency.max} ms`, '<= 2500 ms', data.latency.max <= 2500 ? 'PASS' : 'WARN'],
  ];
  latencyTable.forEach((row) => summarySheet.addRow(row));

  summarySheet.addRow([]);
  const codeHeader = summarySheet.addRow(['HTTP Status Code', 'Count', 'Share (%)']);
  codeHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  codeHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF475569' } };
  Object.entries(data.statusCodes || {}).forEach(([code, count]) => {
    const pct = data.totalRequests > 0 ? ((count / data.totalRequests) * 100).toFixed(2) : '0.00';
    summarySheet.addRow([code, count, `${pct}%`]);
  });

  summarySheet.columns = [{ width: 28 }, { width: 24 }, { width: 18 }, { width: 18 }, { width: 22 }, { width: 28 }];

  const tsSheet = workbook.addWorksheet('Observed Per-Second Metrics', { views: [{ state: 'frozen', ySplit: 1 }] });
  const tsHeader = tsSheet.addRow(['Second (s)', 'Requests', 'Min Latency (ms)', 'Avg Latency (ms)', 'Max Latency (ms)']);
  tsHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  tsHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B4F9C' } };

  const buckets = Object.entries(data.perSecondBuckets || {}).sort((a, b) => Number(a[0]) - Number(b[0]));
  for (const [sec, b] of buckets) {
    const lats = b.latencies || [];
    const avg = lats.length ? Math.round(lats.reduce((x, y) => x + y, 0) / lats.length) : 0;
    const min = lats.length ? Math.min(...lats) : 0;
    const max = lats.length ? Math.max(...lats) : 0;
    tsSheet.addRow([Number(sec) + 1, b.reqs, min, avg, max]);
  }
  tsSheet.columns = [{ width: 14 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 18 }];

  await workbook.xlsx.writeFile(OUTPUT_FILE);
  console.log(`Load Test Excel report written (${data.totalRequests} real requests, ${data.rps} RPS) -> ${OUTPUT_FILE}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  generateLoadTestExcel().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
