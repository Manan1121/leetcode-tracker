// Holds the connection to the tracker and a queue, so a solve is never lost
// because the tracker was down or the laptop was offline.
// Chrome loads background.js as a service worker; Firefox/Zen loads lib.js before background.js via background.scripts.
if (!globalThis.LCT && typeof importScripts === "function") importScripts("lib.js");

const { ext, shouldRetry } = LCT;
const MAX_QUEUE = 200;
const TIMER_TTL_MS = 2 * 86_400_000;

// The token stays out of reach of anything running on a web page where supported.
if (typeof ext.storage?.local?.setAccessLevel === "function") {
  void Promise.resolve(ext.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" })).catch(() => {});
}

const read = async (key, fallback) => (await ext.storage.local.get(key))[key] ?? fallback;
const write = (values) => ext.storage.local.set(values);

/** Runs tasks one at a time. */
function line() {
  let last = Promise.resolve();
  return (task) => {
    const run = async () => {
      try {
        await last;
      } catch {}
      return task();
    };
    const current = run();
    last = current;
    return current;
  };
}
// Sending can be slow, so saving to the queue has its own line and never waits for it.
const inTurn = line();
const inQueue = line();
const changeQueue = (change) => inQueue(async () => write({ queue: change(await read("queue", [])) }));

/** Returns { status, data }. Status 0 means the tracker couldn't be reached. */
async function call(connection, path, { method = "GET", body } = {}) {
  try {
    const response = await fetch(`${connection.origin}/api/extension/${path}`, {
      method,
      headers: { Authorization: `Bearer ${connection.token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body && JSON.stringify(body),
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json().catch(() => null);
    // Another program may be answering at that address.
    if (response.ok && !data) return { status: 0, data: null };
    if (response.status === 401 && data?.error && (await read("connection"))?.token === connection.token) {
      await write({ connection: { ...connection, revoked: true } });
    }
    return { status: response.status, data };
  } catch {
    return { status: 0, data: null };
  }
}

/** Sends what is waiting, and remembers the tracker's answers. */
async function flush() {
  const connection = await read("connection");
  const answers = new Map();
  if (!connection || connection.revoked) return;
  for (const solve of await read("queue", [])) {
    const { status, data } = await call(connection, "solves", { method: "POST", body: solve });
    if (status === 0 || status === 401) break;
    // A refusal from the tracker says why. Without that, something else answered.
    if (status >= 400 && (shouldRetry(status) || !data?.error)) continue;
    answers.set(solve.submissionId, status < 400 ? { state: "sent", result: data } : { state: "refused", error: data.error });
    await write({ answers: [...(await read("answers", [])), [solve.submissionId, answers.get(solve.submissionId)]].slice(-20) });
    await changeQueue((queue) => queue.filter((s) => s.submissionId !== solve.submissionId));
  }
  if (answers.size > 0) void refresh();
}

/** What the tracker said about one solve, whichever attempt delivered it. */
const answerFor = async (id) => new Map(await read("answers", [])).get(id);

async function refresh() {
  const connection = await read("connection");
  let text = "";
  let data = null;
  if (connection?.revoked) text = "!";
  else if (connection) {
    const answer = await call(connection, "today");
    if (answer.status === 200) {
      data = answer.data;
      const reviews = data.items.filter((i) => i.kind !== "new").length;
      text = reviews ? String(reviews) : "";
    } else if (answer.status === 401) text = "!";
    else return null;
  }
  await ext.action.setBadgeBackgroundColor({ color: "#ffa116" });
  if (typeof ext.action.setBadgeTextColor === "function") {
    await ext.action.setBadgeTextColor({ color: "#111111" });
  }
  await ext.action.setBadgeText({ text });
  return data;
}

async function dropOldTimers() {
  const all = await ext.storage.local.get(null);
  const old = Object.keys(all).filter((key) => key.startsWith("timer:") && Date.now() - all[key].at > TIMER_TTL_MS);
  if (old.length > 0) await ext.storage.local.remove(old);
}

const handlers = {
  loadTimer: ({ slug }) => read(`timer:${slug}`, null),
  saveTimer: ({ slug, timer }) => write({ [`timer:${slug}`]: timer }),
  openOptions: () => ext.runtime.openOptionsPage(),

  solve: async ({ solve }) => {
    if (!(await read("connection"))) return { state: "disconnected" };
    await changeQueue((queue) => [...queue.filter((s) => s.submissionId !== solve.submissionId), solve].slice(-MAX_QUEUE));
    await inTurn(flush);
    return (await answerFor(solve.submissionId)) ?? { state: "queued", revoked: !!(await read("connection"))?.revoked };
  },

  rate: async ({ reviewId, grade }) => {
    const connection = await read("connection");
    if (!connection) return { ok: false, error: "The extension isn't connected to your tracker." };
    const { status, data } = await call(connection, `solves/${encodeURIComponent(reviewId)}`, { method: "PATCH", body: { grade } });
    if (status === 200) return { ok: true, ...data };
    return { ok: false, error: status ? (data?.error ?? "Your tracker didn't accept it.") : "Your tracker can't be reached. Try again in a moment." };
  },

  rateQueued: async ({ submissionId, grade }) => {
    await changeQueue((queue) => queue.map((s) => (s.submissionId === submissionId ? { ...s, grade } : s)));
    await inTurn(flush);
    return (await answerFor(submissionId)) ?? { state: "queued" };
  },
};

// Only the extension's own pages may use these.
const privateHandlers = {
  state: async () => {
    const connection = await read("connection", null);
    return {
      connection: connection && { origin: connection.origin, account: connection.account, revoked: !!connection.revoked },
      waiting: (await read("queue", [])).length,
    };
  },
  today: async () => {
    await inTurn(flush);
    return refresh();
  },
  connect: async ({ origin, token, browser }) => {
    const { status, data } = await call({ origin, token }, "connect", { method: "POST", body: { browser } });
    if (status === 200) {
      const previous = await read("connection");
      // Solves waiting for one account must never end up in another.
      if (previous && (previous.origin !== origin || previous.id !== data.id)) await changeQueue(() => []);
      await write({ connection: { origin, token, id: data.id, account: data.account } });
      void (async () => {
        await inTurn(flush);
        await refresh();
      })();
      return { ok: true };
    }
    if (status === 401) return { ok: false, error: "That code is no longer valid. Make a new one in your tracker's Settings." };
    return { ok: false, error: status ? "The tracker had a problem. Try again." : `Couldn't reach ${origin}. Check that your tracker is running.` };
  },
  disconnect: async () => {
    const connection = await read("connection");
    if (connection && !connection.revoked) await call(connection, "connect", { method: "DELETE" });
    await ext.storage.local.remove(["connection", "queue", "answers"]);
    await refresh();
  },
};

ext.runtime.onMessage.addListener((message, sender, reply) => {
  const own = sender.url?.startsWith(ext.runtime.getURL(""));
  const handler = handlers[message?.type] ?? (own ? privateHandlers[message?.type] : undefined);
  if (!handler) return false;
  (async () => {
    try {
      const value = await handler(message);
      reply(value ?? null);
    } catch {
      reply(null);
    }
  })();
  return true;
});

ext.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") void ext.runtime.openOptionsPage();
});
ext.runtime.onStartup.addListener(() => {
  void (async () => {
    await inTurn(flush);
    await refresh();
  })();
});
void (async () => {
  const existing = await ext.alarms.get("tick");
  if (!existing) ext.alarms.create("tick", { periodInMinutes: 5 });
})();
ext.alarms.onAlarm.addListener(async () => {
  const waiting = (await read("queue", [])).length > 0;
  if (waiting) await inTurn(flush);
  const at = await read("refreshedAt", 0);
  if (Date.now() - at > 30 * 60_000) {
    await write({ refreshedAt: Date.now() });
    await refresh();
    await dropOldTimers();
  }
});
