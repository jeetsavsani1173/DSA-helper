// No-API-key mode: copy the prompt into any AI chat, paste the answer back.
const create = require('./harness.js');
const H = o => create(Object.assign({ today: '2026-11-28' }, o || {}));
const plain = x => JSON.parse(JSON.stringify(x));
const RECALL = { pattern: 'Hash map (one pass)', insight: 'For each x, the partner target - x must already be seen.', steps: '- scan once\n- check complement\n- then store x → index', complexity: 'Time O(n) · Space O(n)', edge: '- duplicates [3,3]\n- negatives', pitfalls: '- storing before checking uses the same element twice' };

test('works without any API key; the prompt includes the scraped statement and the exact JSON format', () => {
  const { ctx, fetches } = H();
  eq(plain(ctx.getAppData()).ai.configured, false);
  const r = plain(ctx.aiPrompt({ task: 'recall', key: 'two-sum' }));
  eq([r.ok, r.json, r.statement], [true, true, 'leetcode']);
  ok(r.prompt.includes('Problem statement (LeetCode)') && r.prompt.includes('`2 <= nums.length <= 10^4`'));
  ok(r.prompt.includes('Reply with ONLY one JSON object') && r.prompt.includes('"pattern"') && r.prompt.includes('"pitfalls"'));
  eq(fetches.length, 0, 'no OpenAI call');
  const prem = plain(ctx.aiPrompt({ task: 'explain', key: 'alien-dictionary' }));
  ok(prem.prompt.includes('Problem statement (NeetCode)') && prem.prompt.includes('Reply in Markdown.') && !prem.json);
});
test('pasted recall cards are understood in every common shape', () => {
  const { ctx } = H();
  const j = JSON.stringify(RECALL);
  const shapes = {
    plain: j,
    fenced: 'Here is your recall card:\n```json\n' + j + '\n```\nGood luck!',
    prose: 'Sure! ' + j + ' Let me know if you want more.',
    smartQuotesAndTrailingComma: '{“pattern”: “Hash map (one pass)”, “insight”: “partner seen”, “steps”: “- scan once\\n- check complement”, “complexity”: “O(n)”,}',
    wrapped: JSON.stringify({ recall: RECALL }),
    arrays: JSON.stringify(Object.assign({}, RECALL, { steps: ['scan once', 'check complement'], edge: ['duplicates'] })),
    labeledText: '**Pattern:** Hash map (one pass)\n**Key insight:** partner must be seen\n**Steps:**\n- scan once\n- check complement\n**Complexity:** Time O(n) · Space O(n)\n**Edge cases:**\n- duplicates\n**Pitfalls:**\n- same element twice'
  };
  Object.keys(shapes).forEach(name => {
    const r = plain(ctx.aiImport({ task: 'recall', key: 'two-sum' }, shapes[name]));
    ok(r.ok, name + ': ' + r.message);
    ok(/Hash map/.test(r.recall.pattern), name + ' pattern');
    ok(r.recall.steps.includes('scan once'), name + ' steps: ' + r.recall.steps);
  });
  eq(plain(ctx.aiImport({ task: 'recall', key: 'two-sum' }, shapes.arrays)).recall.steps, '- scan once\n- check complement');
  const bad = plain(ctx.aiImport({ task: 'recall', key: 'two-sum' }, 'I cannot help with that.'));
  eq(bad.ok, false); ok(/recall card/.test(bad.message));
  eq(plain(ctx.aiImport({ task: 'recall', key: 'two-sum' }, ' ')).code, 'empty');
});
test('pasted hints / explanations / reviews are saved on the problem just like API answers', () => {
  const { ctx } = H();
  let r = plain(ctx.aiImport({ task: 'hint', key: 'two-sum', level: 2 }, 'Think **hash map**.'));
  eq([r.ok, r.manual, r.aiHints], [true, true, 1]);
  ctx.aiImport({ task: 'explain', key: 'two-sum' }, '## In plain words\nFind two numbers.');
  ctx.updateProblem('two-sum', { code: 'def two_sum(n, t):\n    pass', codeLang: 'Python' });
  r = plain(ctx.aiImport({ task: 'review', key: 'two-sum' }, '1. **Verdict** — incorrect'));
  eq(r.problem.aiSaved, { hints: 1, explain: true, approach: false, review: true });
  const ai = plain(ctx.getProblemDetail('two-sum')).ai;
  eq([ai.hints[0].level, ai.hints[0].text, ai.explain.text.slice(0, 15)], [2, 'Think **hash map**.', '## In plain wor']);
  const pr = plain(ctx.aiPrompt({ task: 'review', key: 'two-sum' }));
  ok(pr.prompt.includes('def two_sum(n, t):'), 'saved code goes into the review prompt');
});
test('mock interview in an external chat: one prompt, then the pasted JSON verdict is scored and logged', () => {
  const { ctx, sheets } = H();
  const pr = plain(ctx.aiPrompt({ task: 'interview_full', key: 'two-sum' }));
  ok(pr.prompt.includes('When I write END') && pr.prompt.includes('"scores"') && pr.prompt.includes('Problem statement (LeetCode)'));
  const answer = 'Thanks for the interview! Here is my evaluation:\n\n{"scores":{"communication":4,"correctness":"5","optimization":3,"problem_solving":4},"verdict":"Hire","summary":"Solid.","strengths":["clear"],"improvements":["complexity"],"next_steps":["3Sum"]}';
  const r = plain(ctx.aiImport({ task: 'interview_full', key: 'two-sum' }, answer));
  eq([r.ok, r.task, r.eval.overall, r.eval.verdict, r.eval.scores.correctness], [true, 'interview_eval', 4, 'hire', 5]);
  const last = sheets._DSA_Log.disp[sheets._DSA_Log.getLastRow() - 1];
  eq([last[4], last[6]], ['mock', '4']);
  const bad = plain(ctx.aiImport({ task: 'interview_full', key: 'two-sum' }, '{"scores":{"communication":4}}'));
  eq(bad.ok, false, 'missing scores are rejected'); ok(/interview feedback/.test(bad.message));
  const clamp = plain(ctx.aiImport({ task: 'interview_eval', key: 'two-sum' }, '{"scores":{"communication":9,"correctness":4,"optimization":4,"problem_solving":0.6}}'));
  eq(clamp.eval.scores, { communication: 5, correctness: 4, optimization: 4, problem_solving: 1 });
});
test('revision plan: prompt uses real progress; pasted plan is kept for later', () => {
  const { ctx } = H();
  ctx.updateProblem('two-sum', { status: 'solved', confidence: 2 });
  const pr = plain(ctx.aiPrompt({ task: 'revision' }));
  ok(pr.prompt.includes('Solved: 1 of 250') && pr.prompt.includes('Arrays & Hashing: 1/22, confidence 2'));
  const r = plain(ctx.aiImport({ task: 'revision' }, '## Plan\n- Day 1: Two Sum'));
  eq(r.plan.text, '## Plan\n- Day 1: Two Sum');
  eq(plain(ctx.getAppData()).revisionPlan.text, '## Plan\n- Day 1: Two Sum');
});
test('manual mode needs edit access, like the API', () => {
  const { ctx } = H();
  ctx.__email = 'viewer@gmail.com';
  throws(() => ctx.aiPrompt({ task: 'explain', key: 'two-sum' }), /view-only/);
  throws(() => ctx.aiImport({ task: 'explain', key: 'two-sum' }, 'x'), /view-only/);
});
