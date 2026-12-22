// Loads the game engine (no DOM) in Node, plus a bot that plays it.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..', '..');
const UI_SCRIPTS = ['web/render.js', 'web/main.js'];
const DT = 1 / 60;

// Every call gets its own vm context, with one script per file in index.html order. So a
// load-order mistake or a stray Node global fails as it would in the browser, and changes to
// CONFIG do not leak between tests. Returns every top-level function and constant, plus
// run(code) to evaluate inside that context.
function loadEngine() {
  const context = vm.createContext({});
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const names = [];
  for (const [, file] of html.matchAll(/<script\s+src="([^"]+)"/g)) {
    if (UI_SCRIPTS.includes(file)) continue;
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const m of source.matchAll(/^(?:function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm)) names.push(m[1]);
    vm.runInContext(source, context, { filename: file });
  }
  const engine = vm.runInContext(`({ ${names.join(', ')} })`, context);
  engine.run = code => vm.runInContext(code, context);
  return engine;
}

// Engine objects come from another realm; copy them before assert.deepStrictEqual.
const plain = value => JSON.parse(JSON.stringify(value));

// A spell is "form-effect" or "form-effect-modifier"; spells fill slots 0, 1, 2 in order.
function makeBot(engine, roomIndex, ...spells) {
  const st = engine.createGameState(roomIndex);
  spells.forEach((spell, slot) => {
    const [form, effect, modifier] = spell.split('-');
    const blueprint = { version: 2, form, effect, modifier: modifier || null };
    if (modifier && st.glyphs[modifier]) st.glyphs[modifier].owned = true;
    if (!engine.assignSpellSlot(st, slot, blueprint)) throw new Error(`bad spell: ${spell}`);
  });

  const step = (moveX = 0, moveY = 0) => {
    engine.updateGame(st, DT, { moveX, moveY, aimX: st.player.x + 99, aimY: st.player.y });
    bot.t += DT;
  };

  const bot = {
    st,
    t: 0,
    room: () => st.rooms[st.currentRoomIndex],
    wait(seconds) {
      for (let i = 0; i < seconds * 60; i++) step();
    },
    // Walks straight to each point. False when stuck; true early if the room changes, resets or is won.
    go(...points) {
      for (const [x, y] of points) {
        const roomIndex = st.currentRoomIndex;
        const revision = st.roomRevision;
        let last = Infinity;
        let stuck = 0;
        for (let i = 0; i < 900; i++) {
          const dx = x - st.player.x;
          const dy = y - st.player.y;
          const d = Math.hypot(dx, dy);
          if (d < 4) break;
          if (st.currentRoomIndex !== roomIndex || st.isCompleted || st.roomRevision !== revision) return true;
          if (d > last - 0.2) {
            if (++stuck > 40) return false;
          } else {
            stuck = 0;
          }
          last = d;
          step(dx / d, dy / d);
        }
      }
      return true;
    },
    cast(slot, x, y) {
      for (let n = 0; n < 200; n++) {
        if (engine.castSpell(st, slot, x, y)) return true;
        step();
      }
      return false;
    }
  };
  return bot;
}

module.exports = { loadEngine, makeBot, plain };
