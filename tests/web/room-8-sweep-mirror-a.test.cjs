// Room 8, the mirror '/' in any cell that takes one: no Beam lights the three lamps (see
// room-8-sweep.test.cjs for the state swept). Area ignores the mirror, and a bolt stops at the
// first lamp whatever turned it.
require('./room-8-mirror.cjs')('/');
