/**
 * Dynamic Excel Report Generator for GovAssist AI Selenium E2E Test Suite
 * File: selenium/generate-selenium-report.js
 */

import ExcelJS from 'exceljs';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_FILE = path.join(__dirname, 'selenium-test-report.xlsx');
const RESULTS_FILE = path.join(__dirname, 'results.json');

export async function generateSeleniumExcel(resultsInput) {
  const results =
    resultsInput ||
    (fs.existsSync(RESULTS_FILE)
      ? JSON.parse(fs.readFileSync(RESULTS_FILE, 'utf8'))
      : {
          appName: 'GovAssist AI — National Government Scheme Platform',
          baseUrl: process.env.TEST_BASE_URL || 'http://localhost:5173',
          browser: 'Google Chrome (Headless Selenium WebDriver)',
          executedAt: new Date().toISOString(),
          total: 0,
          passed: 0,
          failed: 0,
          durationMs: 0,
          cases: [],
        });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'GovAssist AI QA Automation';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Test Summary', { views: [{ showGridLines: true }] });
  summarySheet.mergeCells('A1:F1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'GovAssist AI Web Frontend — Selenium E2E Test Report';
  titleCell.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B4F9C' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  summarySheet.getRow(1).height = 38;

  const passRate = results.total > 0 ? ((results.passed / results.total) * 100).toFixed(1) : '0.0';
  const overallStatus = results.total >= 300 && results.failed === 0 ? 'PASSED' : results.failed > 0 ? 'FAILED' : 'NO_TESTS';

  const meta = [
    ['Application:', results.appName, 'Target URL:', results.baseUrl, 'Execution Date:', results.executedAt],
    ['Browser:', results.browser, 'Total Executed:', `${results.total} Cases`, 'Duration:', `${(results.durationMs / 1000).toFixed(1)}s`],
    ['Passed:', `${results.passed} (${passRate}%)`, 'Failed:', `${results.failed}`, 'Overall Status:', overallStatus],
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
  const breakdownHeader = summarySheet.addRow(['Category', 'Total', 'Passed', 'Failed', 'Pass Rate (%)', 'Status']);
  breakdownHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  breakdownHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };

  const byCat = new Map();
  for (const tc of results.cases) {
    const cat = tc.category || 'General';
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
    { width: 32 },
    { width: 22 },
    { width: 16 },
    { width: 24 },
    { width: 18 },
    { width: 26 },
  ];

  const detailsSheet = workbook.addWorksheet(`Test Cases (${results.total})`, { views: [{ state: 'frozen', ySplit: 1 }] });
  const header = detailsSheet.addRow(['Test ID', 'Category', 'Title', 'Expected', 'Observed Result', 'Status', 'Duration (ms)']);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0B4F9C' } };
  header.height = 26;

  for (const tc of results.cases) {
    const row = detailsSheet.addRow([tc.id, tc.category, tc.title, tc.expected, tc.actual, tc.status, tc.durationMs]);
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
    { width: 42 },
    { width: 36 },
    { width: 44 },
    { width: 12 },
    { width: 14 },
  ];

  await workbook.xlsx.writeFile(OUTPUT_FILE);
  console.log(`Selenium Excel report written (${results.total} real cases, ${results.passed} passed, ${results.failed} failed) -> ${OUTPUT_FILE}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  generateSeleniumExcel().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
