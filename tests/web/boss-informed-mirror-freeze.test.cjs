// Its own file: 20 runs of a simulated mirror player take minutes. Measured: 14 of 20.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./harness.cjs');
const { mirrorFreezePlayer } = require('./boss-players.cjs');

const engine = loadEngine();

test('boss: the mirror with freeze wins 10 of 20 or more', () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) wins += mirrorFreezePlayer(engine, seed).won ? 1 : 0;
  assert.ok(wins >= 10, `${wins} of 20`);
});
