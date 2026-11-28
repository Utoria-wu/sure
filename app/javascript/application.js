// Configure your import map in config/importmap.rb. Read more: https://github.com/rails/importmap-rails
import "@hotwired/turbo-rails";
import "controllers";
import "services/account_activity_request";
import { application } from "controllers/application";
import HwComboboxController from "controllers/hw_combobox_controller";

// Fix hotwire_combobox race condition: when typing quickly, a slow response for
// an early query (e.g. "A") can overwrite the correct results for the final query
// (e.g. "AAPL"). We abort the previous in-flight request whenever a new one fires,
// so stale Turbo Stream responses never reach the DOM.
HwComboboxController.prototype._filterAsync = async function(inputType) {
  if (this._searchAbortController) {
    this._searchAbortController.abort();
  }
  this._searchAbortController = new AbortController();
  const controller = this._searchAbortController;

  const query = {
    q: this._fullQuery,
    input_type: inputType,
    for_id: this.element.dataset.asyncId,
    callback_id: this._enqueueCallback()
  };

  const url = new URL(this.asyncSrcValue, window.location.origin);
  Object.entries(query).forEach(([k, v]) => {
    if (v != null) url.searchParams.set(k, v);
  });

  try {
    const response = await fetch(url.toString(), {
      headers: {
        "Accept": "text/vnd.turbo-stream.html, text/html, application/xhtml+xml",
        "X-Requested-With": "XMLHttpRequest",
        "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]')?.content
      },
      signal: controller.signal,
      credentials: "same-origin"
    });

    if (response.ok) {
      const stream = await response.text();
      if (!controller.signal.aborted && this._fullQuery === query.q)
        Turbo.renderStreamMessage(stream);
    }
  } catch (e) {
    if (e.name !== "AbortError") throw e;
  }
};

function isTransactionDescription(input) {
  return input instanceof HTMLInputElement &&
    input.dataset.categorySuggestionTarget === "name";
}

const filterAndSelect = HwComboboxController.prototype.filterAndSelect;
HwComboboxController.prototype.filterAndSelect = function (event) {
  if (!isTransactionDescription(event.target)) return filterAndSelect.call(this, event);
  if (event.isComposing) {
    this._lastCommittedDescription = undefined;
    this._searchAbortController?.abort();
    return;
  }
  if (this._lastCommittedDescription === this._fullQuery) return;
  this._lastCommittedDescription = undefined;
  return filterAndSelect.call(this, event);
};

document.addEventListener("compositionend", (event) => {
  const input = event.target;
  if (!isTransactionDescription(input) || !input.value.trim()) return;
  const element = input.closest('[data-controller~="hw-combobox"]');
  const combobox = element && application.getControllerForElementAndIdentifier(element, "hw-combobox");
  if (!combobox) return;

  combobox.prepareToFilter({ key: "ArrowDown" });
  combobox._lastCommittedDescription = input.value;
  combobox._markQueried();
  combobox._filterAsync("insertText");
});

// Fix Back after a frame visit with data-turbo-action (the period picker).
// Turbo promotes it to a page visit that renders nothing, because turbo_rails'
// frame layout has none of the page's data-turbo-track assets, so Turbo never
// records the new URL as rendered. Back to the old URL is then a same-page
// no-op, and navigating away caches this page under the old URL. Record it on
// turbo:load, after the promoted visit has cached the previous page under the
// old URL, and only when a frame on the page now shows that URL: Turbo 8.0.13
// also promotes a frame that loads after the page it was on has gone. Drop
// this once hotwired/turbo#1569 ships.
document.addEventListener("turbo:load", ({ detail: { url } }) => {
  const frames = document.querySelectorAll("turbo-frame[src]");
  const frameShowsUrl = [...frames].some(
    (frame) => new URL(frame.src, document.baseURI).href === url,
  );
  if (frameShowsUrl) {
    Turbo.session.view.lastRenderedLocation = Turbo.session.history.location;
  }
});

Turbo.StreamActions.redirect = function () {
  // Use "replace" to avoid adding form submission to browser history
  Turbo.visit(this.target, { action: "replace" });
};

Turbo.StreamActions.refresh_transaction_activity = function () {
  const url = new URL(this.getAttribute("url"), location.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname) return;

  const frame = document.getElementById(this.target);
  if (!(frame instanceof HTMLElement) || frame.localName !== "turbo-frame") {
    Turbo.visit(url.href, { action: "replace" });
    return;
  }

  if (frame.src === url.href) frame.reload();
  else frame.src = url.href;
};

// Register service worker for PWA offline support
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker')
      .then(registration => {
        console.log('Service Worker registered with scope:', registration.scope);
      })
      .catch(error => {
        console.log('Service Worker registration failed:', error);
      });
  });
}
