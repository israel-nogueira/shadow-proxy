#!/usr/bin/env node
// Headless test runner for shadow-proxy — the repo's CI gate, zero dependencies.
//
// Loads test-suit.html in headless Chromium (--dump-dom + --virtual-time-budget),
// auto-runs runAll() and extracts the per-test results from the dumped DOM.
//
// Usage:
//   node test/run-headless.js                  # runs suite against src AND min build
//   node test/run-headless.js --lib shadow-proxy.min.js
//   CHROME_BIN=/path/to/chrome node test/run-headless.js
//
// Exit code: 0 when every test passes, 1 on test failures, 2 on harness errors.
//
// NOTE: --virtual-time-budget fast-forwards timers, so wall-clock perf asserts
// inside the suite pass vacuously here. This gate proves correctness; real-time
// perf stays a manual check (see README).

'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..');
const SUITE = path.join(ROOT, 'test-suit.html');
const BUDGET_MS = 300000;
const SPAWN_TIMEOUT_MS = 420000;

function findChrome() {
  if (process.env.CHROME_BIN) {
    if (fs.existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
    throw new Error('CHROME_BIN points nowhere: ' + process.env.CHROME_BIN);
  }
  const names = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'msedge', 'chrome'];
  for (const name of names) {
    try {
      const r = spawnSync(name, ['--version'], { encoding: 'utf8', timeout: 15000, windowsHide: true });
      if (r && r.status === 0 && /chrome|chromium|edge/i.test(String(r.stdout || ''))) return name;
    } catch (e) { /* try next */ }
  }
  const paths = [];
  if (process.platform === 'win32') {
    const pf = [process.env['ProgramFiles'], process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA];
    for (const base of pf) {
      if (!base) continue;
      paths.push(path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'));
      paths.push(path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'));
    }
  }
  if (process.platform === 'darwin') {
    paths.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
    paths.push('/Applications/Chromium.app/Contents/MacOS/Chromium');
  }
  for (const p of paths) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

function buildPage(libFile, keep) {
  if (!fs.existsSync(SUITE)) throw new Error('suite not found: ' + SUITE);
  const libPath = path.join(ROOT, libFile);
  if (!fs.existsSync(libPath)) throw new Error('lib not found: ' + libPath);
  let html = fs.readFileSync(SUITE, 'utf8');
  html = html.replace(/src="\.\/shadow-proxy(\.min)?\.js"/g, 'src="' + pathToFileURL(libPath).href + '"');
  html = html.replace(/<link\s[^>]*?googleapis[\s\S]*?rel="stylesheet">/, '');
  const autorun = [
    '<script>',
    'window.addEventListener("load", function () {',
    '  runAll().then(function () {',
    '    var els = document.querySelectorAll(".test-item");',
    '    var items = [];',
    '    for (var k = 0; k < els.length; k++) {',
    '      var el = els[k];',
    '      var tn = el.querySelector(".test-name"), td = el.querySelector(".test-detail"), tt = el.querySelector(".test-time");',
    '      items.push({ id: el.id, ok: el.className.indexOf("status-pass") !== -1,',
    '        name: tn ? tn.textContent : "", detail: td ? td.textContent.slice(0, 300) : "",',
    '        time: tt ? tt.textContent : "" });',
    '    }',
    '    var res = { total: document.getElementById("s-total").textContent,',
    '      pass: document.getElementById("s-pass").textContent,',
    '      fail: document.getElementById("s-fail").textContent,',
    '      time: document.getElementById("s-time").textContent, lib: "' + libFile + '", items: items };',
    '    try {',
    '      var pre = document.createElement("pre");',
    '      pre.id = "auto-results";',
    '      pre.textContent = "AUTOSTART" + btoa(unescape(encodeURIComponent(JSON.stringify(res)))) + "AUTOEND";',
    '      document.body.innerHTML = "";',
    '      document.body.appendChild(pre);',
    '    } catch (e) { document.title = "SERIALIZE-FAIL " + e.message; }',
    '  }).catch(function (e) { document.title = "RUNALL-FAIL " + (e && e.message); });',
    '});',
    '</script>',
    '</body>',
  ].join('\n');
  if (html.indexOf('</body>') === -1) throw new Error('suite has no </body> marker');
  html = html.replace('</body>', autorun);
  const page = path.join(keep ? ROOT : os.tmpdir(), 'sp-suite-run-' + process.pid + '.html');
  fs.writeFileSync(page, html);
  return page;
}

function extractTitle(out) {
  const m = /<title>([^<]*)<\/title>/.exec(out || '');
  return m ? m[1] : '';
}

function runOnce(chrome, libFile, keep) {
  const page = buildPage(libFile, keep);
  const profile = path.join(os.tmpdir(), 'sp-suite-prof-' + process.pid + '-' + Date.now());
  const args = [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run',
    '--no-default-browser-check', '--disable-extensions', '--mute-audio',
    '--allow-file-access-from-files', '--user-data-dir=' + profile,
    '--virtual-time-budget=' + BUDGET_MS, '--dump-dom', pathToFileURL(page).href,
  ];
  let r;
  try {
    r = spawnSync(chrome, args, { encoding: 'utf8', timeout: SPAWN_TIMEOUT_MS, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
  } finally {
    try { if (!keep) fs.unlinkSync(page); } catch (e) { /* ignore */ }
    try { if (typeof fs.rmSync === 'function') fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* ignore */ }
  }
  if (!r || r.error) throw new Error('browser launch failed: ' + ((r && r.error && r.error.message) || 'unknown'));
  const out = r.stdout || '';
  const a = out.indexOf('AUTOSTART');
  const b = out.indexOf('AUTOEND');
  if (a === -1 || b === -1 || b <= a) {
    throw new Error('results markers missing (stdout=' + out.length + 'b, title="' + extractTitle(out) + '")');
  }
  let res;
  try {
    res = JSON.parse(Buffer.from(out.slice(a + 9, b), 'base64').toString('utf8'));
  } catch (e) {
    throw new Error('results parse failed: ' + e.message);
  }
  const fails = (res.items || []).filter(function (t) { return !t.ok; });
  console.log('LIB=' + res.lib + ' TOTAL=' + res.total + ' PASS=' + res.pass + ' FAIL=' + res.fail + ' TIME=' + res.time);
  fails.forEach(function (t) {
    console.log('FAILED [' + t.id + '] ' + t.name + ' :: ' + t.detail);
  });
  return fails.length;
}

function main() {
  const argv = process.argv.slice(2);
  let libs = ['shadow-proxy.js', 'shadow-proxy.min.js'];
  let keep = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--lib' && argv[i + 1]) { libs = [argv[i + 1]]; i++; }
    else if (argv[i] === '--keep') { keep = true; }
    else if (argv[i] === '--help' || argv[i] === '-h') {
      console.log('usage: node test/run-headless.js [--lib <file>] [--keep]');
      return 0;
    }
    else { console.error('unknown arg: ' + argv[i]); return 2; }
  }
  let chrome;
  try {
    chrome = findChrome();
  } catch (e) {
    console.error('error: ' + e.message);
    return 2;
  }
  if (!chrome) {
    console.error('error: no Chromium/Chrome/Edge binary found; set CHROME_BIN to one.');
    return 2;
  }
  let failures = 0;
  for (const lib of libs) {
    try {
      failures += runOnce(chrome, lib, keep);
    } catch (e) {
      console.error('HARNESS-FAIL [' + lib + '] ' + e.message);
      return 2;
    }
  }
  if (failures === 0) console.log('OK all suites green');
  return failures === 0 ? 0 : 1;
}

process.exit(main());
