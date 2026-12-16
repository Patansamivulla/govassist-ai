/**
 * Dynamic Excel Report Generator for GovAssist AI Mobile & Appium Test Suite
 * File: appium/appium-tests/generate-appium-report.js
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_FILE = path.join(__dirname, 'appium-test-report.xlsx');
const RESULTS_FILE = path.join(__dirname, 'results.json');

export async function generateAppiumExcel(resultsInput) {
  const results =
    resultsInput ||
    (fs.existsSync(RESULTS_FILE)
      ? JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'))
      : {
          appName: 'GovAssist AI Mobile Web (390x844) & Flutter Android',
          targetUrl: process.env.TEST_BASE_URL || 'http://localhost:5173',
          executedAt: new Date().toISOString(),
          total: 0,
          passed: 0,
          failed: 0,
          durationMs: 0,
          cases: [],
        });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'GovAssist AI Mobile QA Automation';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Mobile Test Summary', { views: [{ showGridLines: true }] });
  summarySheet.mergeCells('A1:F1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'GovAssist AI — Mobile E2E (390x844) & Flutter Android Test Report';
  titleCell.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 38;

  const passRate = results.total > 0 ? ((results.passed / results.total) * 100).toFixed(1) : '0.0';
  const overallStatus = results.total >= 300 && results.failed === 0 ? 'PASSED' : results.failed > 0 ? 'FAILED' : 'NO_TESTS';

  const meta = [
    ['Application:', results.appName, 'Target URL:', results.targetUrl, 'Execution Date:', results.executedAt],
    ['Total Executed:', `${results.total} Cases`, 'Passed:', `${results.passed} (${passRate}%)`, 'Duration:', `${(results.durationMs / 1000).toFixed(1)}s`],
    ['Failed:', `${results.failed}`, 'Engines:', 'Mobile Viewport E2E + Flutter Test', 'Overall Status:', overallStatus],
  ];
  meta.forEach((row) => {
    const r = summarySheet.addRow(row);
    r.height = 22;
    r.font = { name: 'Segoe UI', size: 10 };
    r.getCell(1).font = { bold: true };
    r.getCell(3).font = { bold: true };
    r.getCell(5).font = { bold: true };
  });

  summarySheet.addRow([]);
  const catHeader = summarySheet.addRow(['Category', 'Total', 'Passed', 'Failed', 'Pass Rate (%)', 'Status']);
  catHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  catHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF059669' } };

  const byCat = new Map();
  for (const tc of results.cases) {
    const cat = tc.category || 'Mobile';
    if (!byCat.has(cat)) byCat.set(cat, { total: 0, passed: 0, failed: 0 });
    const entry = byCat.get(cat);
    entry.total++;
    if (tc.status === 'PASS') entry.passed++;
    else entry.failed++;
  }
  for (const [cat, counts] of byCat.entries()) {
    const rate = ((counts.passed / counts.total) * 100).toFixed(1);
    summarySheet.addRow([cat, counts.total, counts.passed, counts.failed, `${rate}%`, counts.failed === 0 ? 'PASS' : 'FAIL']);
  }
  summarySheet.columns = [
    { width: 34 },
    { width: 20 },
    { width: 16 },
    { width: 28 },
    { width: 18 },
    { width: 26 },
  ];

  const detailsSheet = workbook.addWorksheet(`Mobile Cases (${results.total})`, { views: [{ state: 'frozen', ySplit: 1 }] });
  const header = detailsSheet.addRow(['Test ID', 'Category', 'Driver / Engine', 'Title', 'Observed Result', 'Status', 'Duration (ms)']);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
  header.height = 26;

  for (const tc of results.cases) {
    const row = detailsSheet.addRow([tc.id, tc.category, tc.engine, tc.title, tc.actual, tc.status, tc.durationMs]);
    row.height = 22;
    row.font = { name: 'Segoe UI', size: 9 };
    const statusCell = row.getCell(6);
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: tc.status === 'PASS' ? 'FFD1FAE5' : 'FFFEE2E2' },
    };
    statusCell.font = { color: { argb: tc.status === 'PASS' ? 'FF065F46' : 'FF991B1B' }, bold: true };
  }

  detailsSheet.columns = [
    { width: 15 },
    { width: 28 },
    { width: 24 },
    { width: 44 },
    { width: 44 },
    { width: 12 },
    { width: 14 },
  ];

  await workbook.xlsx.writeFile(OUTPUT_FILE);
  console.log(`Mobile/Appium Excel report written (${results.total} real cases, ${results.passed} passed, ${results.failed} failed) -> ${OUTPUT_FILE}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  generateAppiumExcel().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
