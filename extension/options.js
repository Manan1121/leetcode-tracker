const $ = (id) => document.getElementById(id);
const { ext } = LCT;
const ask = (message) => ext.runtime.sendMessage(message);

const say = (text, error = false) => {
  $("message").textContent = text;
  $("message").className = error ? "error" : "soft";
};

async function render() {
  const { connection } = await ask({ type: "state" });
  const connected = !!connection && !connection.revoked;
  $("connected").hidden = !connected;
  $("form").hidden = connected;
  if (connected) {
    $("account").textContent = connection.account;
    $("origin").textContent = new URL(connection.origin).host;
    $("origin").href = `${connection.origin}/today`;
  } else if (connection?.revoked) say("Your tracker no longer accepts this browser. Paste a new code to reconnect and send any solves that are waiting.", true);
}

$("form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = LCT.parseCode($("code").value);
  if (!code) return say("That isn't a connection code. Copy the whole code from your tracker's Settings.", true);
  // Browsers only allow this request straight after a user gesture, so nothing may be awaited before it.
  const allowed = await ext.permissions.request({ origins: [LCT.permissionFor(code.origin)] });
  if (!allowed) return say(`The extension needs permission to reach ${new URL(code.origin).host}. Choose Connect again and allow it.`, true);
  $("submit").disabled = true;
  say("Connecting");
  const answer = await ask({ type: "connect", ...code, browser: LCT.browserName() });
  $("submit").disabled = false;
  if (!answer?.ok) return say(answer?.error ?? "Something went wrong. Try again.", true);
  $("code").value = "";
  say("");
  await render();
});

let confirmed = false;
$("disconnect").addEventListener("click", async () => {
  const { waiting } = await ask({ type: "state" });
  if (waiting > 0 && !confirmed) {
    confirmed = true;
    $("unsent").textContent = `${LCT.plural(waiting, "solve")} haven't been sent yet and would be lost. Choose Disconnect again to go ahead.`;
    return;
  }
  confirmed = false;
  $("unsent").textContent = "";
  await ask({ type: "disconnect" });
  await render();
});
void render();
