(function () {
  'use strict';

  const HEIGHT = 360;
  const START_Y = 176;
  const FLOOR = 290;
  const CEILING = 58;
  const RUNWAY_Y = 294;
  const PHRASE = 312;
  const APPROACH = 224;
  const MAX_STEP = 1 / 120;
  const EPSILON = 1e-9;

  // Each pair ends a smooth arc at the given altitude. A cloud at a turn
  // sits off the mail line; a ring leads through a cloud on the next arc.
  const ROUTES = [
    [
      [202, 'letter'], [155, 'cloud'], [108, 'ring'], [184, 'letter'],
      [238, 'cloud'], [177, 'ring'], [118, 'cloud'], [166, 'letter'],
      [226, 'ring'], [234]
    ],
    [
      [198, 'letter'], [135, 'ring'], [104, 'cloud'], [211, 'letter'],
      [250, 'cloud'], [136, 'ring'], [108, 'cloud'], [190, 'letter'],
      [248, 'ring'], [168, 'cloud'], [226]
    ],
    [
      [200, 'letter'], [151, 'cloud'], [238, 'ring'], [154, 'cloud'],
      [100, 'letter'], [198, 'ring'], [258, 'cloud'], [146, 'letter'],
      [102, 'ring'], [218, 'cloud'], [152, 'ring'], [237]
    ],
    [
      [195, 'letter'], [115, 'ring'], [228, 'letter'], [250, 'cloud'],
      [121, 'ring'], [96, 'cloud'], [215, 'letter'], [135, 'cloud'],
      [254, 'ring'], [131, 'cloud'], [226, 'ring'], [111, 'cloud'], [222]
    ],
    [
      [201, 'letter'], [246, 'cloud'], [105, 'ring'], [249, 'cloud'],
      [155, 'letter'], [94, 'ring'], [219, 'cloud'], [115, 'ring'],
      [260, 'cloud'], [109, 'letter'], [232, 'ring'], [98, 'cloud'],
      [176, 'ring'], [242]
    ]
  ];

  const RUN = [56, 106, 156, 206, 256];
  const REST = [62, 124, 188, 250];

  function smooth(t) {
    return t * t * (3 - 2 * t);
  }

  function makeItems(arcs, x) {
    const items = [];
    let from = START_Y;
    let afterRing = false;
    for (const [to, accent] of arcs) {
      const beats = accent === 'cloud' && !afterRing ? REST : RUN;
      for (const offset of beats) {
        const type = afterRing && offset === PHRASE / 2 ? 'cloud' : 'letter';
        const y = Math.round(from + (to - from) * smooth(offset / PHRASE));
        items.push({ type, x: x + offset, y, used: false });
      }
      x += PHRASE;
      if (accent) {
        const y = accent === 'cloud' ? to + (to < HEIGHT / 2 ? 66 : -66) : to;
        items.push({ type: accent, x, y, used: false });
      }
      afterRing = accent === 'ring';
      from = to;
    }
    return items;
  }

  function viewportWidth(aspect, fallback) {
    const width = HEIGHT * aspect;
    return Number.isFinite(width) && width > 0 ? width : fallback;
  }

  function playerX(width) {
    // Keep the tail on screen in portrait and reserve the rest for lookahead.
    return Math.min(width / 2, 160, Math.max(36, Math.round(width * 0.22)));
  }

  function resize(state, aspect) {
    const width = viewportWidth(aspect, state.width);
    const x = playerX(width);
    // Move the route origin with the plane, not the progress counter. Even
    // an item partway through its contact window keeps exactly the same dx.
    const delta = x - state.x;
    if (delta) {
      for (const item of state.items) item.x += delta;
    }
    state.x = x;
    state.width = width;
  }

  function cruise(route) {
    return 84 + 2 * route;
  }

  function create(route = 0, aspect = 16 / 9) {
    if (!Number.isInteger(route) || route < 0 || route >= ROUTES.length) {
      throw new RangeError('routeIndex must be an integer from 0 to 4');
    }
    const width = viewportWidth(aspect, 640);
    const x = playerX(width);
    const arcs = ROUTES[route];
    const items = makeItems(arcs, x);
    return {
      route, width, height: HEIGHT, x, y: START_Y, vy: 0,
      distance: 0, length: PHRASE * arcs.length + APPROACH,
      speed: cruise(route), elapsed: 0,
      letters: 0, total: items.filter(item => item.type === 'letter').length,
      combo: 0, bestCombo: 0, boost: 0, hurt: 0, finished: false,
      items, _next: 0, _landingY: null
    };
  }

  function fly(state, dt, held) {
    const left = state.length - state.distance;
    if (left <= APPROACH) {
      if (state._landingY === null) state._landingY = state.y;
      const t = 1 - left / APPROACH;
      const drop = RUNWAY_Y - state._landingY;
      state.y = state._landingY + drop * smooth(t);
      state.vy = drop * 6 * t * (1 - t) * state.speed / APPROACH;
      return;
    }

    // Ease into full controls at launch. Integrate velocity with linear drag
    // exactly so that a short tap is useful even at a low rendering rate.
    const target = (held ? -156 : 134) * Math.min(1, 0.32 + 0.48 * state.elapsed);
    const drag = 7.5;
    const dv = (target - state.vy) * (1 - Math.exp(-drag * dt));
    state.y += target * dt - dv / drag;
    state.vy += dv;
    if (state.y <= CEILING || state.y >= FLOOR) {
      state.y = Math.max(CEILING, Math.min(FLOOR, state.y));
      state.vy = 0;
    }
  }

  // Ellipse radii in screen-world units. Clouds only catch the fuselage;
  // envelopes and rings give credit for brushing them with a wing.
  const RADII = { letter: [33, 31], cloud: [35, 21], ring: [21, 34] };
  const MAGNET = [51, 59];

  function contacts(state, events) {
    // Adjacent contact windows overlap. Only retire a settled prefix; an
    // untouched cloud must not mask a letter or ring just behind it.
    let pendingLetter = false;
    for (let i = state._next; i < state.items.length; i++) {
      const item = state.items[i];
      const dx = item.x - state.x - state.distance;
      if (dx > MAGNET[0]) break;
      const mail = item.type === 'letter';
      const normal = RADII[item.type];
      if (item.used || dx < -normal[0]) {
        if (i === state._next) {
          if (mail && !item.used) state.combo = 0;
          state._next++;
        }
        continue;
      }

      // Keep mail in delivery order until a miss is certain. Clouds and
      // rings still react immediately, independently of the current streak.
      if (mail && pendingLetter) continue;
      const [rx, ry] = mail && state.boost > 0 ? MAGNET : normal;
      const dy = item.y - state.y;
      if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1) {
        if (mail) pendingLetter = true;
        continue;
      }
      item.used = true;
      const x = item.x - state.distance;
      if (mail) {
        state.letters++;
        state.combo++;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        events.push({ type: 'letter', x, y: item.y, combo: state.combo });
      } else if (item.type === 'ring') {
        state.boost = 1.75;
        state.hurt = 0;
        events.push({ type: 'boost', x, y: item.y });
      } else if (!state.hurt && !state.boost) {
        state.combo = 0;
        state.hurt = 1.2;
        events.push({ type: 'hit', x, y: item.y });
      }
    }
  }

  function step(state, dt, held) {
    const events = [];
    if (!Number.isFinite(dt) || dt <= 0 || state.finished) return events;
    // Consume the whole frame, including stalls, without tunnelling or
    // advancing the clock beyond touchdown.
    while (dt > EPSILON && !state.finished) {
      // End a substep at the exact expiry of a speed effect. Snap away
      // floating-point dust so it cannot grant an extra tick of immunity.
      const effect = state.boost || state.hurt || Infinity;
      const h = Math.min(dt, MAX_STEP, effect, (state.length - state.distance) / state.speed);
      dt -= h;
      state.elapsed += h;
      state.distance += h * state.speed;
      state.boost = state.boost > h + EPSILON ? state.boost - h : 0;
      state.hurt = state.hurt > h + EPSILON ? state.hurt - h : 0;
      fly(state, h, held);
      contacts(state, events);

      const left = state.length - state.distance;
      if (left <= EPSILON) {
        state.distance = state.length;
        state.y = RUNWAY_Y;
        state.vy = state.speed = state.boost = state.hurt = 0;
        state.finished = true;
        events.push({ type: 'finish', x: state.x, y: state.y });
      } else {
        const factor = state.boost > 0 ? 1.45 : state.hurt > 0 ? 0.65 : 1;
        const brake = Math.min(1, 0.25 + 0.75 * left / 40);
        state.speed = cruise(state.route) * factor * brake;
      }
    }
    return events;
  }

  const api = { create, step, resize };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else globalThis.PostFlight = api;
})();
