// The card shown on LeetCode after a solve. It lives in a shadow root, so the
// page's styles and its own can't affect each other.
(() => {
  const GRADES = [
    [1, "Again"],
    [2, "Hard"],
    [3, "Good"],
    [4, "Easy"],
  ];
  const CSS = `
    :host { all: initial; }
    .card {
      --surface: #fff; --ink: #111111; --soft: #62625c; --line: #dfdfda; --strong: #85857e; --action: #111111;
      --green: #00786b; --green-wash: #d5f4ef; --amber: #8c5200; --amber-wash: #ffebc7; --red: #b92e35; --red-wash: #fde4e4;
      position: fixed; right: 20px; bottom: 20px; z-index: 2147483000; box-sizing: border-box;
      width: min(360px, calc(100vw - 24px)); padding: 16px; border-radius: 12px; border: 1px solid var(--line);
      background: var(--surface); color: var(--ink); box-shadow: 0 10px 30px rgb(16 24 48 / .2);
      font: 14px/1.45 system-ui, sans-serif;
    }
    .card.dark {
      --surface: #17181b; --ink: #f0f0ee; --soft: #a4a7b0; --line: #33353a; --strong: #74777f; --action: #f0f0ee;
      --green: #3dd6c3; --green-wash: #12352f; --amber: #ffc56b; --amber-wash: #3a2c14; --red: #ff8a8f; --red-wash: #45211f;
    }
    .top { display: flex; align-items: flex-start; gap: 8px; }
    .text { flex: 1; }
    h2 { margin: 0; font-size: 16px; line-height: 1.3; font-weight: 700; }
    p { margin: 4px 0 0; color: var(--soft); }
    .grades { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 18px; }
    button { font: inherit; color: inherit; cursor: pointer; }
    [aria-disabled=true] { cursor: default; opacity: .55; }
    .grade {
      position: relative; padding: 8px 2px; min-height: 54px; border-radius: 8px; border: 1px solid var(--strong);
      background: none; font-weight: 650;
    }
    .grade small { display: block; font-size: 12px; font-weight: 400; color: var(--soft); }
    .grade[data-suggested]::before {
      content: "suggested"; position: absolute; top: -9px; left: 50%; transform: translateX(-50%); padding: 0 5px;
      border-radius: 3px; background: var(--ink); color: var(--surface); font-size: 11px; font-weight: 500; line-height: 16px;
    }
    .g1:is(:hover:not([aria-disabled=true]), [aria-pressed=true]) { border-color: var(--red); background: var(--red-wash); }
    .g2:is(:hover:not([aria-disabled=true]), [aria-pressed=true]) { border-color: var(--amber); background: var(--amber-wash); }
    :is(.g3, .g4):is(:hover:not([aria-disabled=true]), [aria-pressed=true]) { border-color: var(--green); background: var(--green-wash); }
    .close { flex: none; margin: -6px -6px 0 0; width: 32px; height: 32px; border: 0; border-radius: 6px; background: none; font-size: 20px; line-height: 1; color: var(--soft); }
    .close:hover { color: var(--ink); }
    .link { margin-top: 12px; padding: 0; border: 0; background: none; font-weight: 600; color: var(--action); text-decoration: underline; text-underline-offset: 3px; }
    :focus-visible { outline: 2px solid var(--action); outline-offset: 2px; }
  `;

  // Use addEventListener rather than assigning onclick properties so Firefox Xray wrappers never drop handlers.
  const el = (tag, props = {}, ...children) => {
    const { onClick, ...rest } = props;
    const node = Object.assign(document.createElement(tag), rest);
    if (onClick) node.addEventListener("click", onClick);
    node.append(...children.filter(Boolean));
    return node;
  };
  const after = (days) => (days < 31 ? `${days}d` : days < 365 ? `${Math.round(days / 30.4)}mo` : "1y");

  let host = null;
  let timeout = 0;

  function close() {
    clearTimeout(timeout);
    host?.remove();
    host = null;
  }

  function build() {
    const text = el("div", { className: "text" });
    text.setAttribute("role", "status");
    const closeButton = el("button", { className: "close", type: "button", textContent: "×", onClick: close });
    closeButton.dataset.key = "close";
    const card = el("div", { className: "card" }, el("div", { className: "top" }, text, closeButton), el("div", { className: "rest" }));
    card.setAttribute("role", "region");
    card.setAttribute("aria-label", "LeetCode Tracker");
    return card;
  }

  /**
   * @param {{ title: string, lines?: string[], intervals?: Record<number, number>, suggested?: number | null,
   *           value?: number | null, onGrade?: (grade: number) => void, busy?: boolean,
   *           link?: { text: string, onClick: () => void }, closeAfter?: number }} view
   */
  function show(view) {
    const focused = host?.shadowRoot.activeElement?.dataset.key;
    if (!host) {
      host = el("lct-card");
      host.attachShadow({ mode: "open" }).append(el("style", { textContent: CSS }), build());
      // LeetCode has its own keyboard shortcuts.
      for (const type of ["keydown", "keyup", "keypress"]) {
        host.addEventListener(type, (e) => {
          e.stopPropagation();
          if (type === "keydown" && e.key === "Escape") close();
        });
      }
      document.documentElement.append(host);
    }
    clearTimeout(timeout);
    const card = host.shadowRoot.querySelector(".card");
    card.classList.toggle("dark", document.documentElement.classList.contains("dark"));
    const closeButton = card.querySelector(".close");
    closeButton.setAttribute("aria-label", view.onGrade && !view.value ? "Close and rate later" : "Close");
    // The same element every time, so screen readers announce what changes in it.
    card.querySelector(".text").replaceChildren(
      el("h2", { textContent: view.title }),
      ...(view.lines ?? []).filter(Boolean).map((line) => el("p", { textContent: line }))
    );

    let grades = null;
    if (view.onGrade) {
      grades = el("div", { className: "grades" });
      grades.setAttribute("role", "group");
      grades.setAttribute("aria-label", "How did it go?");
      for (const [grade, name] of GRADES) {
        const button = el(
          "button",
          { className: `grade g${grade}`, type: "button", onClick: () => view.busy || view.onGrade(grade) },
          name,
          view.intervals && el("small", { textContent: `in ${after(view.intervals[grade])}` })
        );
        button.dataset.key = `g${grade}`;
        // Not "disabled", which would throw away keyboard focus.
        button.setAttribute("aria-disabled", String(!!view.busy));
        button.setAttribute("aria-pressed", String(view.value === grade));
        if (view.suggested === grade && !view.value) button.dataset.suggested = "";
        grades.append(button);
      }
    }
    const link = view.link && el("button", { className: "link", type: "button", textContent: view.link.text, onClick: view.link.onClick });
    if (link) link.dataset.key = "link";

    card.querySelector(".rest").replaceChildren(...[grades, link].filter(Boolean));
    // Redrawing must not drop someone's keyboard position.
    if (focused) card.querySelector(`[data-key="${focused}"]`)?.focus();
    if (view.closeAfter) {
      timeout = setTimeout(function hide() {
        // Not while it's being read or used.
        if (host?.matches(":hover") || host?.shadowRoot.activeElement) timeout = setTimeout(hide, 2000);
        else close();
      }, view.closeAfter);
    }
  }

  globalThis.LCTCard = { show, close };
})();
