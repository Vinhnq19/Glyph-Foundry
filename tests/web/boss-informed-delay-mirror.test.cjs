// Its own file: 20 runs of a simulated mirror player take minutes. Measured: 19 of 20.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadEngine } = require('./harness.cjs');
const { delayMirrorPlayer } = require('./boss-players.cjs');

const engine = loadEngine();

test('boss: delay with the mirror wins 15 of 20 or more', () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) wins += delayMirrorPlayer(engine, seed).won ? 1 : 0;
  assert.ok(wins >= 15, `${wins} of 20`);
});
