-- 绛夜大厅 D1 表结构。可以重复执行。
-- 金额一律是整数，单位是游戏里的虚拟元。时间一律是毫秒时间戳。

CREATE TABLE IF NOT EXISTS users (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash  TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,
  seen_at     INTEGER NOT NULL
);
-- 只存设备凭证的 SHA-256，原文不落库。
CREATE UNIQUE INDEX IF NOT EXISTS users_token ON users (token_hash);

CREATE TABLE IF NOT EXISTS wallets (
  user_id           INTEGER PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
  balance           INTEGER NOT NULL DEFAULT 500,
  debt              INTEGER NOT NULL DEFAULT 0 CHECK (debt >= 0),
  total_tribute     INTEGER NOT NULL DEFAULT 0 CHECK (total_tribute >= 0),
  today_tribute     INTEGER NOT NULL DEFAULT 0 CHECK (today_tribute >= 0),
  checkin_streak    INTEGER NOT NULL DEFAULT 0 CHECK (checkin_streak >= 0),
  last_checkin_date TEXT    NOT NULL DEFAULT '',
  updated_at        INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS wallets_total ON wallets (total_tribute DESC);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id  INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  at       INTEGER NOT NULL,
  type     TEXT    NOT NULL CHECK (type IN ('out', 'in', 'repay')),
  source   TEXT    NOT NULL,
  reason   TEXT    NOT NULL,
  amount   INTEGER NOT NULL
);
-- 前端每次都把最近 30 条整批传上来，靠这个索引去重。
CREATE UNIQUE INDEX IF NOT EXISTS ledger_once ON ledger_entries (user_id, at, source, reason, amount);

CREATE TABLE IF NOT EXISTS gallery_unlocks (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  item_id     TEXT    NOT NULL,
  unlocked_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, item_id)
);

-- 每签一张记一行。还剩多少没还，看 wallets.debt。
CREATE TABLE IF NOT EXISTS debt_contracts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  principal  INTEGER NOT NULL CHECK (principal > 0),
  signed_at  INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS debt_once ON debt_contracts (user_id, signed_at);

-- 以下两张是预留表。ENABLE_REDEEM 没打开时没有任何代码会写它们。

CREATE TABLE IF NOT EXISTS redeem_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code_hash   TEXT    NOT NULL,
  amount      INTEGER NOT NULL CHECK (amount > 0),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER,
  redeemed_by INTEGER REFERENCES users (id),
  redeemed_at INTEGER
);
CREATE UNIQUE INDEX IF NOT EXISTS redeem_codes_hash ON redeem_codes (code_hash);

CREATE TABLE IF NOT EXISTS orders (
  id              TEXT    PRIMARY KEY,
  user_id         INTEGER NOT NULL REFERENCES users (id),
  kind            TEXT    NOT NULL,
  amount          INTEGER NOT NULL CHECK (amount > 0),
  status          TEXT    NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'done', 'void')),
  redeem_code_id  INTEGER REFERENCES redeem_codes (id),
  idempotency_key TEXT    NOT NULL,
  created_at      INTEGER NOT NULL
);
-- 防重放：同一个请求只成一单，同一个码只兑一次。
CREATE UNIQUE INDEX IF NOT EXISTS orders_once ON orders (user_id, idempotency_key);
CREATE UNIQUE INDEX IF NOT EXISTS orders_code ON orders (redeem_code_id) WHERE redeem_code_id IS NOT NULL;
