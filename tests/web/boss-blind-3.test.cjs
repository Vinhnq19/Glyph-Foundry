// Blind casting with delayed beams and projectiles, and with the mirror left standing.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./harness.cjs');
const { blindPlayer } = require('./boss-players.cjs');

const engine = loadEngine();

// Runs every case with seeds 1 to `seeds`: no more than `most` wins in all, and at least one run
// that did wound the boss, so that the players are not simply missing.
function mostlyLoses(cases, seeds, most) {
  const wins = [];
  let wounded = 0;
  for (const options of cases) {
    for (let seed = 1; seed <= seeds; seed++) {
      const run = blindPlayer(engine, seed, options);
      if (run.won) wins.push({ ...options, seed });
      if (run.hp < 3) wounded++;
    }
  }
  assert.ok(wins.length <= most, `${wins.length} wins: ${JSON.stringify(wins)}`);
  assert.ok(wounded > 0, 'no run wounded it');
}

// Every combination of the lists given, as options of blindPlayer.
const each = (lists, rest = {}) => Object.entries(lists).reduce(
  (cases, [key, values]) => cases.flatMap(c => values.map(v => ({ ...c, [key]: v }))), [rest]);

const pair = form => [`${form}-fire-delay`, `${form}-ice-delay`];

test('boss: blind delayed beams and projectiles lose', () => {
  mostlyLoses(each({ spells: [pair('beam'), pair('projectile')], gap: [0, 0.75, 1.5], beam: [null, 0] }), 3, 1);
});

test('boss: blind casting at a mirror left standing loses', () => {
  mostlyLoses(each({ spells: [pair('area'), pair('beam'), pair('projectile')], gap: [0, 1.5] }, { mirror: true, aim: 'mirror' }), 5, 3);
});
