// Writes dist/glyph-foundry.html: the whole game in one file that runs offline from file://.
const fs = require('node:fs');
const path = require('node:path');

const DEBUG_SCRIPTS = ['web/debug.js', 'web/debug-ui.js'];
const LICENSES = { 'web/vendor/pixi.min.js': 'web/vendor/pixi.LICENSE' };
// The only two tags that are inlined, written exactly like this in index.html.
const INLINED = /<script src="([^"]+)"><\/script>|<link rel="stylesheet" href="([^"]+)"\s*\/?>/g;
// Anything else in the page that would make the browser load another file.
const FETCHED = /<script\b[^>]*\bsrc\b|<link\b[^>]*\bstylesheet\b|\b(?:src|srcset|poster)\s*=|\bhref\s*=\s*(?!["'](?:data:|#))|@import\b|\burl\(\s*(?!["']?(?:data:|#))/i;
const REMOTE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;
// The console hook for QA in main.js; the release has no debug hook.
const DEBUG_HOOK = /^(?:\/\/[^\n]*\n)?window\.glyphDebug = \{\n[\s\S]*?\n\};\n/m;
const SOURCE_MAP = /^[ \t]*(?:\/\/[#@] ?sourceMappingURL=.*|\/\*[#@] ?sourceMappingURL=[^*]*\*\/)[ \t]*$/gm;

function build(rootDir) {
  // LF line ends, so a CRLF and an LF checkout give the same bytes.
  const read = file => {
    if (REMOTE.test(file)) throw new Error(`build: "${file}" would be fetched; vendor it instead`);
    try {
      return fs.readFileSync(path.join(rootDir, file), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
    } catch (error) {
      throw new Error(`build: missing file "${file}" (${error.code})`);
    }
  };

  const page = read('index.html');
  const extra = page.replace(INLINED, '').match(FETCHED);
  if (extra) throw new Error(`build: index.html has "${extra[0]}", which would be fetched and is not inlined`);

  // The replacements are functions, so "$" in the inlined code stays as it is.
  return page.replace(INLINED, (tag, script, style) => {
    if (style) return `<style>\n${read(style).replace(SOURCE_MAP, '')}</style>`;
    if (DEBUG_SCRIPTS.includes(script)) return '';
    let code = read(script).replace(SOURCE_MAP, '');
    if (script === 'web/main.js') {
      if (!DEBUG_HOOK.test(code)) throw new Error('build: the window.glyphDebug hook in web/main.js has changed; update DEBUG_HOOK');
      code = code.replace(DEBUG_HOOK, '');
    }
    if (LICENSES[script]) code = `/*\n${read(LICENSES[script]).replace(/\*\//g, '* /')}*/\n${code}`;
    // Either sequence would end or swallow the inline <script>. Both escapes mean the same
    // character in JavaScript strings, templates and regular expressions, "u" flag included.
    code = code.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\x21--');
    return `<script>\n${code}\n</script>`;
  });
}

module.exports = { build };

if (require.main === module) {
  const root = path.join(__dirname, '..');
  const out = path.join(root, 'dist', 'glyph-foundry.html');
  try {
    const html = build(root);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, html);
    console.log(`${out}: ${Buffer.byteLength(html)} bytes`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
