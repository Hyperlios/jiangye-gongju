/**
 * 全部声音都用 WebAudio 现场合成，没有音频文件。
 * 每个声音由「瞬态 + 主体 + 尾音」几层叠出来，再过一点房间混响。
 */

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
    /** 硬木上落一颗石子：一声脆，一声闷，没有余韵。 */
    place: guard((hers) => {
      const f = hers ? 150 : 185;
      hiss({ dur: 0.014, gain: 0.34, freq: 3000, q: 0.7, send: 0.05 });
      tone({ freq: f * 5.2, to: f * 4.4, dur: 0.035, gain: 0.1, send: 0 });
      tone({ freq: f, to: f * 0.6, dur: 0.09, gain: 0.32, send: 0.08 });
    }),
    /** 连翻：一串干脆的磕碰，不走音阶。 */
    flips: guard((count, hers) => {
      const steps = Math.min(count, 10);
      for (let i = 0; i < steps; i += 1) {
        const at = 0.09 + i * 0.055;
        hiss({ at, dur: 0.012, gain: 0.17, freq: hers ? 2100 : 2700, q: 1.1, send: 0.03 });
        tone({ at, freq: hers ? 420 : 520, to: hers ? 300 : 380, dur: 0.03, gain: 0.09, send: 0 });
      }
    }),
    /** 绛印暗涌：她动手脚的那一下。 */
    stamp: guard(() => {
      tone({ freq: 74, to: 52, dur: 0.75, gain: 0.3, attack: 0.09 });
      tone({ freq: 311, to: 293, dur: 0.7, gain: 0.045, attack: 0.16, type: "triangle", send: 0.7 });
      tone({ freq: 329, to: 309, dur: 0.7, gain: 0.04, attack: 0.16, type: "triangle", send: 0.7 });
      hiss({ dur: 0.55, gain: 0.05, freq: 380, to: 1500, q: 3, attack: 0.3, send: 0.6 });
    }),
    /** 抓包：一声响指，干净收掉。 */
    snap: guard(() => {
      hiss({ dur: 0.012, gain: 0.35, freq: 2100, q: 0.7, send: 0.2 });
      hiss({ at: 0.018, dur: 0.045, gain: 0.55, freq: 1700, q: 2.4, send: 0.35 });
      tone({ at: 0.018, freq: 1480, to: 900, dur: 0.05, gain: 0.12, send: 0.2 });
    }),
    /** 手机顶上那条动账提醒：叮、咚。 */
    push: guard(() => {
      tone({ freq: 1568, dur: 0.22, gain: 0.09, send: 0.3 });
      tone({ at: 0.13, freq: 1175, dur: 0.4, gain: 0.1, send: 0.4 });
    }),
    miss: guard(() => {
      tone({ freq: 233, to: 175, dur: 0.24, gain: 0.12, type: "triangle" });
      tone({ at: 0.13, freq: 185, to: 123, dur: 0.36, gain: 0.13, type: "triangle", send: 0.5 });
    }),
    /** 划款确认：键程到底的一下，加两声硬的「叮——咚」。 */
    confirm: guard(() => {
      hiss({ dur: 0.012, gain: 0.32, freq: 2400, q: 0.9, send: 0.05 });
      tone({ freq: 170, to: 95, dur: 0.07, gain: 0.3, send: 0 });
      const bell = (at, f, g) => {
        tone({ at, freq: f, dur: 0.34, gain: g, attack: 0.002, send: 0.18 });
        tone({ at, freq: f * 2.76, dur: 0.09, gain: g * 0.35, attack: 0.002, send: 0.1 });
      };
      bell(0.08, 1319, 0.15);
      bell(0.23, 880, 0.17);
    }),
    /** 余额抽血：一路往下掉的低音，金额越大掉得越久。 */
    drain: guard((amount = 28) => {
      const dur = Math.min(1.5, 0.55 + amount / 300);
      tone({ at: 0.34, freq: 196, to: 41, dur, gain: 0.3, attack: 0.03, send: 0.1 });
      tone({ at: 0.34, freq: 98, to: 36, dur: dur + 0.1, gain: 0.16, type: "triangle", attack: 0.05, send: 0.1 });
      const ticks = Math.min(12, 4 + Math.floor(amount / 20));
      for (let i = 0; i < ticks; i += 1) {
        hiss({ at: 0.36 + (i / ticks) * dur * 0.8, dur: 0.008, gain: 0.08, freq: 1800 - i * 90, q: 2, send: 0 });
      }
    }),
    /** 突脸：低频撞上来，压一层碎声，半秒内收干净。 */
    slam: guard((heavy) => {
      tone({ freq: heavy ? 118 : 138, to: 30, dur: heavy ? 0.6 : 0.4, gain: heavy ? 0.6 : 0.46, attack: 0.002, send: 0.12 });
      tone({ freq: 61, to: 38, dur: 0.34, gain: 0.26, type: "triangle", attack: 0.002, send: 0.05 });
      hiss({ dur: 0.05, gain: 0.42, freq: 900, to: 260, q: 0.7, send: 0.15 });
      hiss({ at: 0.02, dur: 0.16, gain: 0.1, freq: 3600, to: 700, q: 1.2, send: 0.25 });
      if (heavy) tone({ at: 0.11, freq: 92, to: 28, dur: 0.5, gain: 0.34, attack: 0.002, send: 0.2 });
    }),
    /** 报价被打回：两下冷脆的否定。 */
    reject: guard(() => {
      [0, 0.12].forEach((at) => {
        hiss({ at, dur: 0.01, gain: 0.3, freq: 3400, q: 1.4, send: 0 });
        tone({ at, freq: 208, to: 196, dur: 0.085, gain: 0.13, type: "square", attack: 0.002, send: 0 });
      });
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
    /** 来电：每秒一次心跳，隔一秒叠一声发闷的铃；越接近零，心跳越重越挤。 */
    callTick: guard((left) => {
      const tight = 1 - Math.min(10, left) / 10;
      const beat = 0.34 + tight * 0.22;
      tone({ freq: 60, to: 40, dur: 0.17, gain: beat, attack: 0.004, send: 0.04 });
      tone({ at: 0.24 - tight * 0.08, freq: 53, to: 38, dur: 0.15, gain: beat * 0.7, attack: 0.004, send: 0.04 });
      if (left <= 3) tone({ at: 0.5, freq: 62, to: 40, dur: 0.16, gain: beat * 0.9, attack: 0.004, send: 0.04 });
      if (left % 2) return;
      for (let i = 0; i < 6; i += 1) {
        tone({ at: i * 0.075, freq: i % 2 ? 392 : 330, dur: 0.07, gain: 0.05 + tight * 0.03, type: "triangle", attack: 0.004, send: 0.35 });
      }
    }),
    /** 有话要问你：指节敲两下桌面。 */
    invite: guard(() => {
      [0, 0.15].forEach((at) => {
        hiss({ at, dur: 0.012, gain: 0.2, freq: 1500, q: 1, send: 0.05 });
        tone({ at, freq: 210, to: 130, dur: 0.06, gain: 0.26, send: 0.08 });
      });
    }),
    /** 单子递过来：一声短的提示。 */
    popup: guard(() => {
      hiss({ dur: 0.06, gain: 0.12, freq: 4200, to: 2200, q: 0.8, send: 0 });
      tone({ at: 0.05, freq: 740, dur: 0.07, gain: 0.1, type: "triangle", attack: 0.002, send: 0.05 });
    }),
    curtain: guard(() => {
      hiss({ dur: 0.5, gain: 0.13, freq: 500, to: 2600, q: 0.9, attack: 0.12, send: 0.3 });
    }),
    click: guard(() => {
      hiss({ dur: 0.01, gain: 0.09, freq: 3200 });
      tone({ freq: 640, to: 520, dur: 0.05, gain: 0.05, send: 0.1 });
    }),
    relief: guard(() => {
      hiss({ dur: 0.22, gain: 0.08, freq: 2200, to: 420, q: 0.8, attack: 0.01, send: 0.05 });
      tone({ freq: 130, to: 90, dur: 0.12, gain: 0.2, send: 0.05 });
    }),
    /** 清算：一声闷响，然后针式打印机走纸。 */
    finale: guard((empty) => {
      tone({ freq: empty ? 58 : 82, to: 34, dur: 1.3, gain: 0.4, attack: 0.005, send: 0.3 });
      hiss({ dur: 0.05, gain: 0.3, freq: 700, q: 0.8, send: 0.2 });
      for (let i = 0; i < 12; i += 1) hiss({ at: 0.45 + i * 0.06, dur: 0.03, gain: 0.07, freq: 2900, q: 2, send: 0 });
    }),
    /** 账单跳一秒：一声比一声高的硬滴答。 */
    poolTick: guard((progress) => {
      hiss({ dur: 0.008, gain: 0.2, freq: 2600 + progress * 1800, q: 2, send: 0 });
      tone({ freq: 520 + progress * 420, dur: 0.045, gain: 0.08 + progress * 0.06, type: "square", attack: 0.002, send: 0 });
    }),
    /** 滚动征收：低频越压越紧，直到处理掉为止。 */
    poolOn: guard((ms) => {
      sfx.poolOff();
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
    poolOff() {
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
    /** RUSH 的低频心跳，一重一轻。越往后越沉。 */
    heartbeat: guard((intensity = 0) => {
      const level = 0.16 + 0.14 * Math.min(1, Math.max(0, intensity));
      tone({ freq: 62, to: 38, dur: 0.2, gain: level, attack: 0.006, send: 0.1 });
      tone({ freq: 54, to: 34, at: 0.19, dur: 0.24, gain: level * 0.7, attack: 0.006, send: 0.1 });
    }),
    /** 骰子在桌面上磕几下，最后一下最实。 */
    dice: guard(() => {
      [0, 0.1, 0.22, 0.36, 0.52, 0.7].forEach((at, i, all) => {
        const last = i === all.length - 1;
        hiss({ at, dur: 0.035, gain: last ? 0.16 : 0.09, freq: 2600 - i * 210, q: 2.4, send: 0.2 });
        tone({ freq: last ? 190 : 330 - i * 18, to: 120, at, dur: 0.06, gain: last ? 0.13 : 0.05, type: "triangle", send: 0.15 });
      });
    }),
    /** 静音开关切换后调用：立刻掐掉所有正在响的尾音。 */
    sync() {
      if (!ctx) return;
      if (!isOn()) sfx.poolOff();
      master.gain.setTargetAtTime(isOn() ? 0.8 : 0, ctx.currentTime, 0.015);
    },
  };
  return sfx;
}
