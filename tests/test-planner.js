// Planner algorithm (the PLANNER-START…END block of Index.html), run on the real NeetCode list.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { parseCsv } = require('./harness.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'Index.html'), 'utf8');
const code = html.slice(html.indexOf('/* PLANNER-START'), html.indexOf('/* PLANNER-END */'));
const ctx = {};
vm.createContext(ctx);
vm.runInContext(code + '\nthis.buildPlan = buildPlan; this.INFO = PLAN_STRATEGY_INFO;', ctx);
const rows = parseCsv(fs.readFileSync(path.join(__dirname, '..', 'dsa-problems.csv'), 'utf8')).slice(1).filter(r => r.length > 1);
const list = set => rows.filter(r => r[set] === 'TRUE').map((r, i) => ({ key: r[1].match(/problems\/([^/]+)/)[1], name: r[0], topic: r[2], difficulty: r[3], order: i }));
const n150 = list(5), n75 = list(6);
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = s => (new Date(s + 'T00:00:00Z').getUTCDay() + 6) % 7;
const plan = (queue, o) => JSON.parse(JSON.stringify(ctx.buildPlan(queue, Object.assign({ start: '2026-11-30', addDays, capacity: () => 3, load: () => 0, strategy: 'balanced' }, o))));
const count = (p, d) => p.days.map(x => x.mix.filter(m => m === d).length);

test('4 strategies are offered with an explanation each', () => eq(Object.keys(ctx.INFO), ['balanced', 'roadmap', 'weak', 'easyfirst']));
const W = { Easy: 1, Medium: 2, Hard: 3 };
const effort = p => p.days.map(d => d.mix.reduce((a, m) => a + W[m], 0));
const sd = e => { const m = e.reduce((a, b) => a + b, 0) / e.length; return Math.sqrt(e.reduce((a, b) => a + (b - m) ** 2, 0) / e.length); };
test('balanced mix: about the same effort every day (Easy 1 · Medium 2 · Hard 3)', () => {
  [[n150, 3], [n150, 2], [n75, 3], [list(4), 3]].forEach(([q, cap]) => {
    const bal = plan(q, { days: Infinity, capacity: () => cap }), road = plan(q, { days: Infinity, capacity: () => cap, strategy: 'roadmap' });
    eq([bal.assignments.length, bal.left.length], [q.length, 0]);
    ok(sd(effort(bal)) < sd(effort(road)) * 0.75, `effort spread ${sd(effort(bal)).toFixed(2)} vs roadmap ${sd(effort(road)).toFixed(2)}`);
    const heavy = bal.days.filter(d => d.mix.filter(m => m === 'Hard').length >= 2).length;
    eq(heavy, 0, 'no day with two or more Hard problems');
    const allEasy = bal.days.slice(0, -1).filter(d => d.mix.length > 1 && d.mix.every(m => m === 'Easy')).length;
    eq(allEasy, 0, 'no all-Easy days');
  });
});
test('balanced mix: 3 a day → 1 Easy + 1 Medium + 1 Hard whenever the list has them nearby', () => {
  const p = plan(n150, { days: Infinity });
  eq([p.assignments.length, p.days.length], [150, 50]);
  ok(p.days.every(d => d.mix.length === 3), 'every day gets its full target');
  ok(p.days.filter(d => d.mix.join() === 'Easy,Medium,Hard').length >= 10);
  eq(p.days[0].mix, ['Easy', 'Medium', 'Hard']);
});
test('balanced mix keeps the roadmap order (no jumping far ahead for a Hard problem)', () => {
  const p = plan(n150, { days: Infinity });
  const idx = {}; n150.forEach((x, i) => { idx[x.key] = i; });
  let maxJump = 0, pos = 0;
  p.assignments.forEach((a, i) => { maxJump = Math.max(maxJump, idx[a.key] - i); pos++; });
  ok(maxJump < 14, 'a problem was pulled ' + maxJump + ' places ahead');
  eq(p.assignments[0].key, 'contains-duplicate');
});
test('roadmap order is exactly the NeetCode order', () => {
  const p = plan(n75, { days: Infinity, strategy: 'roadmap', capacity: () => 2 });
  eq(p.assignments.map(a => a.key), n75.map(x => x.key));
  eq(p.days.length, 38);
});
test('easy first: every Easy before any Medium, every Medium before any Hard', () => {
  const p = plan(n150, { days: Infinity, strategy: 'easyfirst' });
  const d = p.assignments.map(a => n150.find(x => x.key === a.key).difficulty);
  eq(d.indexOf('Medium'), 28); eq(d.indexOf('Hard'), 129); ok(d.lastIndexOf('Easy') < d.indexOf('Medium'));
});
test('period limit: 7 days × 3 = 21 problems, the rest is reported as not fitting', () => {
  const p = plan(n150, { days: 7 });
  eq([p.assignments.length, p.left.length, p.finish], [21, 129, '2026-12-06']);
});
test('weekly schedule, rest days and existing load are respected', () => {
  const targets = [2, 2, 2, 2, 2, 0, 4];            // Mon–Fri 2, Saturday rest, Sunday 4
  const p = plan(n75, { days: Infinity, capacity: d => targets[dow(d)], load: d => d === '2026-11-30' ? 1 : 0 });
  ok(p.days.every(d => dow(d.date) !== 5), 'nothing on Saturdays');
  eq(p.days[0].keys.length, 1, 'Monday already had 1 planned');
  eq(p.days.find(d => dow(d.date) === 6).keys.length, 4);
  eq(p.assignments.length, 75);
});
test('balanced mix with 1 a day rotates Easy → Medium → Hard', () => {
  const p = plan(n150, { days: 6, capacity: () => 1 });
  eq(p.days.map(d => d.mix[0]), ['Easy', 'Medium', 'Hard', 'Easy', 'Medium', 'Medium']); // only 1 Hard in the first topics
});
test('falls back to the nearest level when one runs out; never loses problems', () => {
  const onlyMedium = n150.filter(x => x.difficulty === 'Medium').slice(0, 9);
  const p = plan(onlyMedium, { days: Infinity });
  eq([p.assignments.length, p.days.length], [9, 3]);
});
test('zero capacity everywhere plans nothing (the page asks for a schedule first)', () => {
  const p = plan(n75, { days: 30, capacity: () => 0 });
  eq([p.assignments.length, p.left.length], [0, 75]);
});
