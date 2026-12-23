// Dusk Post — original score and miniature synth. No samples, assets or DOM hooks.
(function (root) {
  'use strict';
  if (root.PostAudio) return; // A second script tag must not orphan a running player.

  // D major. Lowercase starts at C#4, uppercase at C#5; '-' is a rest.
  // A suffix counts sixteenths (default: two). Each row is one 4/4 bar.
  const pitches = { c: 61, d: 62, e: 64, f: 66, g: 67, a: 69, b: 71,
                    C: 73, D: 74, E: 76, F: 78 };
  // Bass, answering bass, then four close-voiced keys, low to high.
  const chords = {
    D:  [38, 45, 54, 57, 61, 64],  D6: [38, 45, 54, 57, 59, 62],
    DF: [42, 45, 54, 57, 62, 64],  AC: [37, 40, 52, 57, 61, 64],
    G:  [43, 38, 55, 59, 62, 66],  G6: [43, 38, 55, 59, 62, 64],
    Bm: [35, 42, 54, 57, 59, 62],  'F#m': [42, 37, 52, 57, 61, 66],
    Em: [40, 47, 55, 59, 62, 64],  E7: [44, 40, 52, 56, 59, 62],
    As: [45, 40, 55, 57, 62, 64],  A:  [45, 40, 52, 57, 61, 64],
    Gm: [43, 38, 55, 58, 62, 64]
  };

  const pages = {
    // On the mail shed roof: a little three-note pickup, then open sky.
    roof: [
      ['D6', '-4 f3 a1 b4 a -'],     ['G', 'd4 - f a3 g1 f4'],
      ['Em', 'e3 g1 b4 - a g e'],    ['As', 'd6 e4 - e f']
    ],
    // The main call: F#–A–B, a dip, then the leap to E.
    wing: [
      ['D', '- f3 a1 b3 a1 E4 D'],   ['AC', 'C3 b1 a4 - e a3 f1'],
      ['G6', 'g3 b1 D a4 f b g'],     ['As', 'e6 - d e a4']
    ],
    breeze: [
      ['Bm', '- f3 a1 b3 D1 F4 E'],  ['F#m', 'C4 a e - f a C'],
      ['Em', 'b3 a1 g e4 d g b'],    ['A', 'a6 - e a C E']
    ],
    // Lift above the cloud layer. The answering phrase starts on the beat.
    sun: [
      ['G', 'F5 E1 D4 b D E'],       ['DF', 'a3 f1 a D4 - E D'],
      ['Em', 'b4 g3 a1 b4 E D'],     ['A', 'C6 a -4 a b']
    ],
    islands: [
      ['G', 'D3 b1 g4 - f g a'],     ['F#m', 'C4 E3 C1 a4 f e'],
      ['Em', 'g3 e1 d e4 g b D'],    ['As', 'E6 D4 -4 e']
    ],
    // Half-time, low register, with a borrowed minor iv at the horizon.
    shade: [
      ['Bm', 'f6 d -4 f a'],         ['DF', 'e4 d4 a6 -'],
      ['G6', 'b4 - a g3 e1 d4'],     ['Gm', 'e6 d6 -4']
    ],
    climb: [
      ['DF', '-4 f a d4 - e'],       ['E7', 'e3 b1 b4 - d e b'],
      ['As', 'a3 g1 e g4 a b D'],    ['A', 'C4 E4 - e a C']
    ],
    return: [
      ['D6', '- f3 a1 b3 a1 F4 D'],  ['AC', 'E3 C1 a4 - e a C'],
      ['Bm', 'D3 F1 E D4 b a f'],    ['DF', 'a6 - f a D E']
    ],
    harbor: [
      ['G', 'F4 D b4 - b a'],        ['Em', 'g3 b1 a g4 e d e'],
      ['A', 'a3 C1 E C4 b a e'],     ['D6', 'd8 -4 e f']
    ],
    porch: [
      ['D6', '-10 a f d'],           ['DF', 'e4 - f a4 -4'],
      ['G6', 'b3 a1 g4 e4 d4'],      ['As', 'e6 -4 d e a']
    ],
    album: [
      ['G', '- d g3 a1 b4 - f'],     ['DF', 'a6 f4 - e d'],
      ['Em', 'e4 g b4 a g e'],       ['A', 'c4 e4 a4 -4']
    ],
    window: [
      ['Bm', 'b4 - a f3 d1 f4'],     ['Em', 'g6 e4 - b a'],
      ['As', 'e4 a D4 a e d'],       ['D6', 'd10 -6']
    ]
  };
  const scores = {
    title:   [86, 'roof', 'wing', 'islands', 'window'],
    flight:  [106, 'wing', 'breeze', 'sun', 'islands', 'shade', 'climb', 'return', 'harbor'],
    arrival: [80, 'porch', 'album', 'window'],
    album:   [76, 'album', 'shade', 'roof', 'window']
  };
  const routes = [ // transposition, flight tempo offset, broken-chord order
    [0, 0, [0, 2, 1, 3]], [-2, 4, [3, 1, 2, 0]], [3, 8, [1, 3, 2, 0]]
  ];
  let song = 'title', route = 0, unit = 15 / scores.title[0];

  // Arrange just the current bar. The second pass changes the orchestration,
  // rather than copying the entire tune or allocating a song-length buffer.
  function arrange(bar) {
    const book = scores[song], page = Math.floor(bar / 4);
    const part = book[1 + page % (book.length - 1)];
    const reprise = Math.floor(page / (book.length - 1)) % 2 === 1;
    const [chord, line] = pages[part][bar % 4];
    const [bass, fifth, ...keys] = chords[chord];
    const sky = song === 'flight', quiet = song === 'album' || song === 'arrival';
    const glide = part === 'shade' || (part === 'climb' && bar % 4 < 2);
    const drive = sky && !glide;
    const notes = Array.from({ length: 16 }, () => []);
    const put = (step, color, key, length, level, offset = 0) => {
      notes[step].push([color, key + routes[route][0], length * unit, level, offset]);
    };

    const airy = part === 'sun' || (reprise && part === 'wing');
    const lead = quiet || glide ? 'bell' : airy ? 'flute' : 'reed';
    let at = 0;
    for (const token of line.split(' ')) {
      const span = Number(token.slice(1)) || 2;
      if (token[0] !== '-') {
        const pitch = pitches[token[0]];
        const level = (quiet ? .072 : .091) * (span === 1 ? .68 : at % 4 ? .9 : 1);
        put(at, lead, pitch, span * .87, level);
        // A single, soft chip echo, never a feedback loop.
        if (span >= 3) put(at, 'echo', pitch, span * .66, level * .18, 3 * unit);
      }
      at += span;
    }

    const strum = (step, length, level) => {
      keys.forEach((pitch, i) => put(step, 'keys', pitch, length, level, i * .011));
    };
    if (drive) {
      put(0, 'bass', bass, 4.8, .115);
      put(6, 'bass', fifth, 1.55, .074);
      put(8, 'bass', bar % 2 ? bass : bass + 12, 3.7, .094);
      if (bar % 4 !== 3) put(14, 'bass', fifth, 1.5, .063);
      strum(2, 2.9, .029);
      strum(bar % 2 ? 10 : 9, 2.4, .025);
      if (part === 'sun' || part === 'return') strum(14, 1.4, .019);
    } else {
      put(0, 'bass', bass, 8.8, quiet ? .066 : .08);
      if (bar % 4 !== 3) put(10, 'bass', fifth, 3.7, .049);
      strum(0, 11, quiet ? .022 : .026);
    }

    const figure = routes[route][2];
    const pattern = drive ? [0, 6, 12, 14] : [2, 6, 8, 12];
    pattern.forEach((s, i) => {
      if ((drive && !reprise && i === 0) || (bar % 4 === 3 && i > 1)) return;
      const k = figure[reprise ? 3 - i : i];
      put(s, 'pluck', keys[k] + (quiet || (reprise && i === 2) ? 12 : 0), 2.6, i === 2 ? .033 : .026);
    });

    if (drive || (song === 'title' && (part === 'wing' || part === 'islands'))) {
      const weight = drive ? 1 : .53;
      const drum = (step, kind, length, level) => notes[step].push([kind, 0, length, level * weight, 0]);
      drum(0, 'kick', .17, .137);
      drum(bar % 2 ? 10 : 8, 'kick', .15, .103);
      for (const s of [4, 12]) {
        drum(s, 'brush', .115, .049);
        drum(s, 'rim', .076, .034);
      }
      for (const s of [2, 6, 10, 14]) drum(s, 'brush', .046, s === 6 ? .027 : .018);
      if (bar % 4 === 3) drum(15, 'brush', .056, .022);
    }
    return notes;
  }

  // A short harmonic palette instead of raw square waves. Each row is
  // [sine partials, attack, decay, sustain fraction, release, stereo pan].
  const colors = {
    reed:  [[1, .14, .25, .045, .082, 0, .027], .014, .12, .68, .115, -.055],
    flute: [[1, .25, .085, .03],                .026, .14, .75, .14,   .05],
    echo:  [[1, .08, .04],                      .038, .16, .38, .22,   .36],
    bell:  [[1, .27, .04, .105, 0, .025],       .009, .43, .22, .34,  -.12],
    pluck: [[1, .32, .17, .06, .024],           .007, .24, .11, .14,   .29],
    keys:  [[1, .16, -.09, .04, .028],          .031, .35, .33, .21,  -.21],
    bass:  [[1, .44, .21, .07],                 .012, .24, .55, .086,  0],
    kick:  [[1, .19],                           .004, .18, .012, .03,  0],
    rim:   [[1, .35, .14],                      .003, .08, .023, .025, -.11],
    brush: [null,                               .003, .12, .022, .04,   .16],
    wind:  [null,                               .073, .34, .23, .21,    .12]
  };

  // Deterministic band-limited paper/air noise, shared by all one-shots.
  function noise(ac, low, high) {
    const sr = ac.sampleRate;
    const buffer = ac.createBuffer(1, sr, sr);
    const data = buffer.getChannelData(0);
    const slow = 1 - Math.exp(-2 * Math.PI * low / sr);
    const fast = 1 - Math.exp(-2 * Math.PI * high / sr);
    let seed = 21703, a = 0, b = 0;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      a += (white - a) * fast;
      b += (white - b) * slow;
      data[i] = (a - b) * 1.65;
    }
    return buffer;
  }

  function makeBank(ac) {
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.min(4450, ac.sampleRate * .42);
    filter.Q.value = -4;
    filter.connect(ac.destination);
    const bank = {};
    for (const [name, [partials, , , , , pan]] of Object.entries(colors)) {
      const out = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
      if (out.pan) out.pan.value = pan;
      out.connect(filter);
      const wave = partials && ac.createPeriodicWave(new Float32Array(partials.length + 1),
                                                   new Float32Array([0, ...partials]));
      const buffer = partials ? null : name === 'wind' ? noise(ac, 130, 1200) : noise(ac, 980, 5100);
      bank[name] = { out, wave, buffer };
    }
    return bank;
  }

  let ctx = null, bank;
  const voices = new Set();
  const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

  function voice(time, name, key, length, level, fx = false, bend) {
    if (voices.size >= 64) return;
    const { out, wave, buffer } = bank[name];
    const [, attack, decay, sustain, release] = colors[name];
    const source = buffer ? ctx.createBufferSource() : ctx.createOscillator();
    const env = ctx.createGain();
    if (buffer) {
      source.buffer = buffer;
    } else {
      source.setPeriodicWave(wave);
      const drum = name === 'kick' || name === 'rim';
      const start = drum ? (name === 'kick' ? 139 : 245) : frequency(key);
      const end = drum ? (name === 'kick' ? 53 : 166) : frequency(bend ?? key);
      source.frequency.setValueAtTime(start, time);
      if (start !== end) source.frequency.exponentialRampToValueAtTime(end, time + length * .78);
      if (name === 'reed' || name === 'flute') {
        // Small breath into the note, delayed six-cent vibrato on held notes.
        source.detune.setValueAtTime(-11, time);
        source.detune.linearRampToValueAtTime(0, time + .033);
        let cents = 6;
        for (let dt = .275; dt < length; dt += .104, cents *= -1) {
          source.detune.linearRampToValueAtTime(cents, time + dt);
        }
      }
    }
    const gain = env.gain, off = time + length, endTime = off + release;
    const peak = time + Math.min(attack, length * .45);
    gain.setValueAtTime(0, time);
    gain.linearRampToValueAtTime(level, peak);
    gain.exponentialRampToValueAtTime(level * sustain, Math.min(off, peak + decay));
    gain.setValueAtTime(level * sustain, off);
    gain.exponentialRampToValueAtTime(.00004, endTime);
    gain.linearRampToValueAtTime(0, endTime + .004);
    source.connect(env);
    env.connect(out);
    const v = { source, env, fx, time };
    voices.add(v);
    source.onended = () => {
      voices.delete(v);
      source.disconnect();
      env.disconnect();
      source.onended = null;
    };
    source.start(time);
    source.stop(endTime + .006);
  }

  function fade(includeFx) {
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const v of voices) {
      if (v.fading || (v.fx && !includeFx)) continue;
      v.fading = true;
      const gain = v.env.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(t);
      else {
        const level = gain.value;
        gain.cancelScheduledValues(t);
        gain.setValueAtTime(level, t);
      }
      if (v.time >= t) gain.setValueAtTime(0, t);
      gain.linearRampToValueAtTime(0, t + .028);
      v.source.stop(t + .03);
    }
  }

  // One audio-clock lookahead for all scenes. A hidden tab suspends the
  // actual context: keep its queued audio, including partially played notes.
  let enabled = true, hidden = false, paused = false;
  let timer = null, cursor = 0, due = 0, remaining = 0, barNotes;
  const stepTime = step => unit * (step % 4 < 2 ? 1.06 : .94);
  const awake = () => enabled && !hidden;

  function stopTimer() {
    if (timer !== null) root.clearInterval(timer);
    timer = null;
  }

  // In the pause menu the context stays live for UI sounds. Cancel the
  // backing track and rewind only the ticks that have not sounded yet.
  function stopClock() {
    stopTimer();
    if (!due) return;
    const now = ctx.currentTime;
    while (cursor && due - stepTime(cursor - 1) >= now) due -= stepTime(--cursor);
    remaining = Math.max(0, due - now);
    due = 0;
    barNotes = null;
  }

  function pump() {
    const now = ctx.currentTime;
    if (due < now) due = now + .015; // Do not play a burst after a stalled frame.
    while (due < now + .19) {
      const tick = cursor % 16;
      if (!barNotes || !tick) barNotes = arrange(Math.floor(cursor / 16));
      for (const [color, key, length, level, offset] of barNotes[tick]) {
        voice(due + offset, color, key, length, level);
      }
      due += stepTime(cursor++);
    }
  }

  function startClock() {
    if (!ctx || !awake() || paused || timer !== null || ctx.state !== 'running') return;
    if (!due) due = ctx.currentTime + Math.max(.015, remaining);
    timer = root.setInterval(pump, 48);
    pump();
  }

  function scene(name, routeIndex = 0) {
    if (name === 'pause') {
      if (!paused) {
        paused = true;
        stopClock();
        fade(false);
      }
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(scores, name)) return;
    const index = Number.isFinite(routeIndex) ? Math.max(0, Math.floor(routeIndex)) % routes.length : 0;
    if (song !== name || route !== index) {
      stopClock();
      fade(false);
      song = name;
      route = index;
      unit = 15 / (scores[song][0] + (song === 'flight' ? routes[route][1] : 0));
      cursor = remaining = 0;
      barNotes = null;
    }
    paused = false;
    startClock();
  }

  const cooldown = { click: .035, start: .25, letter: .055, boost: .16, hit: .14, finish: .62, stamp: .09 };
  const last = new Map();
  function play(name, combo = 0) {
    if (!ctx || !awake() || !Object.prototype.hasOwnProperty.call(cooldown, name)) return;
    if (ctx.state !== 'running' && pending?.action !== 'resume') return;
    const t = ctx.currentTime + .005;
    if (t - (last.get(name) ?? -1) < cooldown[name]) return;
    last.set(name, t);
    const shift = routes[route][0];
    const fx = (delay, color, key, duration, level, bend) => {
      voice(t + delay, color, key + shift, duration, level, true, bend == null ? undefined : bend + shift);
    };
    switch (name) {
      case 'click':
        fx(0, 'pluck', 71, .061, .081, 69);
        fx(0, 'brush', 0, .034, .028);
        break;
      case 'start':
        [66, 69, 71, 76, 74].forEach((p, i) => {
          fx([0, .085, .14, .265, .38][i], 'flute', p, i === 4 ? .24 : .094, .103);
        });
        fx(0, 'wind', 0, .29, .064);
        break;
      case 'letter': {
        const steps = [62, 64, 66, 69, 71, 74, 76, 78, 81];
        const i = Number.isFinite(combo) ? Math.max(0, Math.min(6, Math.floor(combo))) : 0;
        fx(0, 'pluck', steps[i], .095, .108);
        fx(.074, 'bell', steps[i + 2], .17, .087);
        fx(0, 'brush', 0, .055, .026);
        break;
      }
      case 'boost':
        fx(0, 'wind', 0, .42, .117);
        fx(0, 'bass', 45, .32, .075, 57);
        fx(.07, 'flute', 57, .34, .067, 69);
        fx(.28, 'bell', 74, .15, .059);
        break;
      case 'hit':
        fx(0, 'kick', 0, .19, .156);
        fx(0, 'brush', 0, .105, .081);
        fx(.014, 'reed', 62, .235, .092, 47);
        break;
      case 'finish':
        [57, 62, 66, 69, 71, 76, 74].forEach((p, i) => fx(i * .103, 'bell', p, i === 6 ? .58 : .21, .092));
        [50, 57, 66, 71].forEach(p => fx(.618, 'keys', p, .61, .042));
        break;
      case 'stamp':
        fx(0, 'brush', 0, .083, .093);
        fx(.016, 'bass', 50, .095, .156, 36);
        fx(.084, 'rim', 0, .056, .048);
        fx(.113, 'pluck', 69, .102, .064);
        break;
    }
  }

  // A queued suspend may not have changed ctx.state yet when visibility
  // flips back. Pair each request with its own completion, not a second timer.
  let pending = null;
  function syncPower() {
    if (!ctx || ctx.state === 'closed') return;
    const on = awake(), action = on ? 'resume' : 'suspend';
    if (!enabled) {
      stopClock();
      fade(true);
      last.clear();
    } else if (hidden) stopTimer();
    if (pending && pending.action === action) return pending.done;
    if (!pending && ctx.state === (on ? 'running' : 'suspended')) {
      if (on) startClock();
      return;
    }
    const request = { action };
    pending = request;
    const failed = () => {
      if (pending !== request) return;
      pending = null;
      if (!on) { stopClock(); fade(true); }
    };
    try {
      request.done = Promise.resolve(ctx[action]()).then(() => {
        if (pending !== request) return;
        pending = null;
        if (on) startClock();
      }, failed);
      return request.done;
    } catch { failed(); }
  }

  function unlock() {
    if (!ctx || ctx.state === 'closed') {
      let ac;
      try {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (!Audio) return;
        ac = new Audio();
        bank = makeBank(ac);
        ctx = ac;
        ctx.onstatechange = () => {
          if (ac !== ctx) return;
          if (ac.state === 'running') startClock();
          else if (ac.state === 'closed') {
            stopClock();
            pending = null;
            last.clear();
            voices.clear();
            ac.onstatechange = null;
            ctx = bank = null;
          } else stopTimer();
        };
      } catch {
        try { if (ac) Promise.resolve(ac.close()).catch(() => {}); } catch { /* no audio device */ }
        return;
      }
    }
    return syncPower();
  }

  function setEnabled(value) {
    enabled = !!value;
    return syncPower();
  }
  function setHidden(value) {
    hidden = !!value;
    return syncPower();
  }

  root.PostAudio = { unlock, setEnabled, scene, play, setHidden };
})(globalThis);
