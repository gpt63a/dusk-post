'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const Flight = require('../src/flight.js');

const routes = [0, 1, 2, 3, 4];
const aspects = [2 / 5, 9 / 20, 9 / 16, 1, 16 / 9, 32 / 9];
const tick = 1 / 120;
const types = events => events.map(event => event.type);
const copy = value => JSON.parse(JSON.stringify(value));

function near(actual, expected, tolerance = 1e-8) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);
}

test('经典脚本和 CommonJS 提供相同的无依赖 API；每次起飞的状态独立', () => {
  const browser = {};
  vm.runInNewContext(readFileSync(require.resolve('../src/flight.js'), 'utf8'), browser);
  assert.deepEqual(Object.keys(browser), ['PostFlight']);
  assert.deepEqual(Object.keys(Flight).sort(), ['create', 'resize', 'step']);
  const a = Flight.create(2, 1);
  const b = browser.PostFlight.create(2, 1);
  const fresh = Flight.create(2, 1);
  assert.equal(Object.getPrototypeOf(a), Object.prototype);
  assert.deepEqual(copy(b), a);
  const initial = copy(a);
  for (const held of [false, true, true, false]) {
    assert.deepEqual(copy(browser.PostFlight.step(b, 0.4, held)), Flight.step(a, 0.4, held));
  }
  Flight.resize(a, 9 / 16);
  browser.PostFlight.resize(b, 9 / 16);
  assert.deepEqual(copy(b), a);
  assert.deepEqual(fresh, initial);
  assert.notEqual(a.items[0], fresh.items[0]);
  for (const bad of [-1, 0.5, 5]) assert.throws(() => Flight.create(bad, 1), RangeError);
});

test('五条航线开场有信、前段平缓，曲线有起伏，物件不堆叠并留出窄屏反应时间', () => {
  const halfWidth = { letter: 10, cloud: 27, ring: 14 };
  const profiles = new Set();
  for (const route of routes) {
    for (const aspect of aspects) {
      const s = Flight.create(route, aspect);
      assert.equal(s.route, route);
      assert.equal(s.height, 360);
      near(s.width, 360 * aspect);
      assert.ok(s.x >= 32 && s.x < s.width / 2);
      assert.equal(s.finished, false);
      for (const key of ['letters', 'combo', 'bestCombo', 'distance', 'elapsed', 'vy', 'boost', 'hurt']) {
        assert.equal(s[key], 0, key);
      }
      const mail = s.items.filter(i => i.type === 'letter');
      assert.equal(s.total, mail.length);
      assert.ok(s.total >= 40);
      assert.ok(s.items.some(i => i.type === 'cloud'));
      assert.ok(s.items.filter(i => i.type === 'ring').length >= 3);
      assert.ok(mail[0].x - 10 > s.x + 32 && mail[0].x + 10 <= s.width);
      if (aspect >= 9 / 20) assert.ok(mail[1].x + 10 <= s.width);
      assert.ok((s.width - s.x - 27 - 35) / s.speed >= 0.49, '云完整入屏后仍能避让');
      assert.ok(s.items.filter(i => i.x - s.x < s.speed * 5).every(i => i.type === 'letter'));
      assert.ok(mail.slice(0, 5).every(i => Math.abs(i.y - s.y) < 30));
      assert.ok(Math.max(...mail.map(i => i.y)) - Math.min(...mail.map(i => i.y)) >= 120);
      profiles.add(mail.slice(0, 20).map(i => i.y).join(','));
      let right = s.x + 32;
      for (const item of s.items) {
        assert.equal(item.used, false);
        assert.ok(item.y >= 80 && item.y <= 280);
        assert.ok(item.x - halfWidth[item.type] > right, '按世界 x 排序且图形留有间距');
        assert.ok(item.x - s.x < s.length);
        right = item.x + halfWidth[item.type];
      }
    }
  }
  assert.equal(profiles.size, 5);
});

// Only aim for fully visible mail/rings. Decide five times a second, with a
// further 100 ms input delay. No route lookup, future positions or direct steering.
function pilot() {
  let held = false;
  let aim;
  return s => {
    const target = s.items.find(item => !item.used && item.type !== 'cloud' &&
      item.x - s.distance >= s.x && item.x - s.distance <= s.width - 14);
    if (target) aim = target.y;
    const previous = held;
    held = s.y + s.vy * 0.15 > (aim ?? s.y);
    return [previous, held];
  };
}

for (const route of routes) {
  test(`航线 ${route + 1}：六种宽高比都能仅用按放全收、全连、穿环、无伤着陆`, () => {
    for (const aspect of aspects) {
      const s = Flight.create(route, aspect);
      const expected = s.items.filter(i => i.type !== 'cloud');
      const controls = pilot();
      let next = 0;
      let finishes = 0;
      let letters = 0;
      for (let n = 0; n < 300 && !s.finished; n++) {
        for (const held of controls(s)) {
          const before = s.distance;
          const events = Flight.step(s, 0.1, held);
          assert.ok(s.distance >= before && s.distance <= s.length);
          assert.ok(s.y >= 21 && s.y <= s.height - 21);
          for (const e of events) {
            assert.ok(e.x >= 0 && e.x <= s.width && e.y >= 0 && e.y <= s.height);
            if (e.type === 'finish') {
              assert.ok(s.finished);
              assert.deepEqual([e.x, e.y], [s.x, s.y]);
              finishes++;
              continue;
            }
            const item = expected[next++];
            assert.equal(e.type, item.type === 'ring' ? 'boost' : 'letter', `aspect=${aspect}`);
            assert.equal(item.used, true);
            assert.equal(e.y, item.y);
            assert.ok(e.x >= item.x - s.distance - 1e-8 && e.x <= item.x - before + 1e-8);
            if (e.type === 'letter') assert.equal(e.combo, ++letters);
          }
        }
      }
      assert.equal(next, expected.length);
      assert.equal(finishes, 1);
      assert.equal(s.distance, s.length);
      assert.ok(s.elapsed >= 35 && s.elapsed <= 55);
      assert.ok(s.items.some(i => i.type === 'cloud' && i.used), '穿云时免疫');
      assert.deepEqual([s.letters, letters, s.combo, s.bestCombo], Array(4).fill(s.total));
    }
  });
}

test('按住上升、松开下降；触顶触底均可立即脱离，非法时间不推进', () => {
  const s = Flight.create(0, 9 / 20);
  const initial = copy(s);
  for (const dt of [-1, 0, NaN, Infinity]) assert.deepEqual(Flight.step(s, dt, true), []);
  assert.deepEqual(s, initial);
  Flight.step(s, 3, true);
  const top = s.y;
  assert.ok(top >= 21 && top < initial.y - 80 && s.vy === 0);
  Flight.step(s, 0.1, false);
  assert.ok(s.y > top && s.vy > 0);
  Flight.step(s, 3, false);
  const bottom = s.y;
  assert.ok(bottom <= s.height - 21 && bottom > initial.y + 80 && s.vy === 0);
  Flight.step(s, 0.1, true);
  assert.ok(s.y < bottom && s.vy < 0);
});

test('五关全程长按或不操作均不会死亡；末段平滑接管，着陆只结算一次', () => {
  for (const route of routes) {
    for (const held of [false, true]) {
      const s = Flight.create(route, held ? 9 / 20 : 21 / 9);
      const events = Flight.step(s, (s.length - 160) / s.speed, held);
      assert.ok(!s.finished && types(events).includes('letter'));
      const opposite = copy(s);
      const startY = s.y;
      for (let n = 0; n < 120 && !s.finished; n++) {
        const before = s.y;
        events.push(...Flight.step(s, 1 / 30, held));
        Flight.step(opposite, 1 / 30, !held);
        near(s.y, opposite.y);
        assert.ok(s.y >= before && s.y - before < 6, '平滑下滑，不反向爬升或瞬移');
      }
      assert.ok(s.finished && s.elapsed >= 35 && s.elapsed <= 55);
      assert.ok(s.y > 250 && s.y < 300 && s.y !== startY);
      assert.equal(types(events).filter(t => t === 'finish').length, 1);
      assert.deepEqual([s.speed, s.vy, s.hurt, s.boost], [0, 0, 0, 0]);
      const final = copy(s);
      assert.deepEqual(Flight.step(s, 100, !held), []);
      assert.deepEqual(s, final);
    }
  }
});

test('飞行中反复横竖屏切换：保留相对距离、事件序列和完整结算', () => {
  const fixed = Flight.create(4, 16 / 9);
  const resized = copy(fixed);
  const controls = pilot();
  for (let n = 0; n < 300 && !fixed.finished; n++) {
    const aspect = aspects[n % aspects.length];
    Flight.resize(resized, aspect);
    near(resized.width, 360 * aspect);
    near(fixed.distance, resized.distance);
    for (const [i, item] of resized.items.entries()) {
      near(item.x - resized.x, fixed.items[i].x - fixed.x);
    }
    for (const held of controls(fixed)) {
      const a = Flight.step(fixed, 0.1, held);
      const b = Flight.step(resized, 0.1, held);
      assert.deepEqual(types(a), types(b));
      for (let i = 0; i < a.length; i++) {
        near(a[i].x - fixed.x, b[i].x - resized.x);
        near(a[i].y, b[i].y);
      }
    }
  }
  assert.ok(fixed.finished);
  Flight.resize(resized, 16 / 9);
  assert.deepEqual(resized, fixed);
});

// Place a short line of test items at the lower flight limit. Releasing the
// button keeps the altitude fixed; the nonzero camera offset checks event space.
function line(...entries) {
  const probe = Flight.create(0, 9 / 20);
  Flight.step(probe, 3, false);
  const s = Flight.create(0, 9 / 20);
  s.y = probe.y;
  s.distance = 360;
  s.items = entries.map(([type, dx, dy = 0]) => ({
    type, x: s.x + s.distance + dx, y: s.y + dy, used: false
  }));
  s.total = entries.filter(([type]) => type === 'letter').length;
  return s;
}

test('同一擦边距离能收信、穿环，但不撞云；事件是接触瞬间的屏幕坐标', () => {
  for (const [type, result] of [['letter', 'letter'], ['ring', 'boost'], ['cloud', null]]) {
    const s = line([type, 1, -27]);
    const events = Flight.step(s, tick, false);
    assert.deepEqual(types(events), result ? [result] : []);
    assert.equal(s.items[0].used, Boolean(result));
    if (result) {
      near(events[0].x, s.items[0].x - s.distance);
      near(events[0].y, s.items[0].y);
    }
  }
});

test('相邻物件的碰撞窗口重叠时，擦过前一个不能推迟下一个的事件', () => {
  for (const [first, next, event] of [
    ['cloud', 'letter', 'letter'], ['letter', 'cloud', 'hit'], ['letter', 'ring', 'boost']
  ]) {
    const s = line([first, -31, -85], [next, 20]);
    assert.deepEqual(types(Flight.step(s, tick, false)), [event]);
    assert.deepEqual(s.items.map(i => i.used), [false, true]);
    assert.deepEqual(Flight.step(s, 1, false), [], '前一物件离场时不重复触发');
  }
});

test('漏信只断一次连收，不误标已收，也不抹去最高连收', () => {
  const s = line(['letter', 24], ['letter', 84], ['letter', 144, -90], ['letter', 244]);
  const events = Flight.step(s, 2.25, false);
  assert.deepEqual(events.map(e => e.combo), [1, 2]);
  assert.deepEqual([s.letters, s.combo, s.bestCombo], [2, 0, 2]);
  assert.equal(s.items[2].used, false);
  assert.deepEqual(Flight.step(s, 1.5, false).map(e => e.combo), [1]);
  assert.deepEqual([s.letters, s.combo, s.bestCombo], [3, 1, 2]);
});

test('撞云断连、减速；保护期内第二朵云不重复伤害，到期恢复且可再次受伤', () => {
  const s = line(['letter', 26], ['letter', 80], ['cloud', 140], ['cloud', 196],
    ['letter', 256], ['cloud', 316]);
  const speed = s.speed;
  assert.deepEqual(types(Flight.step(s, 1, false)), ['letter', 'letter']);
  const hits = [];
  for (let i = 0; i < 60 && !s.hurt; i++) hits.push(...Flight.step(s, tick, false));
  assert.deepEqual(types(hits), ['hit']);
  assert.deepEqual([s.combo, s.bestCombo, s.letters], [0, 2, 2]);
  assert.ok(s.speed > 0 && s.speed < speed && s.hurt >= 1);
  const duration = s.hurt;
  assert.deepEqual(Flight.step(s, duration - 0.1, false), []);
  near(s.hurt, 0.1);
  assert.equal(s.items[3].used, true);
  assert.deepEqual(Flight.step(s, 0.1, false), []);
  assert.equal(s.hurt, 0);
  assert.equal(s.speed, speed);
  assert.deepEqual(types(Flight.step(s, 1.6, false)), ['letter', 'hit']);
  assert.deepEqual([s.combo, s.bestCombo, s.letters], [0, 2, 3]);
});

test('风环加速、扩大收信范围并免疫乌云；计时到零恢复，穿环能解除减速', () => {
  const path = [['letter', 76, -48], ['cloud', 136], ['letter', 196, -52]];
  const plain = line(...path);
  const boosted = line(['ring', 16], ...path);
  const speed = boosted.speed;
  assert.deepEqual(types(Flight.step(boosted, tick, false)), ['boost']);
  assert.ok(boosted.speed > speed && boosted.boost > 1);
  const duration = boosted.boost;
  assert.deepEqual(types(Flight.step(boosted, duration, false)), ['letter', 'letter']);
  assert.deepEqual([boosted.boost, boosted.hurt, boosted.speed, boosted.combo], [0, 0, speed, 2]);
  assert.ok(boosted.items.every(i => i.used));
  assert.deepEqual(types(Flight.step(plain, 3, false)), ['hit']);
  assert.equal(plain.letters, 0);
  const recovery = line(['cloud', 12], ['ring', 63]);
  assert.deepEqual(types(Flight.step(recovery, 0.9, false)), ['hit', 'boost']);
  assert.ok(recovery.hurt === 0 && recovery.boost > 0 && recovery.speed > speed);
});

test('卡帧不穿透：一次大步和 60 FPS 逐帧在连收、冲刺、受伤与终点上等价', () => {
  const a = line(['letter', 55], ['ring', 120], ['cloud', 180], ['letter', 248, -47],
    ['cloud', 420], ['letter', 520]);
  const b = copy(a);
  const events = Flight.step(a, 90, false);
  const frames = [];
  for (let i = 0; i < 3600 && !b.finished; i++) frames.push(...Flight.step(b, 1 / 60, false));
  assert.deepEqual(types(events), ['letter', 'boost', 'letter', 'hit', 'letter', 'finish']);
  assert.deepEqual(events, frames);
  assert.deepEqual(a, b);
  assert.ok(a.elapsed < 55 && a.finished);
});
