// Sound: the files listed in the manifest when there are any, made-up sounds otherwise.
//
// BGM keys: "title", "battle" (or any other name), "boss". With no file of a key, battle
// music is picked from the files that are not title/boss.
// SFX keys, most specific first: "skill_<skill id>" -> "skill_<kind>" -> "skill";
// and "hit", "kill", "hurt", "pickup", "levelup", "boss", "chest", "heal", "win", "lose".

const SYNTH = {
  skill: { type: 'triangle', f: [520, 260], t: 0.12, v: 0.12 },
  skill_slash: { noise: true, f: [3000, 800], t: 0.12, v: 0.2 },
  skill_bolt: { type: 'square', f: [900, 300], t: 0.09, v: 0.06 },
  skill_strike: { noise: true, f: [1800, 200], t: 0.3, v: 0.25 },
  skill_nova: { noise: true, f: [600, 100], t: 0.4, v: 0.25 },
  skill_orbit: { type: 'sine', f: [300, 700], t: 0.25, v: 0.1 },
  skill_field: { noise: true, f: [400, 150], t: 0.35, v: 0.15 },
  skill_aura: { type: 'sine', f: [500, 520], t: 0.08, v: 0.03 },
  hit: { type: 'square', f: [220, 120], t: 0.05, v: 0.04 },
  kill: { type: 'square', f: [330, 80], t: 0.09, v: 0.05 },
  hurt: { type: 'sawtooth', f: [180, 60], t: 0.18, v: 0.15 },
  pickup: { type: 'sine', f: [880, 1320], t: 0.06, v: 0.05 },
  levelup: { type: 'triangle', seq: [523, 659, 784, 1047], t: 0.09, v: 0.15 },
  chest: { type: 'triangle', seq: [784, 988, 1175, 1568], t: 0.1, v: 0.15 },
  heal: { type: 'sine', seq: [660, 880], t: 0.1, v: 0.12 },
  boss: { type: 'sawtooth', seq: [110, 104, 98], t: 0.25, v: 0.15 },
  win: { type: 'triangle', seq: [523, 659, 784, 659, 784, 1047], t: 0.14, v: 0.15 },
  lose: { type: 'triangle', seq: [392, 330, 262, 196], t: 0.22, v: 0.15 },
};

// The game plays the same sound many times a second; a little gap keeps it from roaring.
const MIN_GAP = { hit: 0.12, kill: 0.09, crit: 0.18, pickup: 0.03, skill_aura: 0.5, click: 0,
  // 피격 (타격감 점검 2026-11-28): the hero struck, a companion struck, a fighter struck near the hero in a war
  hurt: 0.3, mate_hurt: 0.4, war_hit: 0.2,
  // 영웅 강타음 (2026-11-28): the hero struck hard — 연's sfx_bat_critical_mon (1 s long), not over itself
  hurt_big: 0.9,
  // The last spells come fast but sound long: let each ring out before it starts again.
  skill_w_sword: 1.6, skill_m_fire3: 1.8, skill_p_wave: 1.4, skill_r_dance: 0.6, skill_r_storm: 0.7,
  skill_r_heaven: 0.9, skill_r_formless: 2.0 };
// Sounds that come many times a second play softer than spells.
const GAIN = { hit: 0.35, pickup: 0.5, click: 0.6, kill: 0.28, crit: 0.45, combo: 0.9, hurt: 0.6, hurt_big: 0.75, mate_hurt: 0.3, war_hit: 0.2 };

// Decoded sound kept at most (mono float samples: about 80 seconds at 48 kHz).
const SFX_BUDGET = 16e6;

// 효과음 겹침 (사용자 2026-11-28: 특정 기술 소리에 다른 소리가 묻혀 같은 패턴이 반복되듯 들림). The fight's sounds as a mix:
// at most VOICES effects at once (a new one past it takes the place of the oldest less important one, or is let go),
// the same clip at most SAME_VOICES times over itself, a spell's sound not again within SKILL_GAP (a long clip: LONG_GAP of
// its own length), each spell's clip brought towards one loudness (LOUD: by its sound's own RMS, NORM_MIN..NORM_MAX),
// a sound heard over and over within REPEAT_WIN seconds a little softer each time (REPEAT_K, down to REPEAT_MIN), and
// the battle sounds a little apart in pitch each time (PITCH) or one of their takes (variants: yeon_sounds.js YEON_VARIANTS).
const VOICES = 10, SAME_VOICES = 2, SKILL_GAP = 0.14, LONG_GAP = 0.4;
const LOUD = 0.12, NORM_MIN = 0.55, NORM_MAX = 1.3;
const REPEAT_WIN = 3, REPEAT_K = 0.1, REPEAT_MIN = 0.6;
const PITCH = 0.045;
// 효과음 검수 (2026-12-18 사용자 "효과음도 엄청 거슬려"): RMS 만 맞추던 것에 셋을 더한다.
// 날카로움: 고음이 센 소리(쇳소리, 지지직)는 같은 RMS 라도 더 크게, 거슬리게 들린다. 소리마다 한 번(디코드 때) 이웃 표본의 차이로 잰
// 날카로움(BRIGHT: 그 세기의 사인파 주파수로 셈, Hz)이 ref 를 넘으면 (ref / 날카로움)^k 만큼 (min 까지) 낮춘다. 연 기술음 320개에서 가운데 1960 Hz,
// 상위 4분의 1이 2940 Hz, 가장 날카로운 것(시즉무성, 폭풍류) 5500~6500 Hz.
// 길이: 쿨이 짧은 기술의 3~5초 꼬리가 다음 시전에 겹쳐 웅웅거렸다. 기술음(필살기 빼고)은 SKILL_LEN 초에서 SKILL_FADE 초 동안 잦아든다.
// 횟수: 같은 기술음은 SAME_WIN.win 초에 SAME_WIN.n 번까지, 기술음 전체는 1초에 SKILL_PER_SEC 번까지 (싸움 첫머리에 열 몇 개가 한꺼번에 터졌다).
const BRIGHT = { ref: 2600, k: 0.8, min: 0.55 };
const SKILL_LEN = 1.6, SKILL_FADE = 0.3;
const SAME_WIN = { n: 3, win: 2.5 }, SKILL_PER_SEC = 6;
// How much a sound matters when the voices run out: the 필살기, a boss and the rewards over the spells, the spells
// over the blows that come many times a second.
function prioOf(key, kind) {
  if (kind === 'ult' || /^(ext_|boss|levelup|promote|chest|win|lose|revive|enter|quest|combo|click|blast|rez|shatter|skillup)/.test(key)) return 3;
  if (key.startsWith('skill_') || key === 'hurt' || key === 'hurt_big') return 2; // (the hero's own blow taken: over the crowd's hits)
  return 1;
}
const VARIED = /^(skill_|hit$|crit$|swing$|hurt$|hurt_big$|mate_hurt$|war_hit$)/; // (not the kill sound: its pitch climbs with the streak)

// 연타 타격음 (사용자 2026-11-30: "타격수에 비해서 타격음은 단일 한번만 나는거 같다", 격투가): the hero's own blows, each its
// own short tick (blow), not the shared 'hit' key (MIN_GAP.hit 0.12 s and a 1.09 s clip held two slots: one or two sounds a cast).
// 박자 맞춤 (사용자 2026-12-05: "연타 스킬 타격음이 끊김 있어서 실제 타격수와 안 맞음", 도깨비 9차 "기본 공격 타격음과 같음"):
// one tick a damage beat, at the moment the beat lands. A beat is what one source (a skill's id) strikes at one moment of the
// game (`beat`: the moment its blow was due, game.js G.beatAt — two beats run in one late frame stay two): a crowd struck on one
// beat is one tick (a little apart in pitch and loudness each beat), blows of one source within `merge` s of game time are one
// beat (three arrows landing in three frames in a row). Before, a crowd's second blow took a second tick `gap` later, which put
// every later beat of the chain late until they were let go (late), and a killing blow had none: the gaps.
// Each tick `len` s of its clip from the onset (fade `fade`), the clip one of the skill's own short hit sounds in turn
// (game.js tickSet: yeon_sounds.js YEON_TICKS, not the plain blow's sfx_bat_hit_normal), brought to one loudness by the tick's
// own RMS (`ref`, within `normMin`..`normMax`). Ticks of one source at least `gap` s apart and of all `all` s apart; one put off
// past `late` s is let go (dense chains stay dense, a slow frame does not pile them up); at most `voices` ticks sound at once
// and `same` of one clip (the oldest gives way to the newest, so the sound stays on the blow); climbing a little in pitch
// along a chain (`climb` a beat up to `climbMax`, a chain: beats `chain` s apart).
const BLOW = { gap: 0.035, all: 0.025, merge: 0.03, late: 0.06, voices: 5, same: 3, len: 0.2, fade: 0.04, pitch: 0.05, vol: 0.12,
  climb: 0.01, climbMax: 0.06, chain: 0.3, gain: 0.42, ref: 0.3, normMin: 0.7, normMax: 1.5 };
// 같은 소리 겹침 (2026-12-19 사용자 "명부귀혼 천혼대영살 영혼공명 이런 데서 공통으로 쓰는 효과음이 귀가 매우 거슬려"): 위 한도는 기술(출처)마다라,
// 여러 기술이 한 소리를 나눠 쓰면 그 소리 하나가 1초에 서른 번 넘게 울렸다(차사 넋 기술 여덟이 SFX_Reaper_Redemption_Hit 하나). 다른 게임들처럼
// 소리 파일 기준으로도 막는다: 같은 파일은 CLIP.gap 초 안에 다시 시작하지 않고(그 박자는 세트의 다른 소리로, 다 막히면 거른다), 1초에 CLIP.perSec
// 번까지, 1초 안에 거듭 들릴수록 한 번에 CLIP.k 씩 (CLIP.min 까지) 작게. 기술음·일반음(play)은 같은 파일이 FILE_GAP 초 안에 겹쳐 시작하지 않는다
// (이름이 다른 두 기술이 한 파일을 같은 순간에 울려 두 배로 커지던 것).
const CLIP = { gap: 0.05, perSec: 16, k: 0.03, min: 0.55 };
const FILE_GAP = 0.07;

export class Audio {
  constructor(manifest) {
    this.files = manifest.sfx || {};
    this.bgmList = manifest.bgm || [];
    this.buffers = {}; // file key -> { buf, used, bytes }
    this.pending = {};
    this.bytes = 0;
    this.clock = 0;
    this.last = {};
    this.sfxOn = true;
    this.bgmOn = true;
    this.sfxVolume = 0.6;
    this.bgmVolume = 0.5;
    this.ctx = null;
    this.music = null;
    this.musicKey = null;
    // Which numbered sound (e.g. "092" for 092.wav) plays for a game event; set by the game.
    this.map = {};
    // Several takes of one sound (file key -> the takes' keys): one picked each time (set by the game).
    this.variants = {};
    // 기술음마다의 크기와 길이 (key -> 몫, 초; 설정은 게임이: yeon_sounds.js YEON_MIX): 쿨이 짧아 자주 나는 기술은 작고 짧게.
    this.keyGain = {};
    this.keyLen = {};
    this.voices = []; // { end, key, prio, src, g }
    this.recent = {}; // key -> times it was heard lately (REPEAT_WIN)
    this.log = null; // test: [t, key, 'play' | 'drop:<why>', gain, rate, voices, asked at] (note)
    this.blows = {}; // source -> { t, n, beat, k } (연타 타격음: its last tick, the beats of its chain, its last beat, its next take)
    this.blowAt = -1; // (the last tick of any source)
  }

  /** The numbered sounds in the build (the game's own files are numbered), for the sound picker. */
  bank() {
    return Object.keys(this.files).filter(k => /^\d+$/.test(k)).sort((a, b) => a - b);
  }

  /** Whether the build carries a sound by this name (numbered or 연's own named clips). */
  has(name) {
    return Object.prototype.hasOwnProperty.call(this.files, name);
  }

  /** Plays one numbered sound now, for trying a choice out. */
  preview(n) {
    this.unlock();
    const [num, r] = String(n).split('@');
    const b = this.buffer(num);
    if (b) this.start(b, 1, +r || 1);
    else this.want(num, x => this.start(x, 1, +r || 1), 2);
  }

  // The sounds are decoded as they are first played, and the least lately played let go past a
  // budget: all 844 decoded at the first tap were some 25 minutes of sound, 300 MB of samples on
  // a phone (its renderer killed for memory with the pictures on top). A sound's first play comes
  // as soon as it is decoded (a moment later; dropped if that took too long to still belong to
  // the blow), every later one at once.
  /** A decoded sound by its file key, or null (not decoded yet). */
  buffer(key) {
    const e = key && this.buffers[key];
    if (!e) return null;
    e.used = ++this.clock;
    return e.buf;
  }

  /** Decodes a sound; `then(buffer)` if it is in within `late` seconds. */
  want(key, then, late = 0.25) {
    if (!this.ctx || !key || !this.has(key) || this.buffers[key]) return;
    const t0 = this.ctx.currentTime;
    let p = this.pending[key];
    if (!p) {
      p = this.pending[key] = fetch('assets/' + this.files[key]).then(r => r.arrayBuffer()).then(d => this.ctx.decodeAudioData(d)).then(buf => {
        const on = onsetOf(buf);
        this.buffers[key] = { buf, used: ++this.clock, bytes: buf.length * buf.numberOfChannels * 4, rms: rmsOf(buf), on, trms: rmsOf(buf, on, BLOW.len), bk: brightK(buf) };
        this.bytes += this.buffers[key].bytes;
        if (this.bytes > SFX_BUDGET) this.trim();
        return buf;
      }).catch(e => { console.warn('sound', this.files[key], e); return null; }).finally(() => { delete this.pending[key]; });
    }
    if (then) p.then(buf => { if (buf && this.sfxOn && !this.halted && this.ctx.currentTime - t0 <= late) then(buf); });
  }

  /** Past the budget: the least lately played let go, to three quarters of it. */
  trim(k = 0.75) {
    const old = Object.keys(this.buffers).sort((x, y) => this.buffers[x].used - this.buffers[y].used);
    for (const key of old) {
      if (this.bytes <= SFX_BUDGET * k) break;
      this.bytes -= this.buffers[key].bytes;
      delete this.buffers[key];
    }
  }

  start(buffer, gain = 1, rate = 1, key = '', prio = 3, len = 0) {
    const now = this.ctx.currentTime;
    // (the voices still sounding; past VOICES the oldest less important one gives way, else this one is let go)
    this.voices = this.voices.filter(v => v.end > now);
    if (key && this.voices.filter(v => v.key === key).length >= SAME_VOICES) return this.note(key, 'drop:same');
    if (this.voices.length >= VOICES) {
      const out = this.voices.filter(v => v.prio < prio || (v.prio === prio && prio < 3)).sort((a, b) => a.prio - b.prio || a.end - b.end)[0];
      if (!out) return this.note(key, 'drop:full');
      try { out.g.gain.setTargetAtTime(0, now, 0.02); out.src.stop(now + 0.08); } catch (e) { /* gone */ }
      this.voices.splice(this.voices.indexOf(out), 1);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    if (rate !== 1) src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start();
    // (len: a long clip faded out from `len` s — SKILL_LEN)
    let end = now + buffer.duration / rate;
    if (len && end > now + len + SKILL_FADE) {
      g.gain.setValueAtTime(gain, now + len);
      g.gain.linearRampToValueAtTime(0.0001, now + len + SKILL_FADE);
      end = now + len + SKILL_FADE;
      src.stop(end + 0.02);
    }
    this.voices.push({ end, key, prio, src, g });
    this.note(key, 'play', gain, rate);
  }

  note(key, what, gain, rate, at) {
    // ([when it sounds, key, what, gain, rate, voices, when it was asked for: the blow's own moment])
    if (this.log && this.ctx) this.log.push([+(at || this.ctx.currentTime).toFixed(3), key, what, gain && +gain.toFixed(2), rate && +rate.toFixed(3), this.voices.length, +this.ctx.currentTime.toFixed(3)]);
  }

  /** 연타 타격음: one of the hero's blows landed. src: what struck (a skill's id); rate: the class's weight of a blow;
   *  beat: the game's moment the blow was due (one tick a beat); set: the clips its ticks take in turn ('name' or 'name@rate'),
   *  or none for the plain blow's. */
  blow(src = 'hero', rate = 1, beat, set) {
    if (!this.sfxOn || !this.ctx || this.halted) return;
    const now = this.ctx.currentTime, key = 'blow:' + src, b = this.blows[src] || (this.blows[src] = { t: -9, n: 0, beat: -9, k: 0 });
    // (the same beat: a crowd struck at once, or blows of it within `merge` of each other — one tick)
    if (beat !== undefined && Math.abs(beat - b.beat) < BLOW.merge) return;
    if (beat === undefined && now - b.t < BLOW.merge) return;
    // (its turn: not within `gap` of this source's last tick nor `all` of any; put off at most `late`)
    // (set.gap: 몸 둘레를 도는 넋처럼 한 기술이 쉴 새 없이 스치는 것은 그 기술의 틱 사이를 더 띄운다)
    const sg = set && set.gap || BLOW.gap;
    const at = Math.max(now, b.t + sg, this.blowAt + BLOW.all);
    if (at - now > BLOW.late) return this.note(key, at - b.t < sg + BLOW.late ? 'drop:gap' : 'drop:all');
    const takes = this.tickTakes(set);
    if (!takes.length) { if (beat !== undefined) b.beat = beat; this.blowAt = at; b.t = at; return this.synth(SYNTH.hit); }
    // (같은 소리 겹침: 이 차례의 소리가 막 울렸으면 세트의 다음 소리, 다 막혔으면 이 박자는 거른다)
    const ca = this.clipAt || (this.clipAt = {});
    let i = 0, pick, r0, rec;
    for (; i < takes.length; i++) {
      [pick, r0] = takes[(b.k + i) % takes.length];
      rec = (ca[pick] || []).filter(t => at - t < 1);
      if (!rec.length || at - rec[rec.length - 1] >= CLIP.gap) break;
    }
    if (i === takes.length) return this.note(key, 'drop:clip');
    if (rec.length >= CLIP.perSec) return this.note(key, 'drop:clipsec');
    if (beat !== undefined) b.beat = beat;
    b.k += i + 1;
    rec.push(at);
    ca[pick] = rec;
    b.n = at - b.t < BLOW.chain ? b.n + 1 : 0;
    b.t = at;
    this.blowAt = at;
    const rt = r0 * rate * (1 + Math.min(BLOW.climbMax, b.n * BLOW.climb)) * (1 + (Math.random() * 2 - 1) * BLOW.pitch);
    // (set.gain, set.len: 그 기술의 타격음을 작게, 짧게 — 쿨이 짧아 자주 나오는 기술. yeon_sounds.js YEON_TICKS)
    const g0 = BLOW.gain * (set && set.gain || 1) * Math.max(CLIP.min, 1 - CLIP.k * (rec.length - 1)) * (1 + (Math.random() * 2 - 1) * BLOW.vol);
    const len = set && set.len || BLOW.len;
    const go = x => { const e = this.buffers[pick] || {}; this.tick(x, g0 * (e.trms ? Math.max(BLOW.normMin, Math.min(BLOW.normMax, BLOW.ref / e.trms)) : 1), rt, key, e.on || 0, at, pick, len); };
    const x = this.buffer(pick);
    if (x) go(x);
    else this.want(pick, go, 0.08);
  }

  /** A tick set's clips the build carries, as [file key, rate]: the set's own, else the plain blow's sound and its takes. */
  tickTakes(set) {
    const out = [];
    for (const s of set || []) { const [k, r] = String(s).split('@'); if (this.has(k)) out.push([k, +r || 1]); }
    if (out.length) return out;
    const fk = this.fileOf('hit');
    if (!fk) return out;
    const takes = (this.variants[fk] || []).filter(v => this.has(v));
    return (takes.length ? takes : [fk]).map(k => [k, 1]);
  }

  /** Decodes a tick set's clips ahead of its first blow (a first tick is otherwise let go while its clip decodes). */
  wantTicks(set) {
    if (this.ctx) for (const [k] of this.tickTakes(set)) this.want(k);
  }

  /** A blow's tick: `BLOW.len` s of a clip from its onset, faded out; the oldest tick gives way past `BLOW.voices` (or
   *  `BLOW.same` of one clip). */
  tick(buffer, gain, rate, key, on, at, clip, cap = BLOW.len) {
    const now = this.ctx.currentTime;
    at = Math.max(now, at || 0);
    this.voices = this.voices.filter(v => v.end > now);
    const ticks = this.voices.filter(v => v.blow);
    const cut = v => { try { v.g.gain.setTargetAtTime(0, now, 0.01); v.src.stop(now + 0.04); } catch (err) { /* gone */ } this.voices.splice(this.voices.indexOf(v), 1); };
    const same = ticks.filter(v => v.clip === clip);
    if (same.length >= BLOW.same) cut(same.sort((a, b) => a.end - b.end)[0]);
    else if (ticks.length >= BLOW.voices) cut(ticks.sort((a, b) => a.end - b.end)[0]);
    if (this.voices.length >= VOICES) {
      const out = this.voices.filter(v => v.prio < 2 || (v.prio === 2 && v.blow)).sort((a, b) => a.prio - b.prio || a.end - b.end)[0];
      if (!out) return this.note(key, 'drop:full');
      cut(out);
    }
    const len = Math.min(cap, (buffer.duration - on) / rate);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    g.gain.setValueAtTime(gain, at);
    g.gain.setTargetAtTime(0, at + len - BLOW.fade, BLOW.fade / 3);
    src.connect(g).connect(this.master);
    src.start(at, on);
    src.stop(at + len + 0.02);
    this.voices.push({ end: at + len + 0.02, key, prio: 2, src, g, blow: true, clip });
    this.note(key, 'play', gain, rate, at);
  }

  /** Called from the first tap: browsers only let sound start from one. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.sfxVolume;
      this.master.connect(this.ctx.destination);
      // The sounds heard all the time, ready from the first blow; the rest as they are first played.
      for (const k of ['hit', 'kill', 'crit', 'hurt', 'hurt_big', 'pickup', 'click', 'combo', 'levelup', 'enter']) { const f = this.fileOf(k); if (f) for (const v of this.variants[f] || [f]) this.want(v); }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.music && this.bgmOn && this.music.paused && !this.halted) this.music.play().catch(() => {});
  }

  /** The file key a game event plays now (its numbered sound, or its own named clip), or null. */
  fileOf(k, level = 1) {
    let n = this.map[k];
    if (Array.isArray(n)) n = n[Math.min(level, n.length) - 1];
    if (n === '-') return null;
    const num = n ? String(n).split('@')[0] : null;
    return num && this.has(num) ? num : this.has(k) ? k : null;
  }

  /** kind: the skill's kind, for fallbacks; level picks among several sounds (기원 tiers);
   *  rate: played that many times as fast (the kill sound climbing with a streak). */
  play(key, kind, level = 1, rate = 1) {
    if (!this.sfxOn || !this.ctx || this.halted) return;
    const now = this.ctx.currentTime;
    const skill = key.startsWith('skill_');
    // (a spell's clip: not again within SKILL_GAP, nor within LONG_GAP of its own length while it still rings)
    const gap = Math.max(MIN_GAP[key] ?? MIN_GAP[kind] ?? 0.03, skill ? SKILL_GAP : 0, skill && this.lastLen && this.lastLen[key] ? Math.min(1.2, this.lastLen[key] * LONG_GAP) : 0);
    if (now - (this.last[key] || -1) < gap) return this.note(key, 'drop:gap');
    // (횟수: 같은 기술음은 SAME_WIN 안에 n 번까지, 필살기 아닌 기술음 전체는 1초에 SKILL_PER_SEC 번까지)
    if (skill && kind !== 'ult') {
      const same = (this.recent[key] || []).filter(t => now - t < SAME_WIN.win).length;
      if (same >= SAME_WIN.n) return this.note(key, 'drop:win');
      this.skillAt = (this.skillAt || []).filter(t => now - t < 1);
      if (this.skillAt.length >= SKILL_PER_SEC) return this.note(key, 'drop:rate');
      this.skillAt.push(now);
    }
    this.last[key] = now;
    const chain = key.startsWith('skill_') ? [key, 'skill_' + kind, 'skill'] : [key];
    for (const k of chain) {
      let n = this.map[k];
      if (Array.isArray(n)) n = n[Math.min(level, n.length) - 1];
      if (n === '-') return; // chosen: no sound
      // 'NNN@r': the sound at r times its speed (a spell sharing another's sound, pitched apart).
      const [num, r] = n ? String(n).split('@') : [];
      const fk = num && this.has(num) ? num : this.has(k) ? k : null;
      if (fk) {
        // (one of its takes, where it has several; a little apart in pitch each time)
        const takes = (this.variants[fk] || []).filter(v => this.has(v));
        const pick = takes.length ? takes[Math.floor(Math.random() * takes.length)] : fk;
        // (같은 파일이 방금 다른 이름으로 울렸다: 겹쳐 두 배로 커지지 않게)
        const fa = this.fileAt || (this.fileAt = {});
        if (now - (fa[pick] ?? -9) < FILE_GAP) return this.note(pick, 'drop:file');
        fa[pick] = now;
        const rt = (+r || 1) * rate * (VARIED.test(key) ? 1 + (Math.random() * 2 - 1) * PITCH : 1);
        // (heard over and over lately: a little softer each time, so one spell does not drown the rest)
        const rec = (this.recent[key] || []).filter(t => now - t < REPEAT_WIN);
        rec.push(now);
        this.recent[key] = rec;
        const g0 = (GAIN[key] ?? 1) * (this.keyGain[key] ?? 1) * Math.max(REPEAT_MIN, 1 - REPEAT_K * (rec.length - 1)), prio = prioOf(key, kind);
        const cut = this.keyLen[key] || SKILL_LEN;
        const go = x => {
          const e = this.buffers[pick];
          // (each spell's clip towards one loudness: a roaring one softer, a faint one up)
          const norm = skill && e && e.rms ? Math.max(NORM_MIN, Math.min(NORM_MAX, LOUD / e.rms)) * (e.bk || 1) : 1;
          (this.lastLen || (this.lastLen = {}))[key] = Math.min(x.duration, skill && prio < 3 ? cut + SKILL_FADE : 99);
          this.start(x, g0 * norm, rt, pick, prio, skill && prio < 3 && kind !== 'ult' ? cut : 0);
        };
        const b = this.buffer(pick);
        if (b) go(b);
        else this.want(pick, go);
        return;
      }
    }
    // Spells stay silent without their own files: a made-up sound misrepresents them.
    if (key.startsWith('skill_')) return;
    if (SYNTH[key]) this.synth(rate === 1 ? SYNTH[key] : { ...SYNTH[key], f: SYNTH[key].f && SYNTH[key].f.map(f => f * rate) });
  }

  synth(s) {
    const c = this.ctx, t0 = c.currentTime;
    const g = c.createGain();
    g.connect(this.master);
    if (s.seq) {
      s.seq.forEach((f, i) => {
        const o = c.createOscillator(), gg = c.createGain();
        o.type = s.type;
        o.frequency.value = f;
        const a = t0 + i * s.t;
        gg.gain.setValueAtTime(0.0001, a);
        gg.gain.exponentialRampToValueAtTime(s.v, a + 0.01);
        gg.gain.exponentialRampToValueAtTime(0.0001, a + s.t * 1.6);
        o.connect(gg).connect(g);
        o.start(a);
        o.stop(a + s.t * 1.7);
      });
      return;
    }
    let src;
    if (s.noise) {
      const len = Math.ceil(c.sampleRate * s.t);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      src = c.createBufferSource();
      src.buffer = buf;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(s.f[0], t0);
      f.frequency.exponentialRampToValueAtTime(s.f[1], t0 + s.t);
      src.connect(f).connect(g);
    } else {
      src = c.createOscillator();
      src.type = s.type;
      src.frequency.setValueAtTime(s.f[0], t0);
      src.frequency.exponentialRampToValueAtTime(s.f[1], t0 + s.t);
      src.connect(g);
    }
    g.gain.setValueAtTime(s.v, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + s.t);
    src.start(t0);
    src.stop(t0 + s.t + 0.02);
  }

  /** Background music for a moment of the game: "title", "battle" or "boss". */
  bgm(key) {
    const file = this.pickBgm(key);
    if (!file) {
      this.stopBgm();
      return;
    }
    if (this.music && this.musicFile === file) return;
    this.stopBgm();
    this.musicFile = file;
    // In the app the music plays natively (NativeMusic.java), taking no audio focus, so a video
    // watched in picture-in-picture keeps playing beside the game; in a browser, an <audio>.
    this.music = window.BaramMusic ? nativeMusic('assets/' + file, this.bgmVolume) : new window.Audio('assets/' + file);
    this.music.loop = true;
    this.music.volume = this.bgmVolume;
    if (this.bgmOn && !this.halted) this.music.play().catch(() => {});
  }

  pickBgm(key) {
    const chosen = this.map['bgm_' + key];
    if (chosen === '-') return null;
    const pick = chosen && this.bgmList.find(b => b.key === chosen);
    if (pick) return pick.file;
    const named = this.bgmList.find(b => b.key === key);
    if (named) return named.file;
    if (key === 'title') return null;
    const battle = this.bgmList.find(b => b.key === 'battle')
      || this.bgmList.filter(b => b.key !== 'title' && b.key !== 'boss')[0];
    if (key === 'boss' && !battle) return null;
    return battle ? battle.file : null;
  }

  stopBgm() {
    if (this.music) (this.music.stop || this.music.pause).call(this.music);
    this.music = null;
    this.musicFile = null;
  }

  setBgm(on) {
    this.bgmOn = on;
    if (!this.music) return;
    if (on && !this.halted) this.music.play().catch(() => {});
    else this.music.pause();
  }

  setSfx(on) {
    this.sfxOn = on;
  }

  /** Music volume 0..1 (the on/off switch keeps it); applied at once, in the app too. */
  setBgmVolume(v) {
    this.bgmVolume = Math.max(0, Math.min(1, v));
    if (this.music) this.music.volume = this.bgmVolume;
  }

  /** Effects volume 0..1: the master gain every effect goes through. */
  setSfxVolume(v) {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.sfxVolume;
  }

  /** A short sample effect, so the new effects volume can be heard. */
  sample() {
    this.unlock();
    if (!this.sfxOn || !this.ctx) return;
    delete this.last.click;
    this.play('click');
  }

  /** The app went to the background (or came back). */
  halt(on) {
    this.halted = on;
    if (on) {
      if (this.music) this.music.pause();
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    } else {
      if (this.ctx) this.ctx.resume().catch(() => {});
      if (this.music && this.bgmOn) this.music.play().catch(() => {});
    }
  }
}

/** A clip's loudness: the root mean square of its first channel over its loud part (the first two seconds, every 8th sample;
 *  or `len` s from `from`: a tick's). */
function rmsOf(buf, from = 0, len = 2) {
  const d = buf.getChannelData(0), i0 = Math.round(buf.sampleRate * from), n = Math.min(d.length, i0 + Math.round(buf.sampleRate * len));
  let s = 0, c = 0;
  for (let i = i0; i < n; i += 8) { s += d[i] * d[i]; c++; }
  return c ? Math.sqrt(s / c) : 0;
}

/** 날카로움 (BRIGHT): 처음 2초, 8번째 표본마다 이웃 표본의 차이 RMS / 소리 RMS → 같은 세기의 사인파 주파수(Hz), 그 소리에 곱할 몫 (≤ 1). */
function brightK(buf) {
  const d = buf.getChannelData(0), n = Math.min(d.length - 1, Math.round(buf.sampleRate * 2));
  let s = 0, t = 0;
  for (let i = 0; i < n; i += 8) { s += d[i] * d[i]; const q = d[i + 1] - d[i]; t += q * q; }
  if (!(s > 0)) return 1;
  const fe = Math.asin(Math.min(1, Math.sqrt(t / s) / 2)) * buf.sampleRate / Math.PI;
  return fe > BRIGHT.ref ? Math.max(BRIGHT.min, Math.pow(BRIGHT.ref / fe, BRIGHT.k)) : 1;
}

/** Where a clip's sound starts (s): its first sample past a tenth of its loudest (연's hit takes start a little late). */
function onsetOf(buf) {
  const d = buf.getChannelData(0), n = Math.min(d.length, Math.round(buf.sampleRate * 0.3));
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]));
  for (let i = 0; i < n; i++) if (Math.abs(d[i]) >= peak * 0.1) return Math.max(0, i / buf.sampleRate - 0.005);
  return 0;
}

/** The app's native music as the few bits of an <audio> the game uses (play, pause, paused, volume). */
function nativeMusic(path, vol) {
  const N = window.BaramMusic;
  let v = vol;
  return {
    loop: true, paused: true,
    play() { this.paused = false; N.play(path, v); return Promise.resolve(); },
    pause() { this.paused = true; N.pause(); },
    stop() { this.paused = true; N.stop(); },
    get volume() { return v; },
    set volume(x) { v = x; N.setVolume(x); },
  };
}
