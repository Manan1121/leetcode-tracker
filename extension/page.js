// Runs inside LeetCode's page and watches the requests it already makes: your
// submission, and the result. It never changes them and never makes its own.
(() => {
  const SUBMIT = /\/problems\/([a-z0-9-]+)\/submit\/?(?:\?|$)/;
  const RESULT = /\/submissions\/detail\/(\d+)\/(?:v\d+\/)?check\/?(?:\?|$)/;

  const send = (message) => document.dispatchEvent(new CustomEvent("lct-message", { detail: JSON.stringify(message) }));

  function report(url, body, data) {
    // Nothing that goes wrong here may reach LeetCode's own code.
    try {
      const submit = SUBMIT.exec(url);
      if (submit && data?.submission_id) {
        const { lang, typed_code: code } = JSON.parse(body);
        return send({ type: "submitted", id: String(data.submission_id), slug: submit[1], lang, code });
      }
      const result = RESULT.exec(url);
      if (result && data?.state) {
        const { state, ai_state, status_code, compare_result } = data;
        send({ type: "result", id: result[1], result: { state, ai_state, status_code, compare_result } });
      }
    } catch {}
  }

  const watched = (url) => SUBMIT.test(url) || RESULT.test(url);

  const { fetch } = window;
  window.fetch = function (input, init) {
    let url = "";
    let body = "";
    try {
      url = String(input?.url ?? input);
      // A Request's body can be read only once, so copy it before it's sent.
      if (watched(url)) body = init?.body ?? (input instanceof Request ? input.clone().text() : "");
    } catch {}
    const response = fetch.apply(this, arguments);
    if (watched(url)) {
      response
        .then(async (r) => {
          // Copy before anything is awaited: the page reads the original right after this.
          const data = r.clone().json();
          report(url, await body, await data);
        })
        .catch(() => {});
    }
    return response;
  };

  const { open, send: sendXhr } = XMLHttpRequest.prototype;
  const urls = new WeakMap();
  XMLHttpRequest.prototype.open = function (method, url) {
    urls.set(this, String(url));
    return open.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function (body) {
    const url = urls.get(this);
    if (url && watched(url)) {
      this.addEventListener("load", () => {
        try {
          report(url, body, this.responseType === "json" ? this.response : JSON.parse(this.responseText));
        } catch {}
      });
    }
    return sendXhr.apply(this, arguments);
  };
})();
