// Delayed fire and ice in turn without a look at the boss, with or without a beam shot at it
// whenever it is ready.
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

test('boss: blind casting in turn loses', () => {
  mostlyLoses(each({ gap: [0, 0.75, 1.5, 'random'], beam: [null, 0] }), 5, 1);
});
