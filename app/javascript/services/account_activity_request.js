// Fetch the authorized activity frame while Turbo requests the account page.
// When the HTML is ready, mount it like the activity frame on a direct visit.
let pending;

function discard() {
  if (!pending) return;
  clearTimeout(pending.expiry);
  pending.abort.abort();
  pending = undefined;
}

document.addEventListener("turbo:before-visit", (event) => {
  discard();
  const link = Array.from(document.querySelectorAll("a[data-activity-frame]"))
    .find((element) => element.href === event.detail.url);
  if (!link || event.defaultPrevented) return;

  const url = new URL(link.dataset.activityUrl, location.href);
  if (url.origin !== location.origin) return;
  const frameId = link.dataset.activityFrame;
  const abort = new AbortController();
  const visit = { accountUrl: link.href, url: url.href, frameId, abort };
  pending = visit;
  visit.expiry = setTimeout(discard, 10000);
});

// Protect the header and chart from competition on a single Rails worker.
// Start the list when the main response arrives, while Turbo parses the page.
document.addEventListener("turbo:before-fetch-response", (event) => {
  const visit = pending;
  if (!visit || visit.ready || event.detail.fetchResponse.response.url !== visit.accountUrl) return;
  const { url, frameId, abort } = visit;
  visit.ready = (async () => {
    const response = await fetch(url, {
      credentials: "same-origin",
      headers: { Accept: "text/html, application/xhtml+xml", "Turbo-Frame": frameId },
      signal: abort.signal,
    });
    if (!response.ok || response.redirected) return null;
    const body = new DOMParser().parseFromString(await response.text(), "text/html");
    const frame = body.getElementById(frameId);
    return frame?.localName === "turbo-frame" ? frame : null;
  })().catch(() => null);
});

document.addEventListener("turbo:before-render", (event) => {
  const visit = pending;
  if (!visit?.ready) return;
  const frame = event.detail.newBody.querySelector("#" + CSS.escape(visit.frameId));
  if (frame?.localName !== "turbo-frame" || frame.src !== visit.url &&
      new URL(frame.getAttribute("src") || "", location.href).href !== visit.url) return;
  const src = frame.getAttribute("src");
  frame.removeAttribute("src");
  pending = undefined;
  clearTimeout(visit.expiry);

  // The chart can paint immediately. If the activity response arrives later,
  // the existing fallback link remains available until the frame is replaced.
  const rendered = new Promise((resolve) =>
    document.addEventListener("turbo:render", resolve, { once: true }));
  Promise.all([visit.ready, rendered]).then(([content]) => {
    if (!frame.isConnected || document.getElementById(visit.frameId) !== frame) return;
    if (content) frame.replaceWith(document.adoptNode(content));
    else frame.setAttribute("src", src);
  });
});

document.addEventListener("turbo:submit-start", discard);
window.addEventListener("pagehide", discard);
