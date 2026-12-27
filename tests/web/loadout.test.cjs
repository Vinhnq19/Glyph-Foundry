const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./harness.cjs');
const engine = loadEngine();
const bp = (form, effect) => ({ version: 2, form, effect, modifier: null });

test('a form carries one element: assigning it again clears its old slot', () => {
  const st = engine.createGameState(0);
  assert.ok(engine.assignSpellSlot(st, 0, bp('beam', 'ice')));
  assert.ok(engine.assignSpellSlot(st, 2, bp('beam', 'push')));
  assert.equal(st.spellSlots[0], null);
  assert.equal(st.spellSlots[2].effect, 'push');
});

test('a rejected blueprint leaves the slots untouched', () => {
  const st = engine.createGameState(0);
  assert.ok(engine.assignSpellSlot(st, 0, bp('beam', 'ice')));
  assert.equal(engine.assignSpellSlot(st, 1, { version: 2, form: 'beam', effect: 'fire', modifier: 'delay' }), false);
  assert.equal(st.spellSlots[0].effect, 'ice');
  assert.equal(st.spellSlots[1], null);
});

test('elements may repeat, and debug filling keeps the later form', () => {
  const st = engine.createGameState(0);
  assert.ok(engine.debugFillSlots(st, ['beam-ice', 'area-ice', 'beam-fire']));
  assert.equal(st.spellSlots[0], null);
  assert.equal(st.spellSlots[1].effect, 'ice');
  assert.equal(st.spellSlots[2].effect, 'fire');
});
