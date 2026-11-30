// Tiny test runner: node tests/run.js
const results = [];
global.test = (name, fn) => results.push({ name, fn });
global.eq = (a, b, msg) => { const A = JSON.stringify(a), B = JSON.stringify(b); if (A !== B) throw new Error((msg || 'not equal') + `\n   got:      ${A}\n   expected: ${B}`); };
global.ok = (v, msg) => { if (!v) throw new Error(msg || 'expected truthy'); };
global.throws = (fn, re, msg) => { try { fn(); } catch (e) { if (re && !re.test(e.message)) throw new Error((msg || 'wrong error') + ': ' + e.message); return; } throw new Error(msg || 'expected an error'); };
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['test-csv.js', 'test-server.js', 'test-statement.js', 'test-manual-ai.js', 'test-planner.js', 'test-lint.js'];
let pass = 0, fail = 0;
(async () => {
  for (const f of files) {
    results.length = 0;
    require('./' + f);
    console.log('\n' + f);
    for (const t of results) {
      try { await t.fn(); pass++; console.log('  ✓ ' + t.name); }
      catch (e) { fail++; console.log('  ✗ ' + t.name + '\n    ' + e.message); }
    }
  }
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
