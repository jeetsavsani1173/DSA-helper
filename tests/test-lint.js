// Apps Script's HTML pipeline can strip a literal double slash inside client-side strings. Make sure none exist.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'Index.html'), 'utf8');
const js = html.slice(html.indexOf('<script>\n(function') + 8, html.lastIndexOf('</script>'));
test('client script has no "//" outside comments', () => {
  const bad = js.split('\n').map((l, i) => [i, l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '')]).filter(x => x[1].includes('//'));
  eq(bad.map(x => x[0] + ': ' + x[1].trim().slice(0, 80)), []);
});
test('client script compiles', () => { new (require('vm').Script)(js); });
test('no <form> or password inputs (blocked in the Apps Script sandbox)', () => { ok(!/<form/i.test(html)); ok(!/type="password"/i.test(html)); });
test('only one .gs and one .html file in src', () => {
  const files = fs.readdirSync(path.join(__dirname, '..', 'src')).filter(f => !f.startsWith('.')).sort();
  eq(files, ['Code.gs', 'Index.html']);
});
test('Index.html and Code.gs carry the same version (the page warns when only one file was updated)', () => {
  const gs = fs.readFileSync(path.join(__dirname, '..', 'src', 'Code.gs'), 'utf8');
  const a = gs.match(/const APP_VERSION = '([^']+)'/)[1], b = html.match(/const CLIENT_VERSION = '([^']+)'/)[1];
  eq(a, b);
});
test('page-layout classes are not restyled by other components (class-name collisions)', () => {
  const css = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  // Layout grids may only be defined as grid rules; guide/help components use their own prefixes.
  ['g-hero', 'g-side', 'g2', 'g3', 'g4'].forEach(c => {
    const rules = css.match(new RegExp('(^|[\\s,}])\\.' + c + '(?![\\w-])[^{]*\\{[^}]*\\}', 'g')) || [];
    rules.forEach(r => ok(/grid-template-columns/.test(r) && !/display:\s*flex|border-right|padding/.test(r), 'unexpected rule for .' + c + ': ' + r.trim().slice(0, 90)));
  });
  ok(!/(^|[\s,}])\.info(?![\w-])/.test(css), '.info is reserved for .notice.info — help buttons use .ib');
});
test('copy-and-paste-only AI tasks never get a one-click AI button (the server rejects them)', () => {
  const calls = js.match(/aiActions\('interview_full'[^)]*\)/g) || [];
  ok(calls.length > 0, 'interview_full card not found');
  calls.forEach(c => ok(/copyOnly:\s*true/.test(c), 'interview_full must pass { copyOnly: true }: ' + c));
  const gs = require('fs').readFileSync(require('path').join(__dirname, '..', 'src', 'Code.gs'), 'utf8');
  ok(!/AI_TASKS\s*=\s*\[[^\]]*'interview_full'/.test(gs), 'interview_full is manual-only on the server');
});
