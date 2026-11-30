// Local preview: runs Code.gs against an in-memory copy of the sheet and serves Index.html with a google.script.run shim.
// Usage: node tests/server.js   → open http://localhost:8766  (add ?as=viewer@gmail.com to test view-only)
// Optional: TODAY=2026-11-28, MOCK_AI=1 (canned AI answers). Problem statements come from tests/fixtures (no network).
const http = require('http');
const H = require('./harness.js')({ today: process.env.TODAY || null, props: process.env.MOCK_AI ? { OPENAI_API_KEY: 'sk-' + 'm'.repeat(40) } : {} });
const { ctx } = H;
if (process.env.MOCK_AI) {
  ctx.__fetch = (url, o) => {
    if (/models\//.test(url)) return { getResponseCode: () => 200, getContentText: () => '{}' };
    const b = JSON.parse(o.payload), prompt = b.input[1].content;
    const text = b.text && b.text.format.name === 'recall_card' ? JSON.stringify({ pattern: 'Hash map (one pass)', insight: 'The partner target − x must already have been seen.', steps: '- Walk the array once\n- Look up target − x in the map\n- Otherwise store x → index', complexity: 'Time O(n) · Space O(n)', edge: '- Duplicates like [3,3]\n- Negative numbers', pitfalls: '- Inserting before checking reuses the same element' })
      : b.text ? JSON.stringify({ scores: { communication: 4, correctness: 4, optimization: 3, problem_solving: 4 }, verdict: 'hire', summary: 'Clear reasoning; mention complexity earlier.', strengths: ['Clarified inputs', 'Found the hash-map idea'], improvements: ['State complexity unprompted'], next_steps: ['Practise 3Sum'] })
      : /hint level (\d)/.test(prompt) ? 'Hint ' + prompt.match(/hint level (\d)/)[1] + ': think about what you need to **remember** while scanning.'
      : /Start the interview/.test(prompt) ? 'Hi! Given an array and a target, return indices of two numbers that add up to the target. How would you start?'
      : /Reply as the interviewer/.test(prompt) ? 'Good. What is the time complexity of that, and can you do better?'
      : '## Mock answer\n- point **one**\n- point `two`\n\n| Approach | Time |\n|---|---|\n| Brute | O(n^2) |\n| Hash map | O(n) |\n\n```\nfor x in nums: pass\n```';
    return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text }] }], usage: { total_tokens: 123 } }) };
  };
}
const shim = `<script>window.google={script:{run:(function mk(ok,fail){return new Proxy({},{get(_,fn){if(fn==='withSuccessHandler')return h=>mk(h,fail);if(fn==='withFailureHandler')return h=>mk(ok,h);return(...a)=>fetch('/api/'+fn+location.search,{method:'POST',body:JSON.stringify(a)}).then(r=>r.json()).then(j=>j.error?fail&&fail(new Error(j.error)):ok&&ok(j.result));}})})()}};</script>`;
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const email = u.searchParams.get('as') || 'owner@gmail.com';
  ctx.__email = email;
  if (u.pathname.startsWith('/api/')) {
    let b = ''; req.on('data', c => (b += c));
    req.on('end', () => setTimeout(() => {
      ctx.__email = email; // set again: other requests may have arrived during the delay
      try { res.end(JSON.stringify({ result: JSON.parse(JSON.stringify(ctx[u.pathname.slice(5)](...JSON.parse(b)) ?? null)) })); }
      catch (e) { res.end(JSON.stringify({ error: e.message })); }
    }, Number(process.env.DELAY || 150)));
    return;
  }
  if (u.pathname === '/dump') { res.end(JSON.stringify({ progress: H.sheets._DSA_Progress && H.sheets._DSA_Progress.disp, log: H.sheets._DSA_Log && H.sheets._DSA_Log.disp })); return; }
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(ctx.doGet().html.replace('<head>', '<head>' + shim));
}).listen(Number(process.env.PORT || 8766), () => console.log('DSA Tracker preview on http://localhost:' + (process.env.PORT || 8766)));
