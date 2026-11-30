// Problem statement scraping: LeetCode GraphQL (+ NeetCode for the 7 Premium problems), tested on saved real responses for all 250.
const create = require('./harness.js');
const H = o => create(Object.assign({ today: '2026-11-28' }, o || {}));
const plain = x => JSON.parse(JSON.stringify(x));
const PREMIUM = ['encode-and-decode-strings', 'walls-and-gates', 'graph-valid-tree', 'number-of-connected-components-in-an-undirected-graph', 'alien-dictionary', 'meeting-rooms', 'meeting-rooms-ii'];

test('all 250 problems get a clean statement (243 from LeetCode, 7 Premium ones from NeetCode)', () => {
  const { ctx } = H();
  const keys = plain(ctx.getAppData()).problems.map(p => p.key);
  const src = { leetcode: 0, neetcode: 0 }, problems = [];
  keys.forEach(k => {
    const st = plain(ctx.getStatement(k));
    if (!st.ok) { problems.push(k + ': ' + st.message); return; }
    src[st.source]++;
    const t = st.text;
    if (t.length < 150) problems.push(k + ': too short');
    if (/<\/?[a-z][a-z0-9]*[\s>\/]/i.test(t.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, ''))) problems.push(k + ': html left');
    if (/&(nbsp|lt|gt|amp|quot|le|ge|#\d+);/.test(t)) problems.push(k + ': entity left');
    if (!/example/i.test(t)) problems.push(k + ': no example');
    if (/\u0000/.test(t)) problems.push(k + ': placeholder left');
  });
  eq(problems, []);
  eq(src, { leetcode: 243, neetcode: 7 });
  PREMIUM.forEach(k => eq(plain(ctx.getStatement(k)).source, 'neetcode', k));
});
test('statement text keeps the important details: powers, code, lists and hints', () => {
  const { ctx } = H();
  const ts = plain(ctx.getStatement('two-sum'));
  eq([ts.number, ts.title, ts.difficulty, ts.paid], ['1', 'Two Sum', 'Easy', false]);
  ok(ts.text.startsWith('You are given an array of integers `nums` and an integer `target`'), ts.text.slice(0, 80));
  ok(ts.text.includes('`2 <= nums.length <= 10^4`'), 'constraints with powers');
  ok(ts.text.includes('`-10^9 <= nums[i] <= 10^9`'));
  ok(ts.text.includes('**Example 1:**') && ts.text.includes('**Input:** `nums = [2,7,11,15], target = 9`'));
  ok(ts.text.includes('Follow-up:') || ts.text.includes('Follow-up'), 'follow-up kept');
  ok(ts.tags.includes('Hash Table'));
  const lru = plain(ctx.getStatement('lru-cache'));
  ok(lru.text.includes('`LRUCache(int capacity)`') && /\n- /.test(lru.text), 'bullet list kept');
  const enc = plain(ctx.getStatement('encode-and-decode-strings'));
  ok(enc.text.includes('Design an algorithm to encode **a list of strings** to **a string**'), enc.text.slice(0, 120));
  ok(enc.text.includes('```\nString encode(List<String> strs) {'), 'code block kept from NeetCode');
  ok(!enc.text.includes('Solutions and other content'), 'only the question block is used');
  const rev = plain(ctx.getStatement('reverse-linked-list'));
  ok(rev.text.includes('[image]'), 'images are marked, not dropped silently');
  ok(plain(ctx.getStatement('3sum')).hints.length >= 1, 'official LeetCode hints come along');
});
test('statements are cached for 6 hours (one network call per problem)', () => {
  const { ctx, webFetches, cacheStore } = H();
  ctx.getStatement('two-sum'); ctx.getStatement('two-sum'); ctx.getStatement('two-sum');
  eq(webFetches.length, 1);
  ok(cacheStore['stmt:two-sum']);
});
test('failures are explained and retried: LeetCode down → one retry; Premium without fallback → clear message', () => {
  let n = 0;
  const h = H();
  h.ctx.__web = url => /leetcode/.test(url) ? (++n === 1 ? { getResponseCode: () => 503, getContentText: () => '' } : null) : null;
  eq(plain(h.ctx.getStatement('two-sum')).ok, true, 'second attempt succeeds');
  eq(n, 2);
  const h2 = H();
  h2.ctx.__web = url => /leetcode/.test(url) ? { getResponseCode: () => 403, getContentText: () => 'blocked' } : null;
  const st = plain(h2.ctx.getStatement('two-sum'));
  eq([st.ok, st.message], [false, 'LeetCode answered HTTP 403.']);
  eq(h2.cacheStore['stmt:two-sum'], undefined, 'failures are not cached');
  const h3 = H();
  h3.ctx.__web = url => /neetcode/.test(url) ? { getResponseCode: () => 200, getContentText: () => '<html>redesigned page</html>' } : null;
  const prem = plain(h3.ctx.getStatement('meeting-rooms'));
  eq([prem.ok, prem.paid], [false, true]);
  ok(/Premium/.test(prem.message));
  const h4 = H();
  h4.ctx.__web = () => { throw new Error('DNS error'); };
  eq(plain(h4.ctx.getStatement('two-sum')).message, 'Could not reach LeetCode.');
});
test('access: strangers cannot fetch statements', () => {
  const { ctx } = H();
  ctx.__email = 'stranger@gmail.com';
  throws(() => ctx.getStatement('two-sum'), /access/);
});
test('getStatement never throws for fetch problems (the page always gets an answer)', () => {
  const h = H();
  h.ctx.__web = () => { throw new Error('Service invoked too many times'); };
  const st = plain(h.ctx.getStatement('two-sum'));
  eq(st.ok, false); ok(/Could not reach LeetCode/.test(st.message));
  const h2 = H();
  h2.ctx.CacheService.getScriptCache = () => { throw new Error('Cache unavailable'); };
  const st2 = plain(h2.ctx.getStatement('two-sum'));
  eq(st2.ok, false); ok(/Could not load the statement: Cache unavailable/.test(st2.message));
  eq(plain(h.ctx.getAppData()).version, '2026.11.30-1');
});
test('4xx answers from LeetCode are not retried (fast failure)', () => {
  let n = 0;
  const h = H();
  h.ctx.__web = url => /leetcode/.test(url) ? (n++, { getResponseCode: () => 429, getContentText: () => '' }) : null;
  eq(plain(h.ctx.getStatement('two-sum')).message, 'LeetCode answered HTTP 429.');
  eq(n, 1);
});
