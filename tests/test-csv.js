const fs = require('fs'), path = require('path');
const { parseCsv } = require('./harness.js');
const text = fs.readFileSync(path.join(__dirname, '..', 'dsa-problems.csv'), 'utf8');
const rows = parseCsv(text).filter(r => r.length > 1);
const head = rows[0], data = rows.slice(1);
const slug = u => u.match(/problems\/([a-z0-9-]+)\/$/)[1];

test('header is exactly the import columns', () => eq(head, ['Problem Name', 'LeetCode URL', 'Topic', 'Difficulty', 'NeetCode 250', 'NeetCode 150', 'NeetCode 75']));
test('250 problems, 7 columns each, no blank cells', () => { eq(data.length, 250); ok(data.every(r => r.length === 7 && r.every(c => c !== '' && c === c.trim())), 'blank or padded cell'); });
test('every URL is a canonical LeetCode problem URL', () => ok(data.every(r => /^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/.test(r[1])), 'bad URL'));
test('no duplicate problems (by URL or by name)', () => { eq(new Set(data.map(r => r[1])).size, 250); eq(new Set(data.map(r => r[0].toLowerCase())).size, 250); });
test('membership flags are TRUE/FALSE only', () => ok(data.every(r => [4, 5, 6].every(i => r[i] === 'TRUE' || r[i] === 'FALSE'))));
test('set sizes: 250 / 150 / 75', () => { eq(data.filter(r => r[4] === 'TRUE').length, 250); eq(data.filter(r => r[5] === 'TRUE').length, 150); eq(data.filter(r => r[6] === 'TRUE').length, 75); });
test('overlap: 75 ⊂ 150 ⊂ 250', () => { ok(data.every(r => r[6] !== 'TRUE' || r[5] === 'TRUE'), '75 not in 150'); ok(data.every(r => r[5] !== 'TRUE' || r[4] === 'TRUE'), '150 not in 250'); });
test('difficulty is Easy / Medium / Hard; NeetCode 250 has 60 / 155 / 35', () => {
  ok(data.every(r => ['Easy', 'Medium', 'Hard'].includes(r[3])));
  eq(['Easy', 'Medium', 'Hard'].map(d => data.filter(r => r[3] === d).length), [60, 155, 35]);
});
test('18 NeetCode topics with the counts shown on neetcode.io', () => {
  const c = {}; data.forEach(r => { c[r[2]] = (c[r[2]] || 0) + 1; });
  eq(c, { 'Arrays & Hashing': 22, 'Two Pointers': 13, 'Sliding Window': 9, 'Binary Search': 14, 'Linked List': 14, 'Stack': 14, 'Trees': 23, 'Tries': 4, 'Backtracking': 17, 'Heap / Priority Queue': 12, 'Graphs': 21, 'Advanced Graphs': 10, '1-D Dynamic Programming': 17, '2-D Dynamic Programming': 16, 'Greedy': 14, 'Intervals': 7, 'Bit Manipulation': 10, 'Math & Geometry': 13 });
});
test('names containing commas are quoted correctly (e.g. Pow(x, n))', () => { ok(text.includes('"Pow(x, n)",https://leetcode.com/problems/powx-n/')); ok(data.some(r => r[0] === 'Pow(x, n)')); });
test('spot checks against neetcode.io', () => {
  const by = {}; data.forEach(r => { by[slug(r[1])] = r; });
  eq(by['two-sum'].slice(2), ['Arrays & Hashing', 'Easy', 'TRUE', 'TRUE', 'TRUE']);
  eq(by['concatenation-of-array'].slice(4), ['TRUE', 'FALSE', 'FALSE']);
  eq(by['trapping-rain-water'].slice(3), ['Hard', 'TRUE', 'TRUE', 'FALSE']);
  eq(by['lru-cache'].slice(4), ['TRUE', 'TRUE', 'FALSE']);
  eq(by['alien-dictionary'].slice(4), ['TRUE', 'TRUE', 'TRUE']);
  eq(by['sum-of-all-subset-xor-totals'][0], 'Sum of All Subsets XOR Total');
});
test('file ends with a newline and uses \\n line endings', () => { ok(text.endsWith('\n')); ok(!text.includes('\r')); });
