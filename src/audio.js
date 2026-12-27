/**
 * 全部声音都用 WebAudio 现场合成，没有音频文件。
 * 每个声音由「瞬态 + 主体 + 尾音」几层叠出来，再过一点房间混响。
 */

const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export function createAudio(isOn) {
  let ctx = null;
  let master = null;
  let room = null;
  let noise = null;
  let rumble = null;

  function ready() {
    if (!isOn()) return false;
    try {
      if (!ctx) build();
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  function build() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    ctx = new Ctx();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(limiter);

    const seconds = 1.1;
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch += 1) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3.2;
    }
    const verb = ctx.createConvolver();
    verb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    room = ctx.createGain();
    room.connect(verb);
    verb.connect(wet);
    wet.connect(master);

    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const raw = noise.getChannelData(0);
    for (let i = 0; i < raw.length; i += 1) raw[i] = Math.random() * 2 - 1;
  }

  function out(gainNode, send) {
    gainNode.connect(master);
    if (send > 0) {
      const s = ctx.createGain();
      s.gain.value = send;
      gainNode.connect(s);
      s.connect(room);
    }
  }

  function tone({ freq, to = freq, at = 0, dur = 0.2, gain = 0.1, type = "sine", attack = 0.003, send = 0.25 }) {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    out(g, send);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function hiss({ at = 0, dur = 0.05, gain = 0.1, freq = 2400, to = freq, q = 1, type = "bandpass", attack = 0.001, send = 0.15 }) {
    const t = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    src.buffer = noise;
    src.loop = true;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t);
    if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    out(g, send);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.03);
  }

  const guard = (fn) => (...args) => {
    if (ready()) fn(...args);
  };

  const sfx = {
    /** 石子落在天鹅绒包木上：先脆后沉。 */
    place: guard((hers) => {
      const f = hers ? 196 : 262;
      hiss({ dur: 0.022, gain: 0.22, freq: 3600, q: 0.8 });
      tone({ freq: f * 4.1, to: f * 3.7, dur: 0.07, gain: 0.07 });
      tone({ freq: f, to: f * 0.72, dur: 0.17, gain: 0.26, send: 0.35 });
    }),
    /** 连翻：每翻一颗往上走一级，翻得越多越爽（或越疼）。 */
    flips: guard((count, hers) => {
      const root = hers ? 294 : 392;
      const steps = Math.min(count, 10);
      for (let i = 0; i < steps; i += 1) {
        const f = root * 2 ** (PENTA[i] / 12);
        const at = 0.1 + i * 0.062;
        hiss({ at, dur: 0.014, gain: 0.07, freq: 4200, send: 0.05 });
        tone({ at, freq: f, dur: 0.16, gain: 0.075, type: "triangle" });
        tone({ at, freq: f * 2.76, dur: 0.05, gain: 0.02 });
      }
    }),
    /** 绛印暗涌：她动手脚的那一下。 */
    stamp: guard(() => {
      tone({ freq: 74, to: 52, dur: 0.75, gain: 0.3, attack: 0.09 });
      tone({ freq: 311, to: 293, dur: 0.7, gain: 0.045, attack: 0.16, type: "triangle", send: 0.7 });
      tone({ freq: 329, to: 309, dur: 0.7, gain: 0.04, attack: 0.16, type: "triangle", send: 0.7 });
      hiss({ dur: 0.55, gain: 0.05, freq: 380, to: 1500, q: 3, attack: 0.3, send: 0.6 });
    }),
    /** 抓包：一声响指。 */
    snap: guard(() => {
      hiss({ dur: 0.012, gain: 0.35, freq: 2100, q: 0.7, send: 0.5 });
      hiss({ at: 0.018, dur: 0.05, gain: 0.55, freq: 1700, q: 2.4, send: 0.8 });
      tone({ at: 0.018, freq: 1480, to: 900, dur: 0.05, gain: 0.12, send: 0.6 });
      tone({ at: 0.12, freq: 784, dur: 0.5, gain: 0.06, send: 0.7 });
      tone({ at: 0.18, freq: 1175, dur: 0.6, gain: 0.05, send: 0.7 });
    }),
    miss: guard(() => {
      tone({ freq: 233, to: 175, dur: 0.24, gain: 0.12, type: "triangle" });
      tone({ at: 0.13, freq: 185, to: 123, dur: 0.36, gain: 0.13, type: "triangle", send: 0.5 });
    }),
    /** 入账：抽屉弹开 + 两声金属铃，金额越大尾巴越长。 */
    cash: guard((amount = 500) => {
      const extra = Math.min(4, Math.floor(amount / 1500));
      hiss({ dur: 0.03, gain: 0.2, freq: 1300, q: 1.2 });
      hiss({ at: 0.05, dur: 0.02, gain: 0.14, freq: 5200, q: 1 });
      const bell = (at, f, g) => {
        [1, 2.01, 2.98, 4.17].forEach((m, i) =>
          tone({ at, freq: f * m, dur: 0.75 / (1 + i * 0.7), gain: g / (1 + i * 1.3), attack: 0.002, send: 0.6 }),
        );
      };
      bell(0.07, 1568, 0.1);
      bell(0.15, 2093, 0.11);
      for (let i = 0; i < extra; i += 1) bell(0.26 + i * 0.07, 2093 * 2 ** (PENTA[i + 1] / 12), 0.055);
    }),
    /** 连打：progress 0→1，鼓点越来越高、越来越紧。 */
    drum: guard((progress) => {
      const f = 88 + progress * 110;
      tone({ freq: f * 1.9, to: f, dur: 0.11, gain: 0.34, send: 0.1 });
      hiss({ dur: 0.02, gain: 0.1 + progress * 0.12, freq: 1500 + progress * 2200, q: 0.8 });
    }),
    press: guard(() => {
      tone({ freq: 110, to: 82, dur: 1.5, gain: 0.2, attack: 0.35, send: 0.4 });
      tone({ freq: 220, to: 207, dur: 1.4, gain: 0.06, attack: 0.4, type: "triangle", send: 0.8 });
      for (let i = 0; i < 4; i += 1) {
        tone({ at: 0.5 + i * 0.86, freq: 62, to: 44, dur: 0.16, gain: 0.34, send: 0 });
        tone({ at: 0.72 + i * 0.86, freq: 56, to: 42, dur: 0.14, gain: 0.22, send: 0 });
      }
    }),
    invite: guard(() => {
      [523, 659, 988].forEach((f, i) => tone({ at: i * 0.07, freq: f, dur: 0.5, gain: 0.05, send: 0.7 }));
    }),
    popup: guard(() => {
      tone({ freq: 880, dur: 0.09, gain: 0.07, type: "triangle" });
      tone({ at: 0.1, freq: 1109, dur: 0.16, gain: 0.07, type: "triangle" });
    }),
    curtain: guard(() => {
      hiss({ dur: 0.5, gain: 0.13, freq: 500, to: 2600, q: 0.9, attack: 0.12, send: 0.3 });
    }),
    click: guard(() => {
      hiss({ dur: 0.01, gain: 0.09, freq: 3200 });
      tone({ freq: 640, to: 520, dur: 0.05, gain: 0.05, send: 0.1 });
    }),
    relief: guard(() => {
      hiss({ dur: 0.3, gain: 0.07, freq: 2400, to: 500, q: 0.8, attack: 0.02 });
      tone({ freq: 440, dur: 0.4, gain: 0.05, send: 0.6 });
      tone({ at: 0.08, freq: 660, dur: 0.5, gain: 0.05, send: 0.6 });
    }),
    finale: guard((hostWon) => {
      const chord = hostWon ? [147, 220, 262, 349, 440] : [196, 294, 370, 494, 587];
      chord.forEach((f, i) => tone({ at: i * 0.09, freq: f, dur: 1.9, gain: 0.07, attack: 0.02, type: "triangle", send: 0.8 }));
      for (let i = 0; i < 9; i += 1) hiss({ at: 0.5 + i * 0.075, dur: 0.045, gain: 0.05, freq: 2900, q: 2, send: 0.05 });
    }),
    /** 绯红侵蚀：持续的低频压迫，一直压到玩家按住为止。 */
    crimsonOn: guard((ms) => {
      sfx.crimsonOff();
      const t = ctx.currentTime;
      const end = t + ms / 1000;
      const g = ctx.createGain();
      const f = ctx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.setValueAtTime(110, t);
      f.frequency.exponentialRampToValueAtTime(620, end);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.1, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.24, end);
      const parts = [49, 49.7, 73.6].map((freq) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        osc.frequency.linearRampToValueAtTime(freq * 1.12, end);
        osc.connect(f);
        osc.start(t);
        osc.stop(end + 0.6);
        return osc;
      });
      f.connect(g);
      out(g, 0.3);
      rumble = { g, parts };
    }),
    crimsonOff() {
      if (!rumble || !ctx) return;
      const { g, parts } = rumble;
      rumble = null;
      const t = ctx.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setTargetAtTime(0.0001, t, 0.07);
      for (const osc of parts) {
        try {
          osc.stop(t + 0.5);
        } catch {
          /* 已经停了 */
        }
      }
    },
    /** 静音开关切换后调用：立刻掐掉所有正在响的尾音。 */
    sync() {
      if (!ctx) return;
      if (!isOn()) sfx.crimsonOff();
      master.gain.setTargetAtTime(isOn() ? 0.8 : 0, ctx.currentTime, 0.015);
    },
  };
  return sfx;
}
