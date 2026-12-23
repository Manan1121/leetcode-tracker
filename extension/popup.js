const $ = (id) => document.getElementById(id);
const { ext } = LCT;
const ask = (message) => ext.runtime.sendMessage(message);
const KIND = { recall: "Quick recall", resolve: "Solve again", new: "New problem" };

const link = (text, href, primary) =>
  Object.assign(document.createElement("a"), { textContent: text, href, target: "_blank", className: primary ? "button primary" : "button" });
const settingsButton = (text, primary) => {
  const btn = Object.assign(document.createElement("button"), { type: "button", textContent: text, className: primary ? "primary" : "" });
  btn.addEventListener("click", () => ext.runtime.openOptionsPage());
  return btn;
};

function item({ kind, slug, title, minutes }, origin) {
  // Recalls happen in the tracker; everything else is solved on LeetCode.
  const href = kind === "recall" ? `${origin}/review?slug=${slug}` : `https://leetcode.com/problems/${slug}/`;
  const a = Object.assign(document.createElement("a"), { href, target: "_blank" });
  const span = (className, textContent) => Object.assign(document.createElement("div"), { className, textContent });
  const text = document.createElement("div");
  text.append(span("title", title), span("soft", KIND[kind]));
  a.append(span("minutes", `${minutes}m`), text);
  const li = document.createElement("li");
  li.append(a);
  return li;
}

async function render() {
  const { connection } = await ask({ type: "state" });
  if (!connection || connection.revoked) {
    $("title").textContent = connection ? "Reconnect your tracker" : "Connect your tracker";
    $("detail").textContent = connection ? "It no longer accepts this browser, so new solves aren't logged." : "Then your solves log themselves, with code, attempts and time.";
    $("actions").replaceChildren(settingsButton("Connect", true));
    return;
  }
  const today = await ask({ type: "today" });
  const { waiting, connection: latest } = await ask({ type: "state" });
  if (latest?.revoked) return render();
  if (waiting > 0) {
    $("waiting").hidden = false;
    $("waiting").textContent = `${LCT.plural(waiting, "solve")} waiting to be sent.`;
  }
  $("actions").replaceChildren(link("Open tracker", `${connection.origin}/today`, true), settingsButton("Connection"));
  if (!today) {
    $("title").textContent = "Your tracker can't be reached";
    $("detail").textContent = "Solves are kept in this browser and sent when it's back.";
    return;
  }
  $("title").textContent = today.items.length ? `${LCT.plural(today.minutes, "minute")} to do today` : "Done for today";
  $("detail").textContent = [
    today.daysLeft === null ? "" : today.daysLeft === 0 ? "Interview today." : `${LCT.plural(today.daysLeft, "day")} to your interview.`,
    today.toRate ? `${LCT.plural(today.toRate, "solve")} to rate.` : "",
  ].join(" ");
  $("items").hidden = today.items.length === 0;
  $("items").replaceChildren(...today.items.slice(0, 6).map((i) => item(i, connection.origin)));
}
void render();
