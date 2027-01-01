/**
 * 绛夜大厅的 JSON API 骨架（Cloudflare Workers + D1 + R2）。
 *
 * 账目以玩家本机为准，这里只做备份和榜单，数字是前端自己报的。
 * 要是哪天榜单得防作弊，或者要接真实订单，必须先把记账挪到服务端。
 */
const MAX_BODY = 32 * 1024;
const MAX_AMOUNT = 1_000_000_000;
const BOARD_SIZE = 20;
const TYPES = new Set(["out", "in", "repay"]);

class ApiError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

/** 名单之外的来源拿不到跨域头，浏览器会自己拦下。 */
function corsFor(request, env) {
  const origin = request.headers.get("origin");
  const allowed = String(env.ALLOWED_ORIGIN ?? "").split(",").map((item) => item.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return { vary: "origin" };
  return {
    vary: "origin",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type, idempotency-key",
    "access-control-max-age": "86400",
  };
}

async function sha256(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** 凭证是前端生成的 48 位十六进制随机数，缺了或格式不对一律 401。 */
async function tokenHash(request) {
  const [, token] = /^Bearer ([0-9a-f]{48})$/.exec(request.headers.get("authorization") ?? "") ?? [];
  if (!token) throw new ApiError(401, "unauthorized");
  return sha256(token);
}

const findUser = (env, hash) => env.DB.prepare("SELECT id FROM users WHERE token_hash = ?").bind(hash).first();

async function ensureUser(env, hash, now) {
  return env.DB.prepare(
    `INSERT INTO users (token_hash, created_at, seen_at) VALUES (?1, ?2, ?2)
     ON CONFLICT (token_hash) DO UPDATE SET seen_at = excluded.seen_at
     RETURNING id`,
  ).bind(hash, now).first();
}

async function readBody(request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY) throw new ApiError(413, "too_large");
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new ApiError(400, "bad_json");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "bad_json");
  return body;
}

function whole(value, min = 0, max = MAX_AMOUNT) {
  if (!Number.isInteger(value) || value < min || value > max) throw new ApiError(422, "bad_number");
  return value;
}

function words(value, pattern) {
  if (typeof value !== "string" || !pattern.test(value)) throw new ApiError(422, "bad_text");
  return value;
}

function list(value, max) {
  if (!Array.isArray(value) || value.length > max) throw new ApiError(422, "bad_list");
  return value;
}

/** 前端送来的每个字段都重新验一遍，不合格整单退回。 */
export function parseSnapshot(body) {
  return {
    balance: whole(body.balance, -MAX_AMOUNT),
    debt: whole(body.debt),
    totalTribute: whole(body.totalTribute),
    todayTribute: whole(body.todayTribute),
    checkinStreak: whole(body.checkinStreak, 0, 100_000),
    lastCheckinDate: words(body.lastCheckinDate ?? "", /^(\d{4}-\d{2}-\d{2})?$/),
    unlockedGallery: [...new Set(list(body.unlockedGallery, 50).map((id) => words(id, /^[a-z-]{1,32}$/)))],
    ledger: list(body.ledger, 30).map((entry) => {
      if (!TYPES.has(entry?.type)) throw new ApiError(422, "bad_type");
      return {
        at: whole(entry.at, 0, Number.MAX_SAFE_INTEGER),
        type: entry.type,
        source: words(entry.source, /^[a-z]{1,24}$/),
        reason: words(entry.reason, /^.{1,60}$/u),
        amount: whole(entry.amount, -MAX_AMOUNT),
      };
    }),
  };
}

function health(request, env) {
  return { ok: true, db: Boolean(env.DB), media: Boolean(env.MEDIA), redeem: env.ENABLE_REDEEM === "true" };
}

async function me(request, env) {
  const user = await findUser(env, await tokenHash(request));
  if (!user) return { source: "remote", exists: false };
  const [wallet, unlocks, ledger] = await env.DB.batch([
    env.DB.prepare(
      `SELECT balance, debt, total_tribute AS totalTribute, today_tribute AS todayTribute,
              checkin_streak AS checkinStreak, last_checkin_date AS lastCheckinDate
       FROM wallets WHERE user_id = ?`,
    ).bind(user.id),
    env.DB.prepare("SELECT item_id AS id FROM gallery_unlocks WHERE user_id = ? ORDER BY unlocked_at, item_id").bind(user.id),
    env.DB.prepare(
      "SELECT at, type, source, reason, amount FROM ledger_entries WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT 30",
    ).bind(user.id),
  ]);
  return {
    source: "remote",
    exists: true,
    ...wallet.results[0],
    unlockedGallery: unlocks.results.map((row) => row.id),
    ledger: ledger.results,
  };
}

async function sync(request, env, now) {
  const hash = await tokenHash(request);
  const data = parseSnapshot(await readBody(request));
  const { id } = await ensureUser(env, hash, now);
  const db = env.DB;
  await db.batch([
    // 累计只增不减，旧数据晚到也不会把它拉低。
    db.prepare(
      `INSERT INTO wallets (user_id, balance, debt, total_tribute, today_tribute, checkin_streak, last_checkin_date, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (user_id) DO UPDATE SET
         balance = excluded.balance, debt = excluded.debt,
         total_tribute = MAX(total_tribute, excluded.total_tribute), today_tribute = excluded.today_tribute,
         checkin_streak = excluded.checkin_streak, last_checkin_date = excluded.last_checkin_date,
         updated_at = excluded.updated_at`,
    ).bind(id, data.balance, data.debt, data.totalTribute, data.todayTribute, data.checkinStreak, data.lastCheckinDate, now),
    ...data.unlockedGallery.map((item) =>
      db.prepare("INSERT OR IGNORE INTO gallery_unlocks (user_id, item_id, unlocked_at) VALUES (?, ?, ?)").bind(id, item, now)),
    ...data.ledger.map((entry) =>
      db.prepare("INSERT OR IGNORE INTO ledger_entries (user_id, at, type, source, reason, amount) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(id, entry.at, entry.type, entry.source, entry.reason, entry.amount)),
    ...data.ledger.filter((entry) => entry.source === "debt" && entry.type === "in" && entry.amount > 0).map((entry) =>
      db.prepare("INSERT OR IGNORE INTO debt_contracts (user_id, principal, signed_at) VALUES (?, ?, ?)")
        .bind(id, entry.amount, entry.at)),
  ]);
  return { ok: true, source: "remote", syncedAt: now };
}

const boardRow = (row, mine) => ({
  place: row.place,
  name: row.id === mine ? "你" : `编号 #${String(row.id).padStart(4, "0")}`,
  total: row.total,
  me: row.id === mine,
});

/** 不带凭证也能看。带了凭证又没进前 20，就把自己那行接在末尾。 */
async function leaderboard(request, env) {
  const mine = request.headers.has("authorization") ? (await findUser(env, await tokenHash(request)))?.id : undefined;
  const { results } = await env.DB.prepare(
    `SELECT user_id AS id, total_tribute AS total, ROW_NUMBER() OVER (ORDER BY total_tribute DESC, user_id) AS place
     FROM wallets WHERE total_tribute > 0 ORDER BY place LIMIT ?`,
  ).bind(BOARD_SIZE).all();
  if (mine !== undefined && !results.some((row) => row.id === mine)) {
    const own = await env.DB.prepare(
      `SELECT user_id AS id, total_tribute AS total,
              1 + (SELECT COUNT(*) FROM wallets AS other WHERE other.total_tribute > own.total_tribute
                   OR (other.total_tribute = own.total_tribute AND other.user_id < own.user_id)) AS place
       FROM wallets AS own WHERE user_id = ?`,
    ).bind(mine).first();
    if (own) results.push(own);
  }
  return { source: "remote", rows: results.map((row) => boardRow(row, mine)) };
}

/**
 * 预留路由，默认关着，前端也没有入口。
 * 打开以后只核销兑换码并返回面额，入账由前端自己记，下次同步再带上来。
 */
async function redeem(request, env, now) {
  if (env.ENABLE_REDEEM !== "true") throw new ApiError(403, "redeem_disabled");
  const hash = await tokenHash(request);
  const key = words(request.headers.get("idempotency-key") ?? "", /^[\w-]{8,64}$/);
  const code = await sha256(words((await readBody(request)).code, /^[A-Z0-9-]{8,40}$/));
  const { id } = await ensureUser(env, hash, now);
  const db = env.DB;
  const order = crypto.randomUUID();
  await db.batch([
    db.prepare(
      `INSERT OR IGNORE INTO orders (id, user_id, kind, amount, status, redeem_code_id, idempotency_key, created_at)
       SELECT ?1, ?2, 'redeem', amount, 'done', id, ?3, ?4 FROM redeem_codes
       WHERE code_hash = ?5 AND redeemed_at IS NULL AND (expires_at IS NULL OR expires_at > ?4)`,
    ).bind(order, id, key, now, code),
    db.prepare(
      `UPDATE redeem_codes SET redeemed_by = ?1, redeemed_at = ?2
       WHERE id = (SELECT redeem_code_id FROM orders WHERE id = ?3)`,
    ).bind(id, now, order),
  ]);
  // 同一个请求重发，拿到的还是第一次那张单。
  const done = await db.prepare(
    `SELECT orders.id, orders.amount FROM orders JOIN redeem_codes ON redeem_codes.id = orders.redeem_code_id
     WHERE orders.user_id = ? AND orders.idempotency_key = ? AND redeem_codes.code_hash = ?`,
  ).bind(id, key, code).first();
  if (!done) throw new ApiError(409, "code_unavailable");
  return { ok: true, order: done.id, amount: done.amount };
}

const ROUTES = {
  "/api/health": { GET: health },
  "/api/me": { GET: me },
  "/api/sync": { POST: sync },
  "/api/leaderboard": { GET: leaderboard },
  "/api/redeem": { POST: redeem },
};

export default {
  async fetch(request, env) {
    const cors = corsFor(request, env);
    const route = ROUTES[new URL(request.url).pathname];
    try {
      if (!route) throw new ApiError(404, "not_found");
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const handler = route[request.method];
      if (!handler) return json({ error: "method_not_allowed" }, 405, { ...cors, allow: Object.keys(route).join(", ") });
      return json(await handler(request, env, Date.now()), 200, cors);
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message }, error.status, cors);
      console.error(error);
      return json({ error: "internal" }, 500, cors);
    }
  },
};
