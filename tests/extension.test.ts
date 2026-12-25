import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";
import "../extension/lib.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a classic script, so it has no types
const LCT = (globalThis as any).LCT;
const TOKEN = "lct_" + "a".repeat(43);
const EXT_DIR = resolve(__dirname, "../extension");

describe("verdict", () => {
  it("waits until judging is finished", () => {
    expect(LCT.verdict({ state: "PENDING" })).toBeNull();
    expect(LCT.verdict({ state: "STARTED" })).toBeNull();
    expect(LCT.verdict({ state: "SUCCESS", ai_state: "PENDING", status_code: 10 })).toBeNull();
  });
  it("accepts a clean pass, with or without the second check", () => {
    expect(LCT.verdict({ state: "SUCCESS", status_code: 10, compare_result: "1111" })).toBe("accepted");
    expect(LCT.verdict({ state: "SUCCESS", ai_state: "SUCCESS", status_code: 10 })).toBe("accepted");
  });
  it("counts an accepted status with a failed case as a failure, as LeetCode does", () => {
    expect(LCT.verdict({ state: "SUCCESS", status_code: 10, compare_result: "1101" })).toBe("failed");
  });
  it("counts wrong answers and timeouts, not compile errors or judge faults", () => {
    for (const code of [11, 12, 13, 14, 15]) expect(LCT.verdict({ state: "SUCCESS", status_code: code })).toBe("failed");
    for (const code of [16, 20, 30]) expect(LCT.verdict({ state: "SUCCESS", status_code: code })).toBe("ignored");
  });
});

describe("timer", () => {
  const now = Date.UTC(2026, 11, 22, 12);
  const on = { now, last: now - 1000, visible: true, lastInput: now };
  it("counts only visible, active time", () => {
    expect(LCT.tick(LCT.newTimer(), on).ms).toBe(1000);
    expect(LCT.tick(LCT.newTimer(), { ...on, visible: false }).ms).toBe(0);
    expect(LCT.tick(LCT.newTimer(), { ...on, lastInput: now - 11 * 60_000 }).ms).toBe(0);
  });
  it("ignores the gap after the computer slept", () => {
    expect(LCT.tick(LCT.newTimer(), { ...on, last: now - 3_600_000 }).ms).toBe(2000);
  });
  it("stops once solved, and starts over for a later attempt", () => {
    const done = { ms: 0, failed: 0, done: true, at: now };
    expect(LCT.tick(done, on).ms).toBe(0);
    expect(LCT.resumeTimer(done, now + 3_600_000).done).toBe(true);
    expect(LCT.resumeTimer(done, now + 7 * 3_600_000)).toEqual(LCT.newTimer());
  });
  it("carries on an unfinished attempt after a reload", () => {
    const open = { ms: 90_000, failed: 2, done: false, at: now };
    expect(LCT.resumeTimer(open, now + 3_600_000)).toEqual(open);
    expect(LCT.minutesOf(open)).toBe(2);
    expect(LCT.minutesOf(LCT.newTimer())).toBeNull();
  });
});

describe("connection code", () => {
  it("reads the address and token", () => {
    expect(LCT.parseCode(` http://localhost:3000#${TOKEN} `)).toEqual({ origin: "http://localhost:3000", token: TOKEN });
    expect(LCT.permissionFor("http://localhost:3000")).toBe("http://localhost/*");
  });
  it("refuses anything else, including unencrypted addresses", () => {
    for (const bad of ["", "hello", TOKEN, "https://a.com", "https://a.com#nope", `http://a.com#${TOKEN}`, `ftp://a.com#${TOKEN}`]) {
      expect(LCT.parseCode(bad)).toBeNull();
    }
  });
});

it("finds the problem in problem and contest addresses", () => {
  expect(LCT.slugFromPath("/problems/two-sum/description/")).toBe("two-sum");
  expect(LCT.slugFromPath("/contest/weekly-1/problems/two-sum/")).toBe("two-sum");
  expect(LCT.slugFromPath("/problemset/")).toBeNull();
});

it("keeps a solve only when trying again could help", () => {
  expect([401, 429, 500, 503].every(LCT.shouldRetry)).toBe(true);
  expect([400, 404, 413].some(LCT.shouldRetry)).toBe(false);
});

describe("Firefox, Zen Browser, and Chromium compatibility", () => {
  it("identifies Zen, Firefox, and Chromium browsers with or without userAgentData", () => {
    expect(
      LCT.browserName({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0 Zen/1.7b",
      })
    ).toBe("Zen Browser on macOS");

    expect(
      LCT.browserName({
        userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:133.0) Gecko/20100101 Firefox/133.0",
      })
    ).toBe("Firefox on macOS");

    expect(
      LCT.browserName({
        userAgent: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
      })
    ).toBe("Firefox on Linux");

    expect(
      LCT.browserName({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        userAgentData: { brands: [{ brand: "Brave" }], platform: "Windows" },
      })
    ).toBe("Brave on Windows");
  });

  it("declares valid cross-browser Manifest V3 fields and existing asset files", () => {
    const manifest = JSON.parse(readFileSync(resolve(EXT_DIR, "manifest.json"), "utf8"));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.browser_specific_settings?.gecko?.id).toBeTruthy();
    expect(Number.parseFloat(manifest.browser_specific_settings.gecko.strict_min_version)).toBeGreaterThanOrEqual(128);
    expect(manifest.background.service_worker).toBe("background.js");
    expect(manifest.background.scripts).toEqual(["lib.js", "background.js"]);

    const files = [
      manifest.action.default_popup,
      manifest.options_ui.page,
      manifest.background.service_worker,
      ...manifest.background.scripts,
      ...Object.values(manifest.icons as Record<string, string>),
      ...manifest.content_scripts.flatMap((c: { js: string[] }) => c.js),
    ];
    for (const rel of new Set(files)) {
      expect(existsSync(resolve(EXT_DIR, rel as string)), String(rel)).toBe(true);
    }
  });

  it("boots background.js cleanly in a Firefox/Zen event page without importScripts or setAccessLevel", async () => {
    let onMessageListener: ((msg: unknown, sender: { url?: string }, reply: (v: unknown) => void) => boolean) | undefined;
    const fakeBrowser = {
      storage: {
        local: {
          // Intentionally omit setAccessLevel to simulate older Gecko builds
          get: vi.fn(async () => ({})),
          set: vi.fn(async () => {}),
          remove: vi.fn(async () => {}),
        },
      },
      action: {
        setBadgeBackgroundColor: vi.fn(async () => {}),
        setBadgeTextColor: vi.fn(async () => {}),
        setBadgeText: vi.fn(async () => {}),
      },
      runtime: {
        getURL: (p: string) => `moz-extension://1234-5678/${p}`,
        openOptionsPage: vi.fn(),
        onMessage: {
          addListener: vi.fn((fn) => {
            onMessageListener = fn;
          }),
        },
        onInstalled: { addListener: vi.fn() },
        onStartup: { addListener: vi.fn() },
      },
      alarms: {
        get: vi.fn(async () => null),
        create: vi.fn(),
        onAlarm: { addListener: vi.fn() },
      },
    };

    const sandbox: Record<string, unknown> = {
      browser: fakeBrowser,
      // importScripts is undefined in Firefox background event pages
      importScripts: undefined,
      fetch: vi.fn(),
      AbortSignal,
      Map,
      Promise,
      Date,
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(readFileSync(resolve(EXT_DIR, "lib.js"), "utf8"), sandbox);
    vm.runInContext(readFileSync(resolve(EXT_DIR, "background.js"), "utf8"), sandbox);

    expect(onMessageListener).toBeTypeOf("function");

    const response = await new Promise((resolveReply) => {
      const handled = onMessageListener!(
        { type: "state" },
        { url: "moz-extension://1234-5678/options.html" },
        resolveReply
      );
      expect(handled).toBe(true);
    });
    expect(response).toEqual({ connection: null, waiting: 0 });
  });
});
