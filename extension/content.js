// Turns what page.js sees into logged solves, times the work, and shows the card.
(() => {
  const { ext, verdict, slugFromPath, newTimer, resumeTimer, tick, minutesOf, plural } = LCT;
  const SAVE_EVERY_MS = 10_000;
  const MAX_CODE = 50_000;

  /** Null when the extension was updated or removed while this page was open. */
  const ask = async (message) => {
    try {
      return await ext.runtime.sendMessage(message);
    } catch {
      return null;
    }
  };

  // Time spent, kept by the background page so reloading doesn't lose it.
  let slug = null;
  let timer = newTimer();
  let last = Date.now();
  let lastInput = Date.now();
  let lastSave = 0;

  // Only when changed here: another tab may have the same problem open.
  let savedTimer = timer;
  const save = () => {
    lastSave = Date.now();
    if (!slug || timer === savedTimer) return;
    savedTimer = timer;
    void ask({ type: "saveTimer", slug, timer });
  };

  /** Picks up time spent on this problem in another tab. */
  async function catchUp() {
    const at = slug;
    const saved = await ask({ type: "loadTimer", slug: at });
    if (saved && slug === at && saved.at > timer.at) timer = savedTimer = saved;
  }

  async function open(next) {
    save();
    slug = next;
    timer = savedTimer = newTimer();
    if (!next) return;
    const saved = resumeTimer(await ask({ type: "loadTimer", slug: next }), Date.now());
    // Keep the moment that passed while loading.
    if (slug === next) timer = { ...saved, ms: saved.ms + timer.ms, failed: saved.failed + timer.failed, done: timer.done || saved.done, at: Math.max(saved.at, timer.at) };
  }

  setInterval(() => {
    const now = Date.now();
    const current = slugFromPath(location.pathname);
    if (current !== slug) void open(current);
    // A tab can stay open for days, so check here too, not only on load.
    timer = tick(timer.at ? resumeTimer(timer, now) : timer, { now, last, visible: document.visibilityState === "visible", lastInput });
    last = now;
    if (now - lastSave > SAVE_EVERY_MS) save();
  }, 1000);
  void open(slugFromPath(location.pathname));

  const active = () => (lastInput = Date.now());
  for (const type of ["keydown", "pointerdown", "pointermove", "wheel"]) addEventListener(type, active, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return save();
    active();
    if (slug) void catchUp();
  });
  addEventListener("pagehide", save);

  const submitted = new Map();
  const finished = new Set();

  document.addEventListener("lct-message", (event) => {
    let message;
    try {
      message = JSON.parse(event.detail);
    } catch {
      return;
    }
    if (message.type === "submitted") return void submitted.set(message.id, message);
    if (message.type !== "result" || finished.has(message.id)) return;
    const submission = submitted.get(message.id);
    const outcome = verdict(message.result);
    // Results without a submission are from "Run", or from looking at old ones.
    if (!submission || !outcome) return;
    finished.add(message.id);
    submitted.delete(message.id);
    const here = submission.slug === slug;
    if (outcome === "failed" && here && !timer.done) {
      timer = { ...timer, failed: timer.failed + 1, at: Date.now() };
      save();
    }
    if (outcome === "accepted") void accepted(submission, here ? timer : newTimer(), here);
  });

  async function accepted({ id, slug: solved, lang, code }, spent, here) {
    if (here) {
      timer = { ms: 0, failed: 0, done: true, at: Date.now() };
      save();
    }
    const solve = {
      submissionId: id,
      slug: solved,
      language: String(lang ?? ""),
      code: typeof code === "string" && code.length <= MAX_CODE ? code : null,
      failedAttempts: spent.failed,
      minutes: minutesOf(spent),
      solvedAt: new Date().toISOString(),
    };
    const answer = await ask({ type: "solve", solve });
    if (!answer) return;
    if (answer.state === "disconnected") {
      return LCTCard.show({
        title: "This solve wasn't logged",
        lines: ["The extension isn't connected to your tracker yet."],
        link: { text: "Connect your tracker", onClick: () => void ask({ type: "openOptions" }) },
        closeAfter: 15_000,
      });
    }
    if (answer.state === "refused") return LCTCard.show({ title: "This solve wasn't logged", lines: [answer.error] });
    if (answer.state === "queued") return rateLater(solve, answer.revoked);
    if (answer.result.logged) rate(answer.result);
  }

  const facts = (minutes, failed) =>
    [minutes && plural(minutes, "minute"), failed ? plural(failed, "failed attempt") : "First try"].filter(Boolean).join(", ") + ".";

  function rate(result, value = result.confirmed ? result.grade : null, extra = {}) {
    const lines = [facts(result.minutes, result.failedAttempts)];
    lines.push(extra.message ?? (value ? "Already rated. Choose again to change it." : "How did it go?"));
    LCTCard.show({
      title: `${result.title} logged`,
      lines,
      intervals: result.intervals,
      suggested: result.suggested,
      value,
      busy: extra.busy,
      closeAfter: extra.closeAfter,
      onGrade: async (grade) => {
        rate(result, grade, { busy: true, message: "Saving…" });
        const answer = await ask({ type: "rate", reviewId: result.reviewId, grade });
        if (!answer?.ok) return rate(result, value, { message: answer?.error ?? "Reload this page to rate it here, or rate it in your tracker." });
        const day = new Date(`${answer.nextReview}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric" });
        rate(result, grade, { message: `Next review on ${day}.`, closeAfter: 6000 });
      },
    });
  }

  /** The tracker can't be reached. The solve is safe, and can be rated now. */
  function rateLater(solve, revoked, value = null) {
    LCTCard.show({
      title: "Solve saved in this browser",
      lines: [
        revoked ? "Your tracker no longer accepts this browser. Reconnect and it will be sent." : "Your tracker can't be reached. It will be sent when it's back.",
        value ? "Your rating will be sent too." : "How did it go?"],
      value,
      link: revoked ? { text: "Reconnect your tracker", onClick: () => void ask({ type: "openOptions" }) } : undefined,
      closeAfter: value ? 6000 : undefined,
      onGrade: async (grade) => {
        const answer = await ask({ type: "rateQueued", submissionId: solve.submissionId, grade });
        // It may have been sent in the meantime.
        if (answer?.state === "sent") {
          if (answer.result.logged && !answer.result.confirmed) await ask({ type: "rate", reviewId: answer.result.reviewId, grade });
          return rate(answer.result, grade, { message: "Sent to your tracker with your rating.", closeAfter: 6000 });
        }
        if (answer?.state === "queued") rateLater(solve, revoked, grade);
      },
    });
  }
})();
