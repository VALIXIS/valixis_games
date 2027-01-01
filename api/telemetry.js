import pg from "pg";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store",
};

const SESSION_TTL_MS = 65000;
const TIMELINE_WINDOW_MIN = 60;
const MAX_EVENTS_RETURNED = 100;
const MAX_MEMORY_EVENTS = 250;

let pool = null;
let schemaReadyPromise = null;

// Module-level fallback store used when DATABASE_URL is not configured
const memory = {
  sessions: new Map(),
  events: [],
  buckets: new Map(),
  stats: {
    totalVisits: 0,
    totalStarts: 0,
    totalEvents: 0,
    gameStarts: {},
    deviceCounts: { Desktop: 0, Mobile: 0, Tablet: 0 },
  },
};

function setHeaders(res) {
  for (const [k, v] of Object.entries(CORS_HEADERS)) {
    res.setHeader(k, v);
  }
}

function getPool() {
  if (!process.env.DATABASE_URL) return null;
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 3,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 10000,
    });
  }
  return pool;
}

async function ensureSchema(db) {
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS telemetry_sessions (
          session_id text PRIMARY KEY,
          device text NOT NULL DEFAULT 'Desktop',
          os text NOT NULL DEFAULT 'Unknown',
          screen text NOT NULL DEFAULT '',
          game_id text NOT NULL DEFAULT 'portal',
          game_name text NOT NULL DEFAULT 'Arcade Portal',
          status text NOT NULL DEFAULT 'presence_active',
          score integer NOT NULL DEFAULT 0,
          wave integer NOT NULL DEFAULT 0,
          started_at bigint NOT NULL,
          last_ping bigint NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_telemetry_sessions_last_ping ON telemetry_sessions (last_ping DESC);
        CREATE TABLE IF NOT EXISTS telemetry_events (
          id bigserial PRIMARY KEY,
          ts bigint NOT NULL,
          session_id text NOT NULL DEFAULT '',
          type text NOT NULL DEFAULT 'heartbeat',
          game_id text NOT NULL DEFAULT 'portal',
          game_name text NOT NULL DEFAULT 'Portal',
          device text NOT NULL DEFAULT 'Desktop',
          os text NOT NULL DEFAULT 'Unknown',
          details text NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_telemetry_events_ts ON telemetry_events (ts DESC);
        CREATE TABLE IF NOT EXISTS telemetry_buckets (
          bucket_ts bigint PRIMARY KEY,
          active_peak integer NOT NULL DEFAULT 0,
          visits integer NOT NULL DEFAULT 0,
          starts integer NOT NULL DEFAULT 0,
          events integer NOT NULL DEFAULT 0
        );
        CREATE TABLE IF NOT EXISTS telemetry_stats (
          id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
          total_visits bigint NOT NULL DEFAULT 0,
          total_starts bigint NOT NULL DEFAULT 0,
          total_events bigint NOT NULL DEFAULT 0,
          desktop_visits bigint NOT NULL DEFAULT 0,
          mobile_visits bigint NOT NULL DEFAULT 0,
          tablet_visits bigint NOT NULL DEFAULT 0
        );
        INSERT INTO telemetry_stats (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
      `);
    })().catch((err) => {
      schemaReadyPromise = null;
      throw err;
    });
  }
  return schemaReadyPromise;
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return typeof req.body === "object" ? req.body : {};
}

function sanitizeStr(val, maxLen, fallback = "") {
  if (typeof val !== "string") return fallback;
  return val.trim().slice(0, maxLen) || fallback;
}

function sanitizeDevice(raw) {
  if (raw === "Mobile" || raw === "Tablet" || raw === "Desktop") return raw;
  return "Desktop";
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString("en-US", { hour12: true });
}

function buildGameBreakdown(sessions) {
  const counts = {};
  for (const s of sessions) {
    const g = String(s.game || s.location || "portal").toLowerCase();
    counts[g] = (counts[g] || 0) + 1;
  }
  return counts;
}

function cleanupMemory(now) {
  for (const [id, s] of memory.sessions.entries()) {
    if (!s || now - (s.lastPing || 0) > SESSION_TTL_MS) {
      memory.sessions.delete(id);
    }
  }
  const minBucket = Math.floor(now / 60000) * 60000 - TIMELINE_WINDOW_MIN * 60000;
  for (const key of memory.buckets.keys()) {
    if (key < minBucket) memory.buckets.delete(key);
  }
}

function ingestMemory(event, now) {
  cleanupMemory(now);
  const { sessionId, type, device, os, screen, gameId, gameName, score, wave, details } = event;

  if (sessionId) {
    if (type === "session_exit") {
      memory.sessions.delete(sessionId);
    } else {
      const prev = memory.sessions.get(sessionId);
      memory.sessions.set(sessionId, {
        sessionId,
        device,
        os,
        screen,
        game: gameId,
        gameName,
        status: type,
        score,
        wave,
        startedAt: prev?.startedAt || now,
        lastPing: now,
      });
    }
  }

  memory.stats.totalEvents++;
  if (type === "presence_active") {
    memory.stats.totalVisits++;
    memory.stats.deviceCounts[device] = (memory.stats.deviceCounts[device] || 0) + 1;
  } else if (type === "game_start") {
    memory.stats.totalStarts++;
    memory.stats.gameStarts[gameId] = (memory.stats.gameStarts[gameId] || 0) + 1;
  }

  memory.events.unshift({
    ts: now,
    time: formatTime(now),
    type,
    gameId,
    game: gameName,
    device: `${device} (${os})`,
    details,
  });
  if (memory.events.length > MAX_MEMORY_EVENTS) {
    memory.events.length = MAX_MEMORY_EVENTS;
  }

  const bucketTs = Math.floor(now / 60000) * 60000;
  const activeCount = memory.sessions.size;
  const bucket = memory.buckets.get(bucketTs) || {
    t: bucketTs,
    active: activeCount,
    peakActive: activeCount,
    visits: 0,
    starts: 0,
    events: 0,
  };
  bucket.active = activeCount;
  bucket.peakActive = Math.max(bucket.peakActive || 0, activeCount);
  bucket.events++;
  if (type === "presence_active") bucket.visits++;
  if (type === "game_start") bucket.starts++;
  memory.buckets.set(bucketTs, bucket);

  return { ok: true, storage: "memory", activePlayers: activeCount };
}

function getLiveMemory(now) {
  cleanupMemory(now);
  const activeSessions = Array.from(memory.sessions.values());
  const timeline = Array.from(memory.buckets.values()).sort((a, b) => a.t - b.t);
  return {
    ok: true,
    storage: "memory",
    serverTime: now,
    livePlayers: activeSessions.length,
    activeSessions,
    gameBreakdown: buildGameBreakdown(activeSessions),
    deviceBreakdown: {
      desktops: activeSessions.filter((s) => s.device === "Desktop").length,
      mobiles: activeSessions.filter((s) => s.device === "Mobile").length,
      tablets: activeSessions.filter((s) => s.device === "Tablet").length,
    },
    recentEvents: memory.events.slice(0, MAX_EVENTS_RETURNED),
    timeline,
    stats: {
      totalVisits: memory.stats.totalVisits,
      totalStarts: memory.stats.totalStarts,
      totalEvents: memory.stats.totalEvents,
      gameStarts: memory.stats.gameStarts,
      deviceDistribution: memory.stats.deviceCounts,
    },
  };
}

function getStatsMemory() {
  return {
    ok: true,
    storage: "memory",
    totalVisits: memory.stats.totalVisits,
    totalStarts: memory.stats.totalStarts,
    totalEvents: memory.stats.totalEvents,
    gameStarts: memory.stats.gameStarts,
    deviceDistribution: memory.stats.deviceCounts,
  };
}

async function ingestPostgres(db, event, now) {
  await ensureSchema(db);
  const { sessionId, type, device, os, screen, gameId, gameName, score, wave, details } = event;
  const staleCutoff = now - SESSION_TTL_MS;
  const bucketTs = Math.floor(now / 60000) * 60000;
  const bucketCutoff = bucketTs - TIMELINE_WINDOW_MIN * 60000;

  if (sessionId) {
    if (type === "session_exit") {
      await db.query("DELETE FROM telemetry_sessions WHERE session_id = $1", [sessionId]);
    } else {
      await db.query(
        `INSERT INTO telemetry_sessions (session_id, device, os, screen, game_id, game_name, status, score, wave, started_at, last_ping)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10)
         ON CONFLICT (session_id) DO UPDATE SET
           device = EXCLUDED.device,
           os = EXCLUDED.os,
           screen = EXCLUDED.screen,
           game_id = EXCLUDED.game_id,
           game_name = EXCLUDED.game_name,
           status = EXCLUDED.status,
           score = EXCLUDED.score,
           wave = EXCLUDED.wave,
           last_ping = EXCLUDED.last_ping`,
        [sessionId, device, os, screen, gameId, gameName, type, score, wave, now],
      );
    }
  }

  await db.query("DELETE FROM telemetry_sessions WHERE last_ping < $1", [staleCutoff]);

  const activeRes = await db.query("SELECT COUNT(*)::int AS cnt FROM telemetry_sessions");
  const activeCount = activeRes.rows[0]?.cnt || 0;

  await db.query(
    `INSERT INTO telemetry_events (ts, session_id, type, game_id, game_name, device, os, details)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [now, sessionId, type, gameId, gameName, device, os, details],
  );

  // Keep recent events trimmed to prevent unbounded free-tier growth
  await db.query(
    `DELETE FROM telemetry_events WHERE id < (
       SELECT COALESCE(MAX(id), 0) - 500 FROM telemetry_events
     )`,
  );

  await db.query(
    `INSERT INTO telemetry_buckets (bucket_ts, active_peak, visits, starts, events)
     VALUES ($1, $2, $3, $4, 1)
     ON CONFLICT (bucket_ts) DO UPDATE SET
       active_peak = GREATEST(telemetry_buckets.active_peak, EXCLUDED.active_peak),
       visits = telemetry_buckets.visits + EXCLUDED.visits,
       starts = telemetry_buckets.starts + EXCLUDED.starts,
       events = telemetry_buckets.events + 1`,
    [
      bucketTs,
      activeCount,
      type === "presence_active" ? 1 : 0,
      type === "game_start" ? 1 : 0,
    ],
  );

  await db.query("DELETE FROM telemetry_buckets WHERE bucket_ts < $1", [bucketCutoff]);

  const isVisit = type === "presence_active" ? 1 : 0;
  const isStart = type === "game_start" ? 1 : 0;
  await db.query(
    `UPDATE telemetry_stats SET
       total_visits = total_visits + $1,
       total_starts = total_starts + $2,
       total_events = total_events + 1,
       desktop_visits = desktop_visits + $3,
       mobile_visits = mobile_visits + $4,
       tablet_visits = tablet_visits + $5
     WHERE id = 1`,
    [
      isVisit,
      isStart,
      isVisit && device === "Desktop" ? 1 : 0,
      isVisit && device === "Mobile" ? 1 : 0,
      isVisit && device === "Tablet" ? 1 : 0,
    ],
  );

  return { ok: true, storage: "postgres", activePlayers: activeCount };
}

async function getLivePostgres(db, now) {
  await ensureSchema(db);
  const staleCutoff = now - SESSION_TTL_MS;
  const bucketCutoff = Math.floor(now / 60000) * 60000 - TIMELINE_WINDOW_MIN * 60000;

  await db.query("DELETE FROM telemetry_sessions WHERE last_ping < $1", [staleCutoff]);

  const [sessionsRes, eventsRes, bucketsRes, statsRes, gameStartsRes] = await Promise.all([
    db.query(
      `SELECT session_id, device, os, screen, game_id, game_name, status, score, wave, started_at, last_ping
       FROM telemetry_sessions ORDER BY last_ping DESC LIMIT 500`,
    ),
    db.query(
      `SELECT ts, type, game_id, game_name, device, os, details
       FROM telemetry_events ORDER BY ts DESC LIMIT $1`,
      [MAX_EVENTS_RETURNED],
    ),
    db.query(
      `SELECT bucket_ts, active_peak, visits, starts, events
       FROM telemetry_buckets WHERE bucket_ts >= $1 ORDER BY bucket_ts ASC`,
      [bucketCutoff],
    ),
    db.query("SELECT * FROM telemetry_stats WHERE id = 1"),
    db.query(
      `SELECT game_id, COUNT(*)::int AS cnt FROM telemetry_events WHERE type = 'game_start' GROUP BY game_id`,
    ),
  ]);

  const activeSessions = sessionsRes.rows.map((r) => ({
    sessionId: r.session_id,
    device: r.device,
    os: r.os,
    screen: r.screen,
    game: r.game_id,
    gameName: r.game_name,
    status: r.status,
    score: Number(r.score || 0),
    wave: Number(r.wave || 0),
    startedAt: Number(r.started_at || now),
    lastPing: Number(r.last_ping || now),
  }));

  const recentEvents = eventsRes.rows.map((r) => ({
    ts: Number(r.ts),
    time: formatTime(Number(r.ts)),
    type: r.type,
    gameId: r.game_id,
    game: r.game_name,
    device: `${r.device} (${r.os})`,
    details: r.details,
  }));

  const timeline = bucketsRes.rows.map((r) => ({
    t: Number(r.bucket_ts),
    active: Number(r.active_peak || 0),
    peakActive: Number(r.active_peak || 0),
    visits: Number(r.visits || 0),
    starts: Number(r.starts || 0),
    events: Number(r.events || 0),
  }));

  const s = statsRes.rows[0] || {};
  const gameStarts = {};
  for (const row of gameStartsRes.rows) {
    gameStarts[row.game_id] = Number(row.cnt || 0);
  }

  return {
    ok: true,
    storage: "postgres",
    serverTime: now,
    livePlayers: activeSessions.length,
    activeSessions,
    gameBreakdown: buildGameBreakdown(activeSessions),
    deviceBreakdown: {
      desktops: activeSessions.filter((x) => x.device === "Desktop").length,
      mobiles: activeSessions.filter((x) => x.device === "Mobile").length,
      tablets: activeSessions.filter((x) => x.device === "Tablet").length,
    },
    recentEvents,
    timeline,
    stats: {
      totalVisits: Number(s.total_visits || 0),
      totalStarts: Number(s.total_starts || 0),
      totalEvents: Number(s.total_events || 0),
      gameStarts,
      deviceDistribution: {
        Desktop: Number(s.desktop_visits || 0),
        Mobile: Number(s.mobile_visits || 0),
        Tablet: Number(s.tablet_visits || 0),
      },
    },
  };
}

export default async function handler(req, res) {
  setHeaders(res);
  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  const now = Date.now();
  const action = String(req.query?.action || "").toLowerCase();
  const db = getPool();

  try {
    if (action === "event" && req.method === "POST") {
      const body = parseBody(req);
      if (JSON.stringify(body).length > 8192) {
        return res.status(413).json({ error: "Payload too large" });
      }
      const data = body.data && typeof body.data === "object" ? body.data : {};
      const event = {
        sessionId: sanitizeStr(body.sessionId, 80, ""),
        type: sanitizeStr(body.type, 40, "heartbeat"),
        device: sanitizeDevice(body.device),
        os: sanitizeStr(body.os, 32, "Unknown"),
        screen: sanitizeStr(body.screen, 24, ""),
        gameId: sanitizeStr(data.gameId || body.gameId, 64, "portal"),
        gameName: sanitizeStr(data.gameName || data.gameId || body.gameName, 80, "Arcade Portal"),
        score: Number.isFinite(Number(data.score)) ? Math.max(0, Math.floor(Number(data.score))) : 0,
        wave: Number.isFinite(Number(data.wave)) ? Math.max(0, Math.floor(Number(data.wave))) : 0,
        details: sanitizeStr(data.details, 180, ""),
      };

      const result = db
        ? await ingestPostgres(db, event, now)
        : ingestMemory(event, now);
      return res.status(200).json(result);
    }

    if ((action === "live" || action === "") && req.method === "GET") {
      const result = db ? await getLivePostgres(db, now) : getLiveMemory(now);
      return res.status(200).json(result);
    }

    if (action === "stats" && req.method === "GET") {
      if (db) {
        const live = await getLivePostgres(db, now);
        return res.status(200).json({ ok: true, storage: "postgres", ...live.stats });
      }
      return res.status(200).json(getStatsMemory());
    }

    return res.status(405).json({ error: "Unsupported request" });
  } catch (err) {
    console.error("Telemetry API error:", err.message);
    // Graceful fallback to memory so ops.html never hard-fails
    if (action === "event" && req.method === "POST") {
      const body = parseBody(req);
      const data = body.data && typeof body.data === "object" ? body.data : {};
      return res.status(200).json(
        ingestMemory(
          {
            sessionId: sanitizeStr(body.sessionId, 80, ""),
            type: sanitizeStr(body.type, 40, "heartbeat"),
            device: sanitizeDevice(body.device),
            os: sanitizeStr(body.os, 32, "Unknown"),
            screen: sanitizeStr(body.screen, 24, ""),
            gameId: sanitizeStr(data.gameId || body.gameId, 64, "portal"),
            gameName: sanitizeStr(data.gameName || data.gameId || body.gameName, 80, "Arcade Portal"),
            score: Number.isFinite(Number(data.score)) ? Math.max(0, Math.floor(Number(data.score))) : 0,
            wave: Number.isFinite(Number(data.wave)) ? Math.max(0, Math.floor(Number(data.wave))) : 0,
            details: sanitizeStr(data.details, 180, ""),
          },
          now,
        ),
      );
    }
    if (action === "stats") return res.status(200).json(getStatsMemory());
    return res.status(200).json(getLiveMemory(now));
  }
}
