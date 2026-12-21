#!/usr/bin/env node
// Multi-browser gate for shadow-proxy (real-time runs via Playwright).
//
// Runs the full test-suit.html with REAL timers in chromium/firefox/webkit,
// which also exercises the suite's perf asserts honestly (the fast
// test/run-headless.js gate uses virtual time and passes those vacuously).
//
// The matrix runs the SOURCE build only: min-vs-src equivalence is already
// proven by the headless gate on every run; engines are the variable here.
//
// Usage:
//   node test/run-matrix.js [firefox|webkit|chromium ...] [--lib <file>]
//   node test/run-matrix.js --executable-path /path/to/browser firefox
//
// Requires: npm install (playwright devDependency) and at least one browser:
//   npx playwright install firefox webkit
//
// Exit code: 0 when every test passes, 1 on test failures, 2 on harness errors.

'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const SUITE = path.join(ROOT, 'test-suit.html');
const RUN_TIMEOUT_MS = 600000;
const LAUNCH_TIMEOUT_MS = 120000;

let playwright;
try {
  // eslint-disable-next-line global-require
  playwright = require('playwright');
} catch (e) {
  console.error('error: playwright devDependency missing; run `npm install` first.');
  process.exit(2);
}

const EXTRACT = `(() => {
  const els = document.querySelectorAll('.test-item');
  const items = [];
  for (let k = 0; k < els.length; k++) {
    const el = els[k];
    const tn = el.querySelector('.test-name'), td = el.querySelector('.test-detail'), tt = el.querySelector('.test-time');
    items.push({ id: el.id, ok: el.className.indexOf('status-pass') !== -1,
      name: tn ? tn.textContent : '', detail: td ? td.textContent.slice(0, 300) : '',
      time: tt ? tt.textContent : '' });
  }
  return { total: document.getElementById('s-total').textContent,
    pass: document.getElementById('s-pass').textContent,
    fail: document.getElementById('s-fail').textContent,
    time: document.getElementById('s-time').textContent, items: items };
})()`;

async function runOnce(browserName, libFile, executablePath) {
  const entry = playwright[browserName];
  if (!entry || typeof entry.launch !== 'function') throw new Error('unknown browser: ' + browserName);
  const libPath = path.join(ROOT, libFile);
  if (!fs.existsSync(libPath)) throw new Error('lib not found: ' + libPath);
  if (!fs.existsSync(SUITE)) throw new Error('suite not found: ' + SUITE);
  // Matrix pins the lib under test by rewriting the suite's script tag into a
  // temp copy; the transform is byte-identical otherwise (same as CI gate).
  let html = fs.readFileSync(SUITE, 'utf8');
  html = html.replace(/src="\.\/shadow-proxy(\.min)?\.js"/g, 'src="' + pathToFileURL(libPath).href + '"');
  const pageFile = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'sp-matrix-')), 'suite.html');
  fs.writeFileSync(pageFile, html);
  const launchOpts = { headless: true, timeout: LAUNCH_TIMEOUT_MS };
  if (executablePath) launchOpts.executablePath = executablePath;
  // Chromium sandbox breaks in root containers; test pages only.
  if (browserName === 'chromium') launchOpts.args = ['--no-sandbox', '--disable-gpu'];
  let browser;
  try {
    browser = await entry.launch(launchOpts);
  } catch (e) {
    throw new Error('launch(' + browserName + ') failed: ' + (e.message || e).split('\n')[0] +
      ' — try `npx playwright install ' + browserName + '`');
  }
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(RUN_TIMEOUT_MS);
    await page.goto(pathToFileURL(pageFile).href);
    await page.evaluate(() => window.runAll());
    const res = await page.evaluate(EXTRACT);
    const fails = (res.items || []).filter((t) => !t.ok);
    console.log('BROWSER=' + browserName + ' LIB=' + libFile +
      ' TOTAL=' + res.total + ' PASS=' + res.pass + ' FAIL=' + res.fail + ' TIME=' + res.time);
    fails.forEach((t) => console.log('FAILED [' + t.id + '] ' + t.name + ' :: ' + t.detail));
    return fails.length;
  } finally {
    await browser.close().catch(() => {});
    try { fs.unlinkSync(pageFile); } catch (e) { /* ignore */ }
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const browsers = [];
  let lib = 'shadow-proxy.js';
  let executablePath = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lib' && argv[i + 1]) { lib = argv[i + 1]; i++; }
    else if (argv[i] === '--executable-path' && argv[i + 1]) { executablePath = argv[i + 1]; i++; }
    else if (argv[i] === '--help' || argv[i] === '-h') {
      console.log('usage: node test/run-matrix.js [firefox|webkit|chromium ...] [--lib <file>] [--executable-path <bin>]');
      return 0;
    }
    else if (argv[i].startsWith('--')) { console.error('unknown arg: ' + argv[i]); return 2; }
    else browsers.push(argv[i]);
  }
  const targets = browsers.length ? browsers : ['firefox', 'webkit'];
  let failures = 0;
  for (const b of targets) {
    try {
      failures += await runOnce(b, lib, executablePath);
    } catch (e) {
      console.error('HARNESS-FAIL [' + b + '] ' + e.message);
      return 2;
    }
  }
  if (failures === 0) console.log('OK matrix green: ' + targets.join(', '));
  return failures === 0 ? 0 : 1;
}

main().then((code) => process.exit(code), (e) => { console.error('HARNESS-FAIL ' + (e && e.message)); process.exit(2); });
