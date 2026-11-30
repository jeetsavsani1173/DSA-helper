// Minimal in-memory mock of the Apps Script services used by src/Code.gs, so the server can be tested with Node.
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = path.join(__dirname, '..', 'src');

function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function mkSheet(name, disp) {
  disp = disp || [];
  const sh = {
    name, hidden: false, disp,
    getName: () => name,
    getLastRow() { let n = disp.length; while (n && disp[n - 1].every(v => v === '')) n--; return n; },
    getLastColumn() { return disp.reduce((m, r) => Math.max(m, r.length), 0); },
    getMaxRows: () => 1000, setFrozenRows() {}, hideSheet() { sh.hidden = true; }, clearContents() { disp.length = 0; return sh; },
    getRange(r, c, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      const rng = {
        getDisplayValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(String(((disp[r - 1 + i] || [])[c - 1 + j]) ?? '')); o.push(row); } return o; },
        getDisplayValue() { return rng.getDisplayValues()[0][0]; },
        setValues(v) {
          if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('setValues dimension mismatch');
          for (let i = 0; i < nr; i++) { while (disp.length < r + i) disp.push([]); for (let j = 0; j < nc; j++) { const x = v[i][j]; disp[r - 1 + i][c - 1 + j] = typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : String(x); } }
          return rng;
        },
        clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (disp[r - 1 + i]) disp[r - 1 + i][c - 1 + j] = ''; return rng; },
        setNumberFormat() { return rng; }, setFontWeight() { return rng; }
      };
      return rng;
    }
  };
  return sh;
}

module.exports = function create(opts) {
  opts = opts || {};
  const order = [], sheets = {};
  const add = (n, d) => { sheets[n] = mkSheet(n, d); order.push(n); return sheets[n]; };
  if (opts.catalog !== false) {
    const rows = parseCsv(fs.readFileSync(path.join(__dirname, '..', 'dsa-problems.csv'), 'utf8')).filter(r => r.length > 1);
    add(opts.catalogName || 'Problems', rows);
  }
  if (opts.seed) opts.seed(add, mkSheet);
  const ss = {
    getSheetByName: n => sheets[n] || null, getSheets: () => order.map(n => sheets[n]),
    insertSheet(n) { return add(n, []); },
    getOwner: () => ({ getEmail: () => 'owner@gmail.com' }), getUrl: () => 'https:' + '//docs.google.com/spreadsheets/d/test'
  };
  const props = Object.assign({ ALLOWED_EMAILS: 'viewer@gmail.com', EDITOR_EMAILS: 'editor@gmail.com', SPREADSHEET_ID: 'test-sheet-id-0123456789abc' }, opts.props || {});
  const fetches = [], webFetches = [];
  // LeetCode / NeetCode requests are answered from saved real responses (tests/fixtures), so tests run offline.
  const LC = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'leetcode.json'), 'utf8'));
  const NC = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'neetcode.json'), 'utf8'));
  const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => typeof body === 'string' ? body : JSON.stringify(body) });
  function web(url, o) {
    webFetches.push({ url, o });
    if (ctx.__web) { const r = ctx.__web(url, o); if (r) return r; }
    if (/leetcode\.com\/graphql/.test(url)) {
      const slug = JSON.parse(o.payload).variables.titleSlug;
      return LC[slug] ? resp(200, { data: { question: LC[slug] } }) : resp(200, { data: { question: null } });
    }
    const m = url.match(/neetcode\.io\/problems\/([^/]+)\/question/);
    if (m) return NC[m[1]] ? resp(200, NC[m[1]]) : resp(404, 'not found');
    return null;
  }
  const cacheStore = {};
  const ctx = {
    console,
    __email: 'owner@gmail.com', __today: opts.today || null, __fetch: null,
    SpreadsheetApp: { getActive: () => null, openById: () => ss },
    Session: { getActiveUser: () => ({ getEmail: () => ctx.__email }), getScriptTimeZone: () => 'Asia/Kolkata' },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    UrlFetchApp: { fetch(url, o) { o = o || {}; const w = web(url, o); if (w) return w; fetches.push({ url, o }); if (!ctx.__fetch) throw new Error('no network in tests'); return ctx.__fetch(url, o); } },
    CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] ?? null, put: (k, v) => { if (String(v).length > 100000) throw new Error('too big'); cacheStore[k] = String(v); } }) },
    Utilities: {
      sleep() {},
      parseCsv: t => parseCsv(t).filter(r => r.length > 1 || r[0] !== ''),
      formatDate(d, tz, f) {
        const p = n => String(n).padStart(2, '0');
        const day = ctx.__today || `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
        return f.includes('HH') ? `${day}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}` : day;
      }
    },
    HtmlService: {
      createTemplateFromFile(name) {
        const t = { evaluate() { const h = fs.readFileSync(path.join(SRC, name + '.html'), 'utf8').replace('<?!= bootUser ?>', t.bootUser); const o = { setTitle: () => o, addMetaTag: () => o, setFaviconUrl: () => o, html: h }; return o; } };
        return t;
      },
      createHtmlOutput(h) { const o = { setTitle: () => o, addMetaTag: () => o, html: h }; return o; }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(SRC, 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  return { ctx, sheets, props, fetches, webFetches, cacheStore, LC, NC, parseCsv };
};
module.exports.parseCsv = parseCsv;
