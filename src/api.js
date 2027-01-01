/**
 * 数据适配器。API_BASE 留空时全部走本机：存档在 localStorage，榜单是模拟的。
 * 把 Worker 的地址填进 API_BASE，同一套方法就改走网络。
 */
export const API_BASE = "";
export const TOKEN_KEY = "jy-device";

/** 榜上除了你那行，其余都是编出来陪跑的数字，界面上会写明。 */
export const SAMPLE_BOARD = [
  { name: "编号 #0031", total: 12880 },
  { name: "编号 #0007", total: 8640 },
  { name: "编号 #0112", total: 5210 },
  { name: "编号 #0458", total: 3366 },
  { name: "编号 #0290", total: 1980 },
  { name: "编号 #0774", total: 960 },
  { name: "编号 #1020", total: 420 },
  { name: "编号 #1533", total: 88 },
];

export function localBoard(total) {
  return [...SAMPLE_BOARD.map((row) => ({ ...row, me: false })), { name: "你", total, me: true }]
    .sort((a, b) => b.total - a.total || Number(b.me) - Number(a.me))
    .map((row, index) => ({ ...row, place: index + 1 }));
}

/** 设备凭证只是一串随机数，不含任何个人信息。服务端只存它的哈希。 */
function deviceToken(storage) {
  let token = storage.getItem(TOKEN_KEY);
  if (!token) {
    token = [...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    storage.setItem(TOKEN_KEY, token);
  }
  return token;
}

/** 上传的只有账面数字。 */
export const snapshot = (state) => ({
  balance: state.balance,
  debt: state.debt,
  totalTribute: state.totalTribute,
  todayTribute: state.todayTribute,
  checkinStreak: state.checkinStreak,
  lastCheckinDate: state.lastCheckinDate,
  unlockedGallery: state.unlockedGallery,
  ledger: state.ledger.map(({ at, type, source, reason, amount }) => ({ at, type, source, reason, amount })),
});

export function createApi({ economy, storage, base = API_BASE, fetcher = (...args) => fetch(...args) }) {
  const root = base.replace(/\/+$/, "");
  const online = Boolean(root);

  async function call(path, { method = "GET", body } = {}) {
    const response = await fetcher(`${root}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${deviceToken(storage)}`,
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new Error(`api ${response.status}`);
    return response.json();
  }

  const board = () => ({ source: "local", rows: localBoard(economy.state.totalTribute) });

  return {
    online,
    async me() {
      return online ? call("/api/me") : { source: "local", ...snapshot(economy.state) };
    },
    async sync() {
      return online ? call("/api/sync", { method: "POST", body: snapshot(economy.state) }) : { ok: true, source: "local" };
    },
    /** 连不上就退回本机榜，不让页面卡住。 */
    async leaderboard() {
      if (!online) return board();
      try {
        const { rows } = await call("/api/leaderboard");
        return { source: "remote", rows };
      } catch {
        return board();
      }
    },
  };
}

/** 每次动账后攒一小会儿再同步一次；没配地址时什么都不做。 */
export function autoSync(api, economy, { wait = 4000, later = setTimeout, cancel = clearTimeout } = {}) {
  if (!api.online) return () => {};
  let timer = 0;
  return economy.on(() => {
    cancel(timer);
    timer = later(() => api.sync().catch(() => {}), wait);
  });
}
