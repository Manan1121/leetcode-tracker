// Pure logic shared by the extension's parts, and tested in tests/extension.test.ts.
// A classic script, because content scripts can't be modules.
(() => {
  const ext = globalThis.browser ?? globalThis.chrome;
  const ACCEPTED = 10;
  // Wrong answer, memory, output, time, runtime. Not compile errors or LeetCode's own failures.
  const FAILED = [11, 12, 13, 14, 15];

  /** What a result means: "accepted", "failed", "ignored", or null while judging. */
  function verdict(result) {
    if (!result || result.state !== "SUCCESS") return null;
    // Some problems get a second check after the tests pass.
    if (result.ai_state && result.ai_state !== "SUCCESS") return null;
    if (result.status_code === ACCEPTED) {
      // LeetCode reports some failures as accepted with a 0 among the per-test results.
      return String(result.compare_result ?? "").includes("0") ? "failed" : "accepted";
    }
    return FAILED.includes(result.status_code) ? "failed" : "ignored";
  }

  const slugFromPath = (path) => /^\/(?:contest\/[^/]+\/)?problems\/([a-z0-9-]+)/.exec(path)?.[1] ?? null;

  const HOUR = 3_600_000;
  const IDLE_MS = 10 * 60_000;
  const newTimer = () => ({ ms: 0, failed: 0, done: false, at: 0 });

  /** Carries on an earlier attempt, unless it is old enough to be a different one. */
  function resumeTimer(saved, now) {
    if (!saved || now - saved.at > (saved.done ? 6 : 12) * HOUR) return newTimer();
    return saved;
  }

  /** Adds the time since the last tick, but only while someone is really on the problem. */
  function tick(timer, { now, last, visible, lastInput }) {
    if (timer.done || !visible || now - lastInput > IDLE_MS) return timer;
    // A long gap means the computer slept or the tab was frozen.
    return { ...timer, ms: timer.ms + Math.max(0, Math.min(now - last, 2000)), at: now };
  }

  const minutesOf = (timer) => (timer.ms < 1000 ? null : Math.min(600, Math.max(1, Math.round(timer.ms / 60_000))));

  /** A code from Settings is the tracker's address and a token: https://host#lct_... */
  function parseCode(text) {
    let url;
    try {
      url = new URL(text.trim());
    } catch {
      return null;
    }
    const token = url.hash.slice(1);
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    if (!/^lct_[\w-]{20,}$/.test(token)) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null;
    return { origin: url.origin, token };
  }

  /** Match patterns can't include a port, so this covers every port on the host. */
  const permissionFor = (origin) => {
    const { protocol, hostname } = new URL(origin);
    return `${protocol}//${hostname}/*`;
  };

  /** Whether to keep a solve for later after the tracker answered with this status. */
  const shouldRetry = (status) => status === 401 || status === 408 || status === 429 || status >= 500;

  const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

  /** Identifies the browser and OS across Firefox/Zen and Chromium browsers. */
  function browserName(nav = globalThis.navigator) {
    const ua = nav?.userAgent ?? "";
    const brands = nav?.userAgentData?.brands?.map((b) => b.brand) ?? [];
    let browser = ["Brave", "Microsoft Edge", "Opera", "Google Chrome"].find((name) => brands.includes(name));
    if (!browser) {
      if (/\bZen\//i.test(ua) || /\bZenBrowser\b/i.test(ua)) browser = "Zen Browser";
      else if (/\bFirefox\//i.test(ua)) browser = "Firefox";
      else if (/\bEdg\//i.test(ua)) browser = "Microsoft Edge";
      else if (/\bOPR\//i.test(ua)) browser = "Opera";
      else if (/\bChrome\//i.test(ua)) browser = "Google Chrome";
      else if (/\bSafari\//i.test(ua)) browser = "Safari";
      else browser = brands.length > 0 ? "Chromium" : "Browser";
    }
    let os = nav?.userAgentData?.platform || "";
    if (!os) {
      if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
      else if (/Windows/i.test(ua)) os = "Windows";
      else if (/Linux/i.test(ua)) os = "Linux";
      else os = "this computer";
    }
    return `${browser} on ${os}`;
  }

  globalThis.LCT = { ext, verdict, slugFromPath, newTimer, resumeTimer, tick, minutesOf, parseCode, permissionFor, shouldRetry, plural, browserName };
})();
