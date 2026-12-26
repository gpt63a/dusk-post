// Breakwater duo. Load as a classic script after raid.js; only host/join need PeerJS.
// The UI owns deploy/settle and clears s.events in frame. Keep ticking the host
// after player 0 finishes. quit is an in-raid command, close tears down the room.
(() => {
'use strict';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', PREFIX = 'bw-squad-v1-';
const STEP = 1 / 60, TIMEOUT = 15000, MAX_CRATES = 256, MAX_FRAME = 49152;
const actions = ['use', 'take', 'safe', 'drop', 'supply', 'reload', 'heal', 'quit'];
const keys = ['run', 'crouch', 'aim', 'fire'];
const live = p => p.state === 'live';
const bool = x => typeof x === 'boolean';
const num = (x, min, max) => Number.isFinite(x) && x >= min && x <= max;
const int = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
const record = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const item = k => typeof k === 'string' && Object.hasOwn(BW.items, k);
const items = (v, max) => Array.isArray(v) && v.length <= max && v.every(item);
const mapId = id => int(id, 0, BW.maps.length - 1);
const seeded = n => int(n, 0, 0xffffffff);
const random = () => globalThis.crypto?.getRandomValues(new Uint32Array(1))[0] ?? Math.floor(Math.random() * 4294967296);
const token = length => Array.from({length}, () => ALPHABET[random() % 32]).join('');

// Match BW.trade and BW.action: one per slot, up to four kits and four ammo.
function gearOK(gear) {
  if (!items(gear, 15)) return false;
  const slots = new Set();
  let kits = 0, ammo = 0;
  for (const k of gear) {
    const slot = BW.items[k][3];
    if (k === 'kit') { kits++; continue; }
    if (k === 'ammo') { ammo++; continue; }
    if (slot === '回收物' || slot === '任务物' || slots.has(slot)) return false;
    slots.add(slot);
  }
  return slots.has('主武器') && ammo <= 4 && kits <= 4;
}

// Bind a command to what the player actually saw, not just a shifting index.
// In particular, use on an opened crate is implicitly take(0) in BW.action.
function selection(s, p, name, index) {
  if (!actions.includes(name) || !int(index, 0, 127) || !live(p)) return null;
  if (name === 'use' || name === 'take') {
    const ci = BW.near(s, p), c = s.crates[ci];
    if (!c || (name === 'take' && (!c.seen || !c.list[index]))) return null;
    return `${ci}:${+c.seen}:${c.list.join(',')}`;
  }
  if (name === 'safe' || name === 'drop' || name === 'supply') {
    if (!p.loot[index]) return null;
    if (name === 'drop' && s.crates.length >= MAX_CRATES && !s.crates[BW.near(s, p)]?.seen) return null;
    return `${p.safe || ''}:${p.loot.join(',')}`;
  }
  return '';
}

// Send presentation state, never the map, navigation graph, RNG, save, or code.
const botFields = ['x', 'z', 'hp', 'yaw', 'mode', 'walk', 'flash', 'dead'];
const playerFields = [
  'gear', 'x', 'z', 'yaw', 'pitch', 'hp', 'armor', 'h', 'st', 'rounds', 'reserve',
  'loot', 'safe', 'bleed', 'limp', 'cd', 'step', 'work', 'wait', 'span', 'exit',
  'state', 'kills', 'aim', 'walk', 'sprint', 'notice', 'note', 'hit', 'hurt',
  'recoil', 'search', 'bearing', 'exhausted', 'exitZone'
];
function pick(data, fields) {
  const out = {};
  for (const key of fields) if (data[key] !== undefined) out[key] = data[key];
  return out;
}
const position = a => record(a) && num(a.x, -46, 46) && num(a.z, -51, 51);
function validPlayer(p, prev, count) {
  if (!position(p) || !gearOK(p.gear) || !items(p.loot, 128) || !(p.safe === null || (item(p.safe) && BW.items[p.safe][2] <= 1))) return false;
  if (p.gear.filter(k => k !== 'kit').join() !== prev.gear.filter(k => k !== 'kit').join()) return false;
  if (BW.mass(p.loot) + (p.safe ? BW.mass([p.safe]) : 0) > prev.max + 1e-6) return false;
  return ['live','out','dead','time','quit'].includes(p.state) && (live(prev) || prev.state === p.state) &&
    num(p.yaw, -1e6, 1e6) && num(p.pitch, -1.38, 1.38) && num(p.hp, -200, 100) &&
    num(p.armor, 0, 85) && num(p.h, 1, 1.6) && num(p.st, 0, 100) && int(p.kills, 0, count) &&
    int(p.rounds, 0, prev.gun.cap) && int(p.reserve, 0, 12000) && int(p.bleed, 0, 1) && int(p.limp, 0, 1) &&
    ['','搜索','换弹','包扎'].includes(p.work) && num(p.wait, 0, 5) && num(p.span, 0, 5) && num(p.exit, 0, 6) &&
    bool(p.aim) && bool(p.walk) && bool(p.sprint) && num(p.recoil, 0, 1) &&
    ['cd','step','note','hit','hurt'].every(k => num(p[k], -400, 5)) &&
    typeof p.notice === 'string' && p.notice.length <= 100 && !/[<>&]/.test(p.notice) &&
    (p.exitZone === undefined || int(p.exitZone, 0, 1)) &&
    (p.search === undefined || int(p.search, 0, MAX_CRATES - 1)) &&
    (p.bearing === undefined || num(p.bearing, -Math.PI, Math.PI)) && (p.exhausted === undefined || bool(p.exhausted));
}
function validBot(a) {
  return position(a) && num(a.hp, -300, 200) && num(a.yaw, -10, 10) &&
    ['巡逻','搜查','交火','倒地'].includes(a.mode) && bool(a.walk) && num(a.flash, 0, 1) &&
    (a.dead === undefined || num(a.dead, 0, 361));
}
const validCrate = c => position(c) && bool(c.seen) && items(c.list, 128) &&
  (c.vault === undefined || bool(c.vault)) && (c.body === undefined || bool(c.body));
const noises = ['lock','loot','alarm','search','magout','wrap','dry','unlock','magin','heal','radio','ping'];
const eventFields = ['type','x','z','who','surface','quiet','x2','z2','h','h2','hit','sil','gun','part'];
function validEvent(e) {
  if (!position(e)) return false;
  if (noises.includes(e.type)) return true;
  if (e.type === 'foot' || e.type === 'step') return ['wet','sand','snow','steel'].includes(e.surface) &&
    (e.type === 'foot' || (int(e.who, 0, 1) && bool(e.quiet)));
  if (!int(e.who, 0, 1)) return false;
  if (['win','death','kill'].includes(e.type)) return true;
  if (!num(e.x2, -160, 160) || !num(e.z2, -160, 160) || !num(e.h, 0, 2) || !num(e.h2, -600, 600)) return false;
  if (e.type === 'enemy') return bool(e.hit);
  return e.type === 'fire' && int(e.gun, 0, BW.weapons.length - 1) && bool(e.sil) && ['', 'head','body','legs'].includes(e.part);
}
function validFrame(m, r) {
  const s = r.s;
  return int(m.ack, r.ack, r.sent) && num(m.time, s.t, 361) && num(m.left, -1, s.left) &&
    Array.isArray(m.players) && m.players.length === 2 && m.players.every((p, i) => validPlayer(p, s.players[i], r.botCount)) &&
    Array.isArray(m.bots) && m.bots.length <= s.bots.length && m.bots.every(validBot) &&
    Array.isArray(m.crates) && m.crates.length <= MAX_CRATES && m.crates.every(validCrate) &&
    Array.isArray(m.events) && m.events.length <= 256 && m.events.every(validEvent);
}

const now = () => Date.now();
const busy = c => c?.bufferSize > 0 || c?.dataChannel?.bufferedAmount > 65536;
const validCode = v => typeof v === 'string' && /^[A-HJ-NP-Z2-9]{6}$/.test(v);
const validInput = k => record(k) && num(k.yaw, -1e6, 1e6) && num(k.pitch, -1.38, 1.38) &&
  num(k.x, -1, 1) && num(k.z, -1, 1) && keys.every(key => bool(k[key]));

// Each room owns its callbacks. A delayed close/error from an old room must not
// affect a new one, even when the UI reuses the same Squad instance.
class Squad {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.room = null;
  }
  host() { return this._open(true, token(6)); }
  join(code) { return this._open(false, typeof code === 'string' ? code.trim().toUpperCase() : ''); }
  _status(r, phase, text) {
    if (this.room === r) this.cb.status?.(phase, text, r.code);
  }
  _open(host, code) {
    this.close();
    if (!validCode(code) || typeof globalThis.Peer !== 'function') {
      this.cb.status?.('error', validCode(code) ? '联机组件不可用，请使用单人模式' : '请输入 6 位房间码（不含 I、O、0、1）', '');
      return false;
    }
    const r = this.room = {host, code, id: host ? 0 : 1, last: now(), connected: false, opened: false};
    this._status(r, 'connecting', host ? '正在创建房间…' : '正在加入房间…');
    if (this.room !== r) return false;
    try {
      // This bundled Peer uses the public PeerServer by default. No peer or
      // timer is created until the user explicitly hosts or joins.
      const peer = r.peer = new globalThis.Peer(host ? PREFIX + code : undefined, {secure: true, debug: 0});
      const active = () => this.room === r && r.peer === peer;
      peer.on('error', e => {
        if (!active()) return;
        if (r.connected && r.conn?.open && ['network','server-error','socket-error','socket-closed','disconnected','peer-unavailable'].includes(e?.type)) return;
        const reason = e?.type === 'unavailable-id' ? '房间码被占用，请重新建房' :
          e?.type === 'peer-unavailable' ? '未找到房间，请核对房间码' : '联机失败，请检查网络后重试';
        this._lost(r, reason);
      });
      peer.on('close', () => { if (active()) this._lost(r, '联机服务已关闭'); });
      peer.on('disconnected', () => {
        if (active() && !r.conn?.open) this._lost(r, '信令服务已断开');
      });
      peer.on('connection', c => {
        if (!active() || !host || r.conn || r.s || (c.serialization && c.serialization !== 'raw')) {
          c.close();
          return;
        }
        this._bind(r, c);
      });
      peer.on('open', () => {
        if (!active() || r.opened) return;
        r.opened = true;
        if (host) this._status(r, 'hosting', '等待队友加入');
        else {
          try {
            const c = peer.connect(PREFIX + code, {reliable: true, serialization: 'raw'});
            if (c && active()) this._bind(r, c);
            else if (active()) this._lost(r, '无法连接房主');
          } catch { this._lost(r, '无法加入房间'); }
        }
      });
      r.timer = setInterval(() => {
        if (!active() || (host && r.opened && !r.conn)) return;
        if (now() - r.last > TIMEOUT) this._lost(r, '队友连接超时');
        else if (r.connected && !busy(r.conn)) this._send(r, {kind: 'ping'});
      }, 2000);
      r.timer.unref?.();
      return true;
    } catch {
      this._lost(r, '无法启动联机，请检查浏览器或网络');
      return false;
    }
  }
  _bind(r, c) {
    r.conn = c;
    r.last = now();
    const active = () => (this.room === r || r.draining) && r.conn === c;
    const opened = () => {
      if (!active() || r.channelOpen) return;
      r.channelOpen = true;
      if (!r.host) this._send(r, {kind: 'hello', version: 1});
    };
    c.on('open', opened);
    c.on('data', data => { if (active()) this._receive(r, data); });
    c.on('close', () => { if (active()) this._lost(r, '队友已离线'); });
    c.on('error', () => { if (active()) this._lost(r, '小队连接中断'); });
    if (c.open) opened();
  }
  _send(r, message) {
    if (this.room !== r || !r.conn?.open) return false;
    try {
      const data = JSON.stringify(message);
      if (data.length > MAX_FRAME) throw new RangeError();
      r.conn.send(data);
      return true;
    } catch {
      this._lost(r, '联机数据发送失败');
      return false;
    }
  }
  _receive(r, data) {
    // The raw, ordered channel carries JSON strings only. Reject before parsing.
    if (typeof data !== 'string' || data.length > (r.host ? 2048 : MAX_FRAME)) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!record(m)) return;
    if (!r.connected) {
      if (m.kind !== (r.host ? 'hello' : 'welcome') || m.version !== 1) return;
      r.connected = true;
      r.last = now();
      if (r.host && !this._send(r, {kind: 'welcome', version: 1})) return;
      this._status(r, 'connected', r.host ? '队友已加入，等待准备' : '已加入房间，请准备');
      return;
    }
    if (m.kind === 'ping') { r.last = now(); return; }
    if (!r.s) {
      if (r.host && m.kind === 'ready' && !r.gear && gearOK(m.gear)) {
        r.gear = m.gear;
        r.last = now();
        this._status(r, 'ready', '队友已准备，可以出击');
      } else if (!r.host && r.gear && m.kind === 'start' && mapId(m.map) && bool(m.hard) &&
          seeded(m.seed) && gearOK(m.gear) && typeof m.ko === 'string' && /^[A-HJ-NP-Z2-9]{16}$/.test(m.ko)) {
        this._start(r, m, [m.gear, r.gear]);
      }
      return;
    }
    // ko scopes commands to this deployment; q is monotonic across inputs and actions.
    if (m.ko !== r.ko) return;
    if (r.host && m.kind === 'settled' && r.finalQ && m.q === r.finalQ) {
      r.finalAck = true;
      if (r.draining) this._dispose(r);
      return;
    }
    if (r.draining) return;
    if (r.host) this._command(r, m);
    else if (m.kind === 'frame' && int(m.q, r.received + 1, Number.MAX_SAFE_INTEGER) && validFrame(m, r)) {
      this._frame(r, m);
    }
  }
  ready(gear) {
    const r = this.room;
    if (!r?.connected || r.host || r.gear || r.s) return false;
    if (!gearOK(gear)) { this._status(r, 'error', '配装无效，请重新配装'); return false; }
    r.gear = gear.slice();
    if (!this._send(r, {kind: 'ready', gear: r.gear})) return false;
    if (!r.s) this._status(r, 'ready', '已准备，等待房主出击');
    return true;
  }
  launch(map, hard, gear) {
    const r = this.room;
    if (!r?.host || !r.connected || !r.gear || r.s) return false;
    if (!mapId(map) || !bool(hard) || !gearOK(gear)) {
      this._status(r, 'error', '请检查地图、难度和配装');
      return false;
    }
    const m = {kind: 'start', map, hard, gear: gear.slice(), seed: random(), ko: token(16)};
    return this._start(r, m, [m.gear, r.gear]);
  }
  _start(r, m, gears) {
    let s;
    try { s = BW.start(m.map, gears, m.seed, m.hard); }
    catch { this._lost(r, '无法创建战局'); return false; }
    Object.assign(r, {s, ko: m.ko, last: now(), botCount: s.bots.length, sent: 0, received: 0,
      ack: 0, steps: 0, inputs: [{}, {}], idle: [0, 0], events: [], dirty: true,
      views: [], look: {yaw: 0, pitch: 0}, lastInput: {yaw: 0, pitch: 0}});
    if (r.host && !this._send(r, m)) return false;
    this.cb.start?.(s, r.id);
    return true;
  }
  input(value) {
    const r = this.room;
    if (!r?.s || !record(value)) return false;
    const p = r.s.players[r.id];
    if (!live(p)) return false;
    const k = {yaw: value.yaw ?? p.yaw, pitch: value.pitch ?? p.pitch, x: value.x ?? 0, z: value.z ?? 0};
    for (const key of keys) k[key] = value[key] ?? false;
    if (!validInput(k)) return false;
    // UI look() writes to the local player directly. Repeating an unchanged
    // sample must not undo a kick from BW.tick or a just-arrived snapshot.
    for (const key of ['yaw', 'pitch']) {
      if (k[key] !== r.lastInput[key]) p[key] = k[key];
      r.lastInput[key] = k[key];
    }
    if (r.host) {
      r.inputs[0] = k;
      r.idle[0] = 0;
      return true;
    }
    if (!r.connected || busy(r.conn) || r.views.length >= 240) return false;
    // Send only player-driven rotation, never a stale absolute aim. Re-apply
    // the unacknowledged deltas on top of authoritative server recoil.
    const dy = BW.wrap(p.yaw - r.look.yaw), dp = p.pitch - r.look.pitch;
    const q = ++r.sent;
    r.look = {yaw: p.yaw, pitch: p.pitch};
    r.views.push({q, dy, dp});
    return this._send(r, {kind: 'input', ko: r.ko, q, dy, dp, x: k.x, z: k.z,
      run: k.run, crouch: k.crouch, aim: k.aim, fire: k.fire});
  }
  action(name, index = 0) {
    const r = this.room;
    if (!r?.s) return false;
    const p = r.s.players[r.id], at = selection(r.s, p, name, index);
    if (at === null) return false;
    if (r.host) return this._act(r, p, name, index);
    return this._send(r, {kind: 'action', ko: r.ko, q: ++r.sent, name, index, at});
  }
  _command(r, m) {
    const p = r.s.players[1];
    if (!live(p) || m.q !== r.received + 1) return;
    if (m.kind === 'input') {
      if (!num(m.dy, -Math.PI, Math.PI) || !num(m.dp, -2.76, 2.76) ||
          !num(m.x, -1, 1) || !num(m.z, -1, 1) || !keys.every(key => bool(m[key]))) return;
      p.yaw = BW.wrap(p.yaw + m.dy);
      p.pitch = BW.clamp(p.pitch + m.dp, -1.38, 1.38);
      r.inputs[1] = pick(m, ['x','z', ...keys]);
      // Multiple guest samples can arrive between two host steps.
      r.tap = r.tap || m.fire;
      r.idle[1] = 0;
    } else if (m.kind === 'action') {
      if (!actions.includes(m.name) || !int(m.index, 0, 127) || typeof m.at !== 'string') return;
      const at = selection(r.s, p, m.name, m.index);
      // Consume a well-formed but outdated selection, not a malformed packet.
      r.received = m.q;
      if (at === null || at !== m.at) { r.dirty = true; return; }
      this._act(r, p, m.name, m.index);
    } else return;
    r.last = now();
    r.received = m.q;
  }
  _act(r, p, name, index) {
    if (name === 'quit') BW.finish(r.s, p, 'dead');
    else BW.action(r.s, p, name, index);
    r.dirty = true;
    if (name === 'quit') this._publish(r, true);
    return true;
  }
  tick(dt = STEP) {
    const r = this.room;
    if (!r?.host || !r.s || !num(dt, 0, .1) || !dt) return;
    const s = r.s, before = s.players.filter(live).length;
    if (!before) return;
    for (const i of [0, 1]) {
      r.idle[i] += dt;
      if (r.idle[i] > .3 || !live(s.players[i])) r.inputs[i] = {};
    }
    const guest = r.tap ? {...r.inputs[1], fire: true} : r.inputs[1];
    r.tap = false;
    BW.tick(s, [r.inputs[0], guest], dt);
    r.steps++;
    this._publish(r, s.players.filter(live).length !== before);
  }
  _publish(r, terminal) {
    const s = r.s;
    if (r.connected) {
      // Copy BEFORE the host frame handler drains the shared event queue.
      for (const e of s.events) r.events.push(pick(e, eventFields));
      if (r.events.length > 256) r.events.splice(0, r.events.length - 256);
      if (terminal || ((r.dirty || r.steps % 3 === 0) && !busy(r.conn))) {
        const frame = {kind: 'frame', ko: r.ko, q: ++r.sent, ack: r.received,
          time: s.t, left: s.left, players: s.players.map(p => pick(p, playerFields)),
          bots: s.bots.map(a => pick(a, botFields)), crates: s.crates.map(c => pick(c, ['x','z','seen','list','vault','body'])),
          events: r.events};
        r.events = [];
        r.dirty = false;
        if (!live(s.players[1]) && !r.finalQ) r.finalQ = frame.q;
        this._send(r, frame);
      }
    }
    if (this.room === r) this.cb.frame?.(s);
  }
  _frame(r, m) {
    const s = r.s, p = s.players[1], wasLive = live(p);
    // Preserve mouse movement since the last input(), even if a packet arrives
    // between the DOM pointer event and the next simulation step.
    const dy = BW.wrap(p.yaw - r.look.yaw), dp = p.pitch - r.look.pitch;
    r.last = now();
    r.received = m.q;
    r.ack = m.ack;
    s.t = m.time;
    s.left = m.left;
    m.players.forEach((v, i) => {
      if (live(s.players[i])) Object.assign(s.players[i], pick(v, playerFields));
    });
    s.bots.length = m.bots.length;
    m.bots.forEach((a, i) => Object.assign(s.bots[i], pick(a, botFields)));
    s.crates = m.crates.map(c => pick(c, ['x','z','seen','list','vault','body']));
    r.views = r.views.filter(v => v.q > m.ack);
    if (live(p)) {
      for (const v of r.views) {
        p.yaw = BW.wrap(p.yaw + v.dy);
        p.pitch = BW.clamp(p.pitch + v.dp, -1.38, 1.38);
      }
      r.look = {yaw: p.yaw, pitch: p.pitch};
      p.yaw = BW.wrap(p.yaw + dy);
      p.pitch = BW.clamp(p.pitch + dp, -1.38, 1.38);
    }
    s.events.push(...m.events.map(e => pick(e, eventFields)));
    if (wasLive && !live(p)) this._send(r, {kind: 'settled', ko: r.ko, q: m.q});
    this.cb.frame?.(s);
  }
  _dispose(r) {
    r.draining = false;
    clearTimeout(r.drainTimer);
    clearInterval(r.timer);
    const {conn, peer} = r;
    r.conn = r.peer = null;
    r.connected = false;
    try { conn?.close(); } catch {}
    try { peer?.destroy(); } catch {}
  }
  _lost(r, reason) {
    if (r.draining) return this._dispose(r);
    if (this.room !== r || r.offline) return;
    r.offline = true;
    this._dispose(r);
    if (!r.s) {
      this.room = null;
      this.cb.status?.('error', reason, r.code);
      return;
    }
    if (r.host) {
      // The UI's lost() aborts the local raid. The host still has a valid
      // simulation, so retire only the remote player and keep playing locally.
      const [me, guest] = r.s.players;
      if (live(guest)) {
        BW.finish(r.s, guest, 'dead');
        if (live(me)) { me.notice = reason; me.note = 3; }
        this.cb.frame?.(r.s);
      }
      return;
    }
    this.room = null;
    if (live(r.s.players[1])) this.cb.lost?.(reason);
  }
  close() {
    const r = this.room;
    if (!r) return;
    this.room = null;
    // A host returning to camp can close the room inside the final frame().
    // Detach the UI immediately but let the guest acknowledge its result first.
    if (r.host && r.finalQ && !r.finalAck && r.conn?.open) {
      clearInterval(r.timer);
      r.draining = true;
      r.drainTimer = setTimeout(() => this._dispose(r), 3000);
      r.drainTimer.unref?.();
      return;
    }
    this._dispose(r);
  }
}
globalThis.Squad = Squad;
})();
