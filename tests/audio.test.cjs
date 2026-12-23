// Run with node --test tests/audio.test.cjs. No speakers, network or real timers.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const script = new vm.Script(fs.readFileSync(path.join(__dirname, '../src/audio.js'), 'utf8'));
const effects = ['click', 'start', 'letter', 'boost', 'hit', 'finish', 'stamp'];

function load(host) {
  script.runInNewContext(host); // no window, document or DOM event API
  return host.PostAudio;
}

test('missing, denied or incomplete Web Audio stays silent', async () => {
  for (const AudioContext of [undefined, class { constructor() { throw Error('denied'); } }, class {}]) {
    const a = load({ AudioContext });
    a.scene('flight', 2);
    await a.unlock();
    for (const s of ['title', 'flight', 'pause', 'arrival', 'album']) a.scene(s);
    for (const name of effects) a.play(name, 4);
    a.setEnabled(false); a.setHidden(true); a.setEnabled(true); a.setHidden(false);
  }
});

// Record scheduled notes rather than checking private score data. The audio
// clock freezes on suspend and delivers ended events only after stop time.
function rig() {
  let id = 0;
  const timers = new Map(), live = new Set(), log = [];
  const param = () => ({
    setValueAtTime(x, t) {
      assert.ok(Number.isFinite(x) && Number.isFinite(t) && t >= 0);
      this.initial ??= x;
      this.value = x;
    },
    linearRampToValueAtTime(x, t) { this.setValueAtTime(x, t); },
    exponentialRampToValueAtTime(x, t) { assert.ok(x > 0); this.setValueAtTime(x, t); },
    cancelScheduledValues() {}
  });
  const node = () => ({
    connect(n) { this.output = n; },
    disconnect() { this.disconnected = true; }
  });
  const source = () => ({ ...node(), frequency: param(), detune: param(), setPeriodicWave() {},
    start(t) {
      assert.ok(Number.isFinite(t) && t >= ac.currentTime);
      live.add(this);
      log.push({ time: t, pitch: this.frequency.initial || 0 });
    },
    stop(t) { assert.ok(Number.isFinite(t)); this.end = t; }
  });
  const ac = {
    count: 0, currentTime: 0, sampleRate: 44100, state: 'suspended', destination: node(),
    async resume() { await Promise.resolve(); this.state = 'running'; this.onstatechange(); },
    async suspend() { await Promise.resolve(); this.state = 'suspended'; this.onstatechange(); },
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createGain: () => ({ ...node(), gain: param() }),
    createPeriodicWave: () => ({}),
    createBuffer: (_, size) => ({ getChannelData: () => new Float32Array(size) }),
    createOscillator: source, createBufferSource: source
  };
  const api = load({
    webkitAudioContext: function () { ac.count++; return ac; },
    setInterval(fn) { timers.set(++id, fn); return id; },
    clearInterval(token) { assert.ok(timers.delete(token)); }
  });
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds * 25); i++) {
      if (ac.state === 'running') ac.currentTime += .04;
      for (const s of live) {
        if (s.end > ac.currentTime) continue;
        live.delete(s);
        s.onended();
        assert.ok(s.disconnected && s.output.disconnected);
      }
      for (const fn of timers.values()) fn();
    }
  }
  return { api, ac, timers, live, log, advance };
}

test('gesture only, one clock, independent mute/visibility and rapid visibility changes', async () => {
  const { api: a, ac, log, timers, advance } = rig();
  a.scene('flight', 1); a.play('start'); a.setHidden(false);
  assert.equal(ac.count, 0);
  await Promise.all([a.unlock(), a.unlock(), a.unlock()]);
  const n = log.length;
  assert.ok(n > 0);
  for (let i = 0; i < 10; i++) { a.scene('flight', 1); a.unlock(); }
  assert.equal(ac.count, 1); assert.equal(timers.size, 1); assert.equal(log.length, n);
  await a.setHidden(true); advance(1);
  assert.equal(timers.size, 0); assert.equal(ac.currentTime, 0);
  await a.setHidden(false);
  assert.equal(log.length, n); // already queued notes are not scheduled again
  await a.setHidden(true); await a.setEnabled(false); await a.setHidden(false);
  a.play('letter'); advance(1);
  assert.equal(timers.size, 0); assert.equal(log.length, n); assert.equal(ac.state, 'suspended');
  await a.setEnabled(true);
  await Promise.all([a.setHidden(true), a.setHidden(false)]);
  assert.equal(ac.state, 'running'); assert.equal(timers.size, 1);
  advance(1); assert.ok(log.length > n);
});

test('all arrangements loop and pause releases all notes without losing the route', async () => {
  const { api: a, timers, live, log, advance } = rig();
  a.scene('pause'); await a.unlock();
  const starts = new Set();
  for (const [name, route] of [['title'], ['album'], ['arrival'], ['flight', 0], ['flight', 1], ['flight', 2]]) {
    const n = log.length;
    a.scene(name, route);
    if (name === 'flight') starts.add(log[n].pitch);
    assert.equal(timers.size, 1);
    advance(160);
    assert.ok(log.length > n + 500 && live.size < 32);
    a.scene('pause'); advance(.8);
    assert.equal(timers.size, 0); assert.equal(live.size, 0);
  }
  assert.equal(starts.size, 3);
});

test('pause continues the phrase, menu effects work, combo climbs then caps', async () => {
  const { api: a, log, live, advance } = rig();
  a.scene('flight', 2); await a.unlock();
  const opening = log[0].pitch;
  advance(.24); a.scene('pause'); advance(.4);
  const sounds = new Set();
  function play(name, combo) {
    const n = log.length;
    a.play(name, combo);
    const end = log.length;
    assert.ok(end > n);
    a.play(name, combo); assert.equal(log.length, end);
    advance(1.8); assert.equal(live.size, 0);
    return log.slice(n).map(v => v.pitch);
  }
  for (const fx of effects) sounds.add(JSON.stringify(play(fx, 0)));
  assert.equal(sounds.size, effects.length);
  assert.ok(play('letter', 3)[0] > play('letter', 0)[0]);
  assert.deepEqual(play('letter', 999), play('letter', 1000));
  const n = log.length;
  a.scene('flight', 2); advance(.5);
  assert.ok(log.length > n); assert.notEqual(log[n].pitch, opening);
});
