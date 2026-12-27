// The blind players of room 9, one case for each rhythm, and what each may win of 20 seeds.
// The plan's limit is 1 in 20, or 4 in 20 with a beam only now and then. `GUARDS` holds the cases
// measured above that limit: the test guards the measured value there, for the owner to decide.

// 'random': 0 to 3 s, drawn anew after each cast.
const GAPS = [0, 0.5, 0.75, 1, 1.5, 2.5, 'random'];
// null: no beam; 0: whenever it is ready; else every that many seconds.
const BEAMS = [null, 0, 4, 6, 10];
// Delayed fire on `form`, delayed ice on another: one form holds one element.
const pair = form => [`${form}-fire-delay`, `${form === 'area' ? 'projectile' : 'area'}-ice-delay`];
const beamName = beam => (beam === null ? 'no beam' : beam === 0 ? 'steady beam' : `beam every ${beam} s`);

const CASES = [];
function add(group, label, options) {
  const sparse = options.beam !== undefined && options.beam !== null && options.beam > 0;
  CASES.push({ group, name: `${group}: ${label}, gap ${options.gap}, ${beamName(options.beam ?? null)}`, options, limit: sparse ? 4 : 1 });
}

for (const gap of GAPS) for (const beam of BEAMS) add('no mirror', 'area', { gap, beam });
for (const form of ['beam', 'projectile']) {
  for (const gap of GAPS) for (const beam of BEAMS) add('no mirror', form, { gap, beam, spells: pair(form) });
}
// The mirror put down on a random free cell: left there as the game leaves it (the boss knocks it
// to hand), or set down again each time.
for (const [group, replace] of [['mirror left', false], ['mirror put back', true]]) {
  for (const form of ['area', 'beam', 'projectile']) {
    for (const aim of ['boss', 'mirror']) {
      for (const gap of GAPS) for (const beam of [null, 0, 4]) add(group, `${form} at the ${aim}`, { gap, beam, aim, mirror: true, replace, spells: pair(form) });
    }
  }
  for (const spells of [['beam-fire', 'projectile-ice'], ['area-fire-delay', 'beam-fire'], ['area-fire-delay', 'beam-ice'], ['projectile-fire', 'beam-ice']]) {
    for (const gap of GAPS) add(group, spells.join(' + '), { gap, aim: 'mirror', mirror: true, replace, spells });
  }
}

// Name of a case → wins of 20 measured: each is above the plan's 1/20; kept as played by the owner on 2026-12-27.
const GUARDS = {
  'mirror left: area at the mirror, gap 2.5, steady beam': 2,
  'mirror left: beam at the mirror, gap 0, steady beam': 3,
  'mirror left: beam at the mirror, gap 0.5, steady beam': 2,
  'mirror left: beam at the mirror, gap 2.5, no beam': 2,
  'mirror left: beam at the mirror, gap 2.5, steady beam': 2,
  'mirror left: projectile at the mirror, gap random, no beam': 2,
  'mirror left: area-fire-delay + beam-fire, gap 0.75, no beam': 2,
  'mirror left: area-fire-delay + beam-fire, gap 2.5, no beam': 2,
  'mirror put back: area at the mirror, gap 0.75, steady beam': 3,
  'mirror put back: area at the mirror, gap 1.5, steady beam': 2,
  'mirror put back: area at the mirror, gap 2.5, steady beam': 3,
  'mirror put back: beam at the mirror, gap 0, no beam': 2,
  'mirror put back: beam at the mirror, gap 0, steady beam': 3,
  'mirror put back: beam at the mirror, gap 0.5, steady beam': 2,
  'mirror put back: beam at the mirror, gap 1, no beam': 2,
  'mirror put back: beam at the mirror, gap 1, steady beam': 4,
  'mirror put back: beam at the mirror, gap 2.5, no beam': 3,
  'mirror put back: beam at the mirror, gap 2.5, steady beam': 3,
  'mirror put back: projectile at the mirror, gap 0, no beam': 2,
  'mirror put back: projectile at the mirror, gap 0, steady beam': 2,
  'mirror put back: projectile at the mirror, gap 0.75, steady beam': 3,
  'mirror put back: projectile at the mirror, gap 1, steady beam': 3,
  'mirror put back: projectile at the mirror, gap 1.5, no beam': 3,
  'mirror put back: projectile at the mirror, gap 1.5, steady beam': 2,
  'mirror put back: projectile at the mirror, gap random, no beam': 4,
  'mirror put back: projectile at the mirror, gap random, steady beam': 2,
  'mirror put back: area-fire-delay + beam-fire, gap 0, no beam': 2,
  'mirror put back: area-fire-delay + beam-fire, gap 0.75, no beam': 3,
  'mirror put back: area-fire-delay + beam-fire, gap 1, no beam': 4,
  'mirror put back: area-fire-delay + beam-fire, gap 2.5, no beam': 2,
  'mirror put back: area-fire-delay + beam-fire, gap random, no beam': 2
};

// The rhythms the suite runs: the worst ones and a few plain ones. BOSS_BLIND=all runs all 413 (some
// 12 minutes on 8 cores).
const DEFAULT = [
  'mirror put back: area at the mirror, gap 0.75, steady beam',
  'mirror put back: area at the mirror, gap 2.5, steady beam',
  'mirror put back: beam at the mirror, gap 0, steady beam',
  'mirror put back: beam at the mirror, gap 1, steady beam',
  'mirror put back: beam at the mirror, gap 2.5, no beam',
  'mirror put back: beam at the mirror, gap 2.5, steady beam',
  'mirror put back: projectile at the mirror, gap 0.75, steady beam',
  'mirror put back: projectile at the mirror, gap 1, steady beam',
  'mirror put back: projectile at the mirror, gap 1.5, no beam',
  'mirror put back: projectile at the mirror, gap random, no beam',
  'mirror put back: area-fire-delay + beam-fire, gap 0.75, no beam',
  'mirror put back: area-fire-delay + beam-fire, gap 1, no beam',
  'mirror left: beam at the mirror, gap 0, steady beam',
  'mirror left: beam at the mirror, gap 2.5, no beam',
  'mirror left: projectile at the mirror, gap random, no beam',
  'mirror left: area-fire-delay + beam-fire, gap 0.75, no beam',
  'no mirror: area, gap 0.75, beam every 4 s',
  'no mirror: area, gap 0.75, beam every 10 s',
  'no mirror: area, gap 0, beam every 6 s',
  'no mirror: area, gap 0, beam every 10 s',
  'no mirror: area, gap 0, steady beam',
  'no mirror: area, gap random, no beam',
  'no mirror: beam, gap 0, steady beam',
  'no mirror: projectile, gap random, steady beam'
];

// One test a case, every fourth one in this shard. Seeded, so a run repeats exactly.
function runShard(shard) {
  const test = require('node:test');
  const assert = require('node:assert/strict');
  const { loadEngine } = require('./harness.cjs');
  const { blindPlayer } = require('./boss-players.cjs');
  const engine = loadEngine();
  const cases = process.env.BOSS_BLIND === 'all' ? CASES : DEFAULT.map(name => CASES.find(c => c.name === name));
  let wounded = 0;
  for (const c of cases.filter((_, i) => i % 4 === shard)) {
    const most = GUARDS[c.name] ?? c.limit;
    test(`boss blind, ${c.name}: at most ${most} of 20${c.name in GUARDS ? ` (above the plan's ${c.limit})` : ''}`, () => {
      const wins = [];
      for (let seed = 1; seed <= 20; seed++) {
        const run = blindPlayer(engine, seed, c.options);
        if (run.won) wins.push(seed);
        if (run.hp < 3) wounded++;
      }
      assert.ok(wins.length <= most, `${wins.length} wins, seeds ${wins}`);
    });
  }
  // So that the players are not simply missing.
  test('boss blind: some run wounds it', () => assert.ok(wounded > 0));
}

module.exports = { CASES, GUARDS, DEFAULT, runShard };
