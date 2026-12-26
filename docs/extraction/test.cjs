'use strict';
const B = require('./raid.js');
const a = require('node:assert/strict');

function frames(s, count, input = {}) {
  for (let i = 0; i < count; i++) B.tick(s, [input]);
}
function isolated(gear = B.fresh().gear, hard = false) {
  const s = B.start(0, [gear], 162, hard);
  s.bots.length = 0;
  return [s, s.players[0]];
}
function at(p, q) { p.x = q.x; p.z = q.z; }
function count(list, k) { return list.filter(x => x === k).length; }
function rejectTrade(save, op, k) {
  const before = structuredClone(save);
  a.equal(B.trade(save, op, k), false);
  a.deepEqual(save, before, `${op} ${k} must be atomic`);
}

// Keep the original equipment and combat route; require extraction on every map.
const save = B.fresh();
a(B.trade(save, 'buy', 'mag'));
a(B.trade(save, 'equip', 'mag'));
a(B.trade(save, 'equip', 'grip'));
a.equal(B.stats(save.gear).cap, 45);
a(B.stats(save.gear).kick < .017);
a.equal(B.maps.length, 5);
for (const [id, map] of B.maps.entries()) {
  const s = B.start(id, [save.gear], 162), p = s.players[0];
  a.equal(B.near(s, p), 0);
  a(s.exits.every(e => B.clear(s.b, e.x, e.z)));
  B.tick(s, [{fire:true, aim:true}]);
  a.equal(p.kills, 1);
  a.equal(s.events.find(e => e.type === 'fire').part, 'head');
  B.action(s, p, 'use');
  frames(s, 72);
  B.action(s, p, 'use');
  B.action(s, p, 'safe', 0);
  a.equal(p.safe, 'chip');
  for (let i = 0; i < 1200 && p.state === 'live'; i++) {
    let t = s.bots.filter(b => b.hp > 0 && B.los(s.b, p, b))
      .sort((a, b) => B.dist(a, p) - B.dist(b, p))[0];
    let ang = 0;
    if (t && B.dist(t, p) < 27) {
      ang = Math.atan2(t.x - p.x, p.z - t.z);
      p.pitch = 0;
    } else t = null;
    p.yaw = ang;
    B.tick(s, [{x:-Math.sin(ang), z:Math.cos(ang), fire:!!t, aim:!!t, run:!t}]);
    if (p.z < -42) break;
  }
  frames(s, 310);
  a.equal(p.state, 'out', map[0]);
  a.equal(B.exitIndex(s, p), 0);
  a(p.hp > 0);
  console.log(id, p.state, p.hp, p.kills, p.x, p.z);
}
{
  const s = B.start(0, [B.deploy(save)], 22), p = s.players[0];
  p.safe = 'lens';
  frames(s, 2400);
  a.equal(p.state, 'dead');
  B.settle(save, p, 0, false);
  a.deepEqual(save.gear, ['w0']);
  a(save.stash.includes('lens'));
}

for (const [id, map] of B.maps.entries()) {
  for (const hard of [false, true]) {
    const gear = B.fresh().gear;
    const first = B.start(id, [gear], 22, hard);
    const again = B.start(id, [gear], 22, hard);
    a.deepEqual(first.crates, again.crates);
    a.deepEqual(first.bots, again.bots);
    a.notEqual(first.crates[1].x, B.start(id, [gear], 23, hard).crates[1].x);
    for (const seed of [0, 1, 22, 162, 999]) {
      const duo = seed === 999;
      const s = B.start(id, duo ? [gear, gear] : [gear], seed, hard), p = s.players[0];
      a.equal(s.left, hard ? 235 : 360);
      a.deepEqual([p.x, p.z, p.pitch, p.yaw], [0, 43, 0, 0]);
      if (duo) a.deepEqual([s.players[1].x, s.players[1].z], [-1, 43]);
      a.deepEqual(s.exits.map(e => [e.x, e.z]), [[0, -43], [-37, -6]]);
      a.equal(s.bots.length, map[6] + (hard ? 4 : 0) + (duo ? 4 : 0));
      a.deepEqual(s.bots.slice(0, 2).map(b => [b.x, b.z]), [[0, 27], [-1, -6]]);
      a.equal(s.crates.length, 14);
      a.equal(B.near(s, p), 0);
      a.deepEqual(s.crates[0].list, ['chip', 'kit', 'ammo']);
      a.deepEqual(s.crates.find(c => c.vault).list, ['core', 'watch', 'key']);
      a(s.crates.filter(c => c.list.includes('key')).length >= 3);
      for (const q of [...s.crates, ...s.bots, ...s.exits]) {
        a(B.clear(s.b, q.x, q.z, .65), `${map[0]} blocked spawn, seed ${seed}`);
      }
      for (const [i, b] of s.bots.entries()) {
        a(s.bots.slice(0, i).every(o => B.dist(o, b) >= 4.5));
        if (i > 1) a(s.players.every(q => B.dist(q, b) >= 31));
      }
      B.tick(s, [{fire:true}]);
      a.equal(p.kills, 1, `unaimed opener ${id}/${seed}`);
    }
    frames(first, 179);
    a.equal(first.players[0].hp, 100);
    a(!first.events.some(e => e.type === 'enemy'));
    frames(first, 181);
    a(first.events.some(e => e.type === 'enemy'));
    for (const [i, b] of first.bots.entries()) {
      a(B.clear(first.b, b.x, b.z));
      a(first.bots.slice(0, i).every(o => B.dist(o, b) >= .81));
    }
  }
}
// Also try the onboarding route without aim corrections or returning fire.
for (const seed of [1, 22, 42, 162]) {
  const s = B.start(0, [B.fresh().gear], seed), p = s.players[0];
  B.tick(s, [{fire:true, aim:true}]);
  a.equal(p.kills, 1);
  for (let i = 0; i < 1800 && p.state === 'live'; i++) {
    B.tick(s, [p.z > -42 ? {z:1, run:true} : {}]);
  }
  a.equal(p.state, 'out', `onboarding ${seed}`);
}
console.log('map generation, opening balance and forward route OK');

// A new burst starts immediately, but idle time cannot shorten the next interval.
for (const [i, [name]] of B.weapons.entries()) {
  const [s, p] = isolated(['w' + i]);
  for (const shots of [2, p.gun.cap - 2]) {
    const before = p.rounds, interval = p.gun.delay * 60;
    for (let f = 0; f <= Math.ceil((shots - 1) * interval); f++) {
      B.tick(s, [{fire:true}]);
      a.equal(before - p.rounds, 1 + Math.floor(f / interval + 1e-9), `${name}, burst ${shots}, frame ${f}`);
    }
    frames(s, 60);
  }
}

// Deterministic shooting: select the nearest body surface, obey cover and pitch.
function range() {
  const s = B.start(0, [B.fresh().gear], 7), p = s.players[0];
  s.rnd = () => .5;
  s.bots.length = 1;
  return [s, p, s.bots[0]];
}
for (const [h, part] of [[1.58, 'head'], [1.1, 'body'], [.4, 'legs'], [2.4, '']]) {
  const [s, p, b] = range();
  p.pitch = Math.atan2(h - p.h, B.dist(b, p));
  B.tick(s, [{fire:true, aim:true}]);
  a.equal(s.events.find(e => e.type === 'fire').part, part);
  a.equal(b.hp < 82, !!part);
  a.equal(p.rounds, p.gun.cap - 1);
}
{
  const [s, p, b] = range();
  const closer = {...b, z:34, id:1};
  s.bots.push(closer);
  B.tick(s, [{fire:true}]);
  a(closer.hp <= 0);
  a.equal(b.hp, 82);
  a.equal(p.kills, 1);
}
{
  const [s, p, b] = range();
  const wall = {x:0, z:38, w:3, d:1, h:3};
  s.b.push(wall);
  a.equal(B.trace([wall], 2, 1, 43, 0, 0, -1), 100);
  a.equal(B.trace([wall], 0, 1, 43, 0, 0, -1), 4.5);
  B.tick(s, [{fire:true}]);
  a.equal(b.hp, 82);
  a.equal(s.events.find(e => e.type === 'fire').z2, 38.5);
  a.equal(b.mode, '搜查');
  a.deepEqual(b.goal, {x:0, z:43});
  p.x = 1; // Move silently but stay behind the wall.
  B.tick(s, []);
  a.deepEqual(b.goal, {x:0, z:43});
}
{
  const [s, p] = isolated();
  s.b.push({x:0, z:40, w:4, d:.2, h:2});
  B.tick(s, [{z:1, run:true}], 1);
  a(p.z >= 40.51 && p.z < 40.7);
  a(B.clear(s.b, p.x, p.z));
  a.equal(p.walk, false);
}
console.log('aim, occlusion, hearing and movement OK');

// Extraction requires five continuous seconds at one valid exit.
{
  const [s, p] = isolated();
  at(p, s.exits[0]);
  frames(s, 299);
  a.equal(p.state, 'live');
  a(p.exit > 4.9 && p.exit < 5);
  p.x = 5;
  B.tick(s, []);
  a.equal(p.exit, 0);
  at(p, s.exits[0]);
  frames(s, 299);
  a.equal(p.state, 'live');
  B.tick(s, []);
  a.equal(p.state, 'out');
  a.equal(p.exit, 5);
  frames(s, 20);
  B.finish(s, p, 'dead');
  a.equal(p.state, 'out');
  a.equal(s.events.filter(e => e.type === 'win').length, 1);
}
{
  const [s, p] = isolated();
  at(p, s.exits[1]);
  B.tick(s, [], 6);
  a.equal(p.exit, 0);
  p.loot.push('key');
  B.tick(s, [], 2);
  a(p.exit > 1.9);
  B.action(s, p, 'drop', 0);
  B.tick(s, []);
  a.equal(p.exit, 0);
  B.action(s, p, 'take', 0);
  B.action(s, p, 'safe', 0);
  a.equal(p.safe, 'key');
  at(p, s.exits[0]);
  B.tick(s, [], 4);
  at(p, s.exits[1]);
  B.tick(s, [], 1);
  a.equal(p.state, 'live');
  a(Math.abs(p.exit - 1) < 1e-8);
  B.tick(s, [], 4);
  a.equal(p.state, 'out');
}
for (const hard of [false, true]) {
  const wallet = B.fresh();
  const [s, p] = isolated(B.deploy(wallet), hard);
  p.loot.push('gold', 'chip');
  B.action(s, p, 'safe', 1);
  B.tick(s, [], s.left - 5);
  a.equal(p.state, 'live');
  at(p, s.exits[0]);
  B.tick(s, [], 5);
  a.equal(s.left, 0);
  a.equal(p.state, 'time');
  a.equal(p.exit, 0);
  a(!s.events.some(e => e.type === 'win'));
  B.settle(wallet, p, 0, hard);
  a.deepEqual(wallet.gear, ['w0']);
  a.equal(count(wallet.stash, 'chip'), 1);
  a(!wallet.stash.includes('gold'));
}
{
  const [s, p, b] = range();
  at(p, s.exits[0]);
  Object.assign(b, {x:0, z:-40, yaw:0, aim:3, cd:0, target:p.id});
  s.t = 10;
  p.exit = 5 - 1/60;
  p.hp = 1;
  B.tick(s, []);
  a.equal(p.state, 'dead');
  a(!s.events.some(e => e.type === 'win'));
}
console.log('extraction, interruption, keys, last-frame death and timeout OK');

{
  const wallet = B.fresh(), initial = wallet.cash;
  for (const k of ['w0', 'gold', 'core', 'key', 'w3', 'unknown', 'constructor']) rejectTrade(wallet, 'buy', k);
  rejectTrade(wallet, 'sell', 'mag');
  rejectTrade(wallet, 'equip', 'mag');
  a(B.trade(wallet, 'buy', 'mag'));
  a.equal(wallet.cash, initial - B.items.mag[1]);
  a(B.trade(wallet, 'equip', 'mag'));
  rejectTrade(wallet, 'sell', 'mag');
  a(B.trade(wallet, 'off', 'mag'));
  a(B.trade(wallet, 'sell', 'mag'));
  a.equal(wallet.cash, initial - B.items.mag[1] + B.price('mag'));
  rejectTrade(wallet, 'sell', 'mag');
  a(B.trade(wallet, 'equip', 'optic'));
  a(B.trade(wallet, 'buy', 'scope'));
  a(B.trade(wallet, 'equip', 'scope'));
  a.equal(count(wallet.stash, 'optic'), 1);
  a(!wallet.gear.includes('optic'));
  a(B.trade(wallet, 'off', 'w1'));
  a(wallet.gear.includes('w0'));
  rejectTrade(wallet, 'off', 'w0');
  a(B.trade(wallet, 'equip', 'w1'));
  a(!wallet.stash.includes('w0'));
  for (let i = 0; i < 2; i++) {
    a(B.trade(wallet, 'buy', 'kit'));
    a(B.trade(wallet, 'equip', 'kit'));
  }
  rejectTrade(wallet, 'equip', 'kit');
}
{
  const wallet = B.fresh(), gear = B.deploy(wallet);
  const [s, p] = isolated(gear);
  a.equal(B.deploy(wallet), null);
  a.equal(wallet.runs, 1);
  rejectTrade(wallet, 'buy', 'kit');
  rejectTrade(wallet, 'sell', 'grip');
  a.equal(B.settle(wallet, p, 0, false), 0);
  a(wallet.pending);
  p.loot.push('gold', 'lens', 'chip');
  for (const index of [0, -1, .5, 9, '1', 'length']) B.action(s, p, 'safe', index);
  a.equal(p.safe, null);
  B.action(s, p, 'safe', 1);
  a.equal(wallet.pending.safe, 'lens');
  B.action(s, p, 'safe', 1);
  a.equal(wallet.pending.safe, 'chip');
  a.deepEqual(p.loot, ['gold', 'lens']);
  B.finish(s, p, 'dead');
  B.settle(wallet, p, 0, false);
  a.equal(wallet.pending, null);
  a.equal(count(wallet.stash, 'chip'), 1);
  a(!wallet.stash.includes('lens'));
  a(!wallet.stash.includes('gold'));
  B.settle(wallet, p, 0, false);
  a.equal(count(wallet.stash, 'chip'), 1);
  B.deploy(wallet);
  B.settle(wallet, p, 0, false);
  a(wallet.pending);
  a.equal(count(wallet.stash, 'chip'), 1);
}
for (const hard of [false, true]) {
  // The browser creates a player from a copy before committing the deployment.
  const wallet = B.fresh(), initial = wallet.cash;
  const [s, p] = isolated(wallet.gear.slice(), hard);
  B.deploy(wallet);
  p.loot.push('core', 'watch');
  B.action(s, p, 'safe', 1);
  wallet.pending.safe = p.safe;
  at(p, s.exits[0]);
  B.tick(s, [], 5);
  const bonus = hard ? 8000 : 4000;
  a.equal(B.settle(wallet, p, 0, hard), bonus);
  a.equal(wallet.cash, initial + bonus);
  a.equal(wallet.wins, 1);
  a.equal(wallet.record, bonus + B.value(['core', 'watch']));
  a.deepEqual(wallet.cleared, [0]);
  a(!wallet.gear.includes('ammo'));
  a.equal(count(wallet.stash, 'watch'), 1);
  a.equal(count(wallet.stash, 'core'), 1);
  const settled = structuredClone(wallet);
  a.equal(B.settle(wallet, p, 0, hard), 0);
  a.deepEqual(wallet, settled);
}
console.log('economy and casualty OK');

// Simulate an asynchronous squad start and a copied final player snapshot.
// Neither the state nor the caller has the return value of deploy().
async function squadSettlement() {
  for (const me of [0, 1]) for (const result of ['out', 'dead']) {
    const wallet = B.fresh(), initial = wallet.cash;
    const gears = [['w0'], ['w0']];
    gears[me] = wallet.gear.slice();
    const state = B.start(2, gears, 92, true);
    const s = await new Promise(resolve => setImmediate(resolve, state));
    const p = s.players[me];
    B.deploy(wallet);
    p.loot.push('core', 'chip');
    B.action(s, p, 'safe', 1);
    a.equal(p.safe, 'chip');
    B.finish(s, p, result);
    const local = structuredClone(p);
    wallet.pending.safe = local.safe;
    const win = result === 'out', bonus = win ? 8000 : 0;
    a.equal(B.settle(wallet, local, s.id, s.hard), bonus);
    a.equal(wallet.pending, null);
    a.equal(wallet.cash, initial + bonus);
    a.equal(wallet.wins, Number(win));
    a.equal(count(wallet.stash, 'chip'), 1);
    a.equal(count(wallet.stash, 'core'), Number(win));
    a.deepEqual(wallet.gear, win ? ['w1', 'kit', 'kit'] : ['w0']);
    a.deepEqual(wallet.cleared, win ? [2] : []);
    const after = structuredClone(wallet);
    B.settle(wallet, structuredClone(local), s.id, s.hard);
    a.deepEqual(wallet, after);
  }
  console.log('start before deploy, async host/guest snapshots and manual safe sync OK');
}
squadSettlement().catch(error => { console.error(error); process.exitCode = 1; });
