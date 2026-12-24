const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { build } = require('../../tools/build.cjs');

const ROOT = path.join(__dirname, '..', '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const inlineScripts = html => [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m => m[1]);

// A throwaway project: index.html plus the given files.
function project(t, html, files = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'glyph-build-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const [file, text] of Object.entries({ 'index.html': html, ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
}

test('the release is one file with nothing to fetch and keeps the debug panel', () => {
  const html = build(ROOT);
  assert.equal(/<script[^>]+\bsrc=/i.test(html), false);
  assert.equal(/<link[^>]+href=["'](?!data:)/i.test(html), false);
  assert.equal(html.match(/<\/script>/gi).length, html.match(/<script>/gi).length);

  const markup = html.replace(/<script>[\s\S]*?<\/script>/gi, '');
  assert.equal(/\bsrc\s*=|@import|\burl\(\s*["']?(?!data:|#)|\bhref=["'](?!data:|#)/i.test(markup), false,
    'markup or CSS names something to fetch');
  for (const trace of ['debugJumpToRoom', "debugSkipButton.id = 'debug-skip'", 'QUA MÀN ▶ [P]', 'debug-panel', 'window.glyphDebug']) {
    assert.ok(html.includes(trace), trace);
  }
  assert.equal(html.includes('sourceMappingURL='), false);

  // Every script of index.html, inlined in the same order.
  const scripts = inlineScripts(html);
  const sources = [...read('index.html').matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  assert.equal(scripts.length, sources.length);
  sources.forEach((file, n) => {
    if (file.startsWith('web/vendor/')) return; // licence header added; checked below
    const code = read(file).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
      .replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\x21--');
    assert.equal(scripts[n], `\n${code}\n`, file);
  });
});

test('the release carries scripts that parse, the licence and Vietnamese text', () => {
  const html = build(ROOT);
  const sources = [...read('index.html').matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
  const scripts = inlineScripts(html);
  assert.equal(scripts.length, sources.length);
  scripts.forEach((code, i) => new vm.Script(code, { filename: sources[i] }));
  assert.ok(html.includes('Permission is hereby granted'), 'Pixi licence');
  assert.ok(html.includes('<meta charset="UTF-8">'));
  assert.ok(html.includes('XƯỞNG KHẮC CỔ NGỮ'));
  assert.notEqual(html.charCodeAt(0), 0xFEFF);
  assert.equal(html.includes('\r'), false, 'the same bytes from a CRLF and an LF checkout');
  assert.equal(build(ROOT), html);
});

test('release inlining keeps the meaning of </script, <!-- and $', t => {
  const code = 'globalThis.out = ["</script>", "</SCRIPT ", "<!--<script>", /<!--/u.source.length, `<!--`, "$& $1 $$"];\r\n';
  const html = build(project(t, '<meta charset="UTF-8">\n<script src="web/a.js"></script>\n', { 'web/a.js': code }));
  const [inlined, ...rest] = inlineScripts(html);
  assert.equal(rest.length, 0);
  assert.equal(/<\/script|<!--/i.test(inlined), false);
  const run = source => { const context = vm.createContext({}); vm.runInContext(source, context); return JSON.parse(JSON.stringify(context.out)); };
  const expected = run(code);
  expected[3] = run(inlined)[3]; // the source text of a regex shows its escape
  assert.deepEqual(run(inlined), expected);
});

test('release inlines a local stylesheet and drops its source map', t => {
  const html = build(project(t,
    '<link rel="stylesheet" href="web/a.css">\n',
    { 'web/a.css': 'body { color: red }\n/*# sourceMappingURL=a.css.map */\n' }));
  assert.ok(html.includes('<style>\nbody { color: red }'));
  assert.equal(/<link|<script|sourceMappingURL/.test(html), false);
});

test('release build stops on a missing file or one that would be fetched', t => {
  const fails = (html, files, message) => assert.throws(() => build(project(t, html, files)), message);
  fails('<script src="web/gone.js"></script>', {}, /missing file "web\/gone\.js"/);
  fails('<link rel="stylesheet" href="web/gone.css">', {}, /missing file "web\/gone\.css"/);
  fails('<script src="https://example.com/a.js"></script>', {}, /would be fetched/);
  fails('<link rel="stylesheet" href="//example.com/a.css">', {}, /would be fetched/);
  fails('<script defer src="web/a.js"></script>', { 'web/a.js': '' }, /would be fetched/);
  fails("<script src='web/a.js'></script>", { 'web/a.js': '' }, /would be fetched/);
  fails('<link rel="preload" href="web/a.js">', { 'web/a.js': '' }, /would be fetched/);
  fails('<img src="a.png">', {}, /would be fetched/);
  fails('<style>body { background: url(a.png) }</style>', {}, /would be fetched/);
  fails('<style>@import "a.css";</style>', {}, /would be fetched/);
});

test('the release vendors the library byte for byte', () => {
  const bytes = fs.readFileSync(path.join(ROOT, 'web/vendor/pixi.min.js'));
  assert.equal(bytes.length, 919821);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),
    'f049bd1ae2a586a7eb5c66ade02636149e02215f8c524d7863cdbbc5a17efbe1');
});
