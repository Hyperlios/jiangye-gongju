import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import worker, { parseSnapshot } from "../cloudflare/worker.js";
import { createEconomy, DEBT_PHRASES } from "../src/economy.js";
import { createApi, snapshot } from "../src/api.js";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const schema = read("cloudflare/schema.sql");
const SITE = "https://hyperlios.github.io";
const ALICE = "a".repeat(48);
const BOB = "b".repeat(48);

/** 用 node 自带的 SQLite 顶替 D1，只实现 worker 用到的那几个方法。 */
function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(schema);
  db.exec(schema);
  const prepare = (sql, args = []) => ({
    bind: (...values) => prepare(sql, values),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ success: true, results: db.prepare(sql).all(...args) }),
    run: async () => ({ success: true, meta: db.prepare(sql).run(...args) }),
    raw: () => db.prepare(sql).all(...args),
  });
  return {
    db,
    prepare: (sql) => prepare(sql),
    async batch(list) {
      db.exec("BEGIN");
      try {
        const out = list.map((item) => ({ success: true, results: item.raw() }));
        db.exec("COMMIT");
        return out;
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}

function setup(vars = {}) {
  const DB = fakeD1();
  const env = { DB, MEDIA: {}, ALLOWED_ORIGIN: SITE, ENABLE_REDEEM: "false", ...vars };
  const call = async (method, path, { token, body, headers = {}, raw } = {}) => {
    const response = await worker.fetch(new Request(`https://api.test${path}`, {
      method,
      headers: { origin: SITE, ...(token && { authorization: `Bearer ${token}` }), ...headers },
      body: raw ?? (body ? JSON.stringify(body) : undefined),
    }), env);
    const text = await response.text();
    return { status: response.status, headers: response.headers, json: text ? JSON.parse(text) : null };
  };
  return { DB, env, call, count: (table) => DB.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n };
}

function player(total = 0) {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const economy = createEconomy({ storage, now: () => new Date(2027, 0, 2, 12) });
  if (total) economy.charge({ amount: total, reason: "早八冰美式加可颂", source: "reimburse" });
  return { economy, storage };
}

test("the schema builds, can be re-run, and has every table and unique index", () => {
  const { DB } = setup();
  const names = (type) => DB.db.prepare("SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'").all(type).map(({ name }) => name);
  for (const table of ["users", "wallets", "ledger_entries", "gallery_unlocks", "debt_contracts", "redeem_codes", "orders"]) {
    assert.ok(names("table").includes(table), table);
  }
  for (const index of ["users_token", "ledger_once", "debt_once", "redeem_codes_hash", "orders_once"]) {
    assert.match(schema, new RegExp(`UNIQUE INDEX IF NOT EXISTS ${index}\\b`));
    assert.ok(names("index").includes(index), index);
  }
});

test("wrangler.toml binds DB and MEDIA and ships with redeem off", () => {
  const toml = read("cloudflare/wrangler.toml");
  for (const line of [/main = "worker.js"/, /binding = "DB"/, /binding = "MEDIA"/, /ENABLE_REDEEM = "false"/]) assert.match(toml, line);
});

test("health, unknown routes, wrong methods and CORS", async () => {
  const { call } = setup();
  const health = await call("GET", "/api/health");
  assert.deepEqual(health.json, { ok: true, db: true, media: true, redeem: false });
  assert.equal(health.headers.get("access-control-allow-origin"), SITE);
  assert.equal((await call("GET", "/api/nope")).status, 404);
  const wrong = await call("GET", "/api/sync");
  assert.equal(wrong.status, 405);
  assert.match(wrong.headers.get("allow"), /POST/);
  assert.equal((await call("OPTIONS", "/api/sync")).status, 204);
  const stranger = await call("GET", "/api/health", { headers: { origin: "https://evil.test" } });
  assert.equal(stranger.headers.get("access-control-allow-origin"), null);
});

test("no token, no data, and the raw token is never stored", async () => {
  const { call, DB, count } = setup();
  for (const token of [undefined, "short", "A".repeat(48)]) {
    assert.equal((await call("GET", "/api/me", { token })).status, 401);
    assert.equal((await call("POST", "/api/sync", { token, body: {} })).status, 401);
  }
  assert.equal(count("users"), 0);
  await call("POST", "/api/sync", { token: ALICE, body: snapshot(player().economy.state) });
  assert.equal(JSON.stringify(DB.db.prepare("SELECT * FROM users").all()).includes(ALICE), false);
});

test("a real account syncs, reads back, and resending adds nothing", async () => {
  const { call, count } = setup();
  const { economy } = player(300);
  economy.signDebt(300, DEBT_PHRASES[0], DEBT_PHRASES[0]);
  economy.repay(60);
  const body = snapshot(economy.state);
  assert.equal((await call("GET", "/api/me", { token: ALICE })).json.exists, false);
  for (let i = 0; i < 3; i += 1) assert.equal((await call("POST", "/api/sync", { token: ALICE, body })).status, 200);
  assert.deepEqual(["users", "wallets", "ledger_entries", "debt_contracts"].map(count), [1, 1, 3, 1]);
  const { json } = await call("GET", "/api/me", { token: ALICE });
  assert.deepEqual([json.exists, json.balance, json.debt, json.totalTribute], [true, 440, 300, 300]);
  assert.deepEqual([...json.unlockedGallery].sort(), [...economy.state.unlockedGallery].sort());
  assert.equal(json.ledger.length, 3);
  assert.equal((await call("GET", "/api/me", { token: BOB })).json.exists, false);
});

test("an older device cannot pull the total down", async () => {
  const { call } = setup();
  await call("POST", "/api/sync", { token: ALICE, body: snapshot(player(900).economy.state) });
  await call("POST", "/api/sync", { token: ALICE, body: snapshot(player(10).economy.state) });
  assert.equal((await call("GET", "/api/me", { token: ALICE })).json.totalTribute, 900);
});

test("broken, oversized and dishonest bodies are refused and write nothing", async () => {
  const { call, count } = setup();
  const good = snapshot(player(10).economy.state);
  const sync = (body) => call("POST", "/api/sync", { token: ALICE, body });
  assert.equal((await call("POST", "/api/sync", { token: ALICE, raw: "{oops" })).status, 400);
  assert.equal((await sync({ ...good, pad: "x".repeat(40_000) })).status, 413);
  const entry = good.ledger[0];
  for (const bad of [
    { balance: "1" }, { totalTribute: -1 }, { debt: 1.5 }, { lastCheckinDate: "昨天" }, { unlockedGallery: ["../x"] },
    { ledger: "x" }, { ledger: [{ ...entry, type: "gift" }] }, { ledger: [{ ...entry, source: "DROP TABLE" }] }, { ledger: [null] },
  ]) assert.equal((await sync({ ...good, ...bad })).status, 422, JSON.stringify(bad));
  assert.equal(count("wallets"), 0);
  assert.equal(parseSnapshot(good).totalTribute, 10);
});

test("the leaderboard sorts by total, marks the caller and leaks nothing", async () => {
  const { call } = setup();
  await call("POST", "/api/sync", { token: ALICE, body: snapshot(player(100).economy.state) });
  await call("POST", "/api/sync", { token: BOB, body: snapshot(player(400).economy.state) });
  const mine = (await call("GET", "/api/leaderboard", { token: ALICE })).json;
  assert.deepEqual(mine.rows.map(({ place, total, me }) => [place, total, me]), [[1, 400, false], [2, 100, true]]);
  const open = (await call("GET", "/api/leaderboard")).json;
  assert.equal(open.rows.some(({ me }) => me), false);
  assert.deepEqual(Object.keys(open.rows[0]).sort(), ["me", "name", "place", "total"]);
});

test("redeem is shut by default", async () => {
  for (const ENABLE_REDEEM of ["false", "", undefined, "1"]) {
    const { call } = setup({ ENABLE_REDEEM });
    const result = await call("POST", "/api/redeem", { token: ALICE, body: { code: "ABCD-1234" }, headers: { "idempotency-key": "order-0001" } });
    assert.deepEqual([result.status, result.json.error], [403, "redeem_disabled"]);
  }
});

test("when opened, a code works once and a resend does not pay twice", async () => {
  const { call, DB, count } = setup({ ENABLE_REDEEM: "true" });
  const hash = createHash("sha256").update("ABCD-1234").digest("hex");
  DB.db.prepare("INSERT INTO redeem_codes (code_hash, amount, created_at) VALUES (?, 300, 1)").run(hash);
  const redeem = (token, key, code = "ABCD-1234") =>
    call("POST", "/api/redeem", { token, body: { code }, headers: key ? { "idempotency-key": key } : {} });
  await call("POST", "/api/sync", { token: ALICE, body: snapshot(player().economy.state) });
  await call("POST", "/api/sync", { token: BOB, body: snapshot(player().economy.state) });
  assert.ok((await redeem(ALICE, "")).status >= 400);
  const first = await redeem(ALICE, "order-0001");
  assert.deepEqual([first.status, first.json.amount], [200, 300]);
  const again = await redeem(ALICE, "order-0001");
  assert.deepEqual([again.status, again.json.order], [200, first.json.order]);
  assert.equal((await redeem(ALICE, "order-0002")).status, 409);
  assert.equal((await redeem(BOB, "order-0003")).status, 409);
  assert.equal((await redeem(BOB, "order-0004", "WRONG-0000")).status, 409);
  assert.equal(DB.db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status = 'done'").get().n, 1);
  assert.ok(count("orders") >= 1);
});

test("the front-end adapter talks to the worker end to end", async () => {
  const { env } = setup();
  const { economy, storage } = player(250);
  const api = createApi({ economy, storage, base: "https://api.test", fetcher: (url, init) => worker.fetch(new Request(url, init), env) });
  await api.sync();
  const board = await api.leaderboard();
  assert.equal(board.source, "remote");
  assert.deepEqual(board.rows.map(({ total, me }) => [total, me]), [[250, true]]);
  assert.equal((await api.me()).totalTribute, 250);
});

test("the static site never ships the backend", () => {
  assert.equal(read("scripts/build.js").includes("cloudflare"), false);
});
