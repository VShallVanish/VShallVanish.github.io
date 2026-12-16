/* Shared easter eggs: Konami code, typed keywords, URL trigger, stamp clicks,
   404 quips, and vibe mode. Vanilla JS, zero dependencies. */
(function () {
  "use strict";

  var toast = null;
  var toastTimer = 0;
  var hideTimer = 0;
  var vibe = false;

  var QUIPS = [
    "this page is not in the room with us",
    "no cap, this link is cooked",
    "we looked, the tile got lost",
    "bro really got lost",
    "touch grass? nah, try the map"
  ];

  function ensureToast() {
    if (toast) return toast;

    toast = document.createElement("div");
    toast.className = "easter-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.hidden = true;

    var msg = document.createElement("span");
    msg.className = "easter-toast__msg";

    var close = document.createElement("button");
    close.type = "button";
    close.className = "easter-toast__close";
    close.setAttribute("aria-label", "dismiss easter egg");
    close.textContent = "x";
    close.addEventListener("click", hideToast);

    toast.appendChild(msg);
    toast.appendChild(close);
    document.body.appendChild(toast);
    return toast;
  }

  function showToast(text, ms) {
    var el = ensureToast();
    clearTimeout(toastTimer);
    clearTimeout(hideTimer);
    el.querySelector(".easter-toast__msg").textContent = text;
    el.hidden = false;
    window.requestAnimationFrame(function () {
      el.classList.add("is-visible");
    });
    toastTimer = window.setTimeout(hideToast, ms || 2600);
  }

  function hideToast() {
    if (!toast) return;
    toast.classList.remove("is-visible");
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () {
      toast.hidden = true;
    }, 220);
  }

  function setVibe(on, source) {
    if (on === vibe) return;
    vibe = on;
    document.body.classList.toggle("vibe", on);
    if (on) {
      showToast("+1000 aura · locked in" + (source ? " (" + source + ")" : ""), 3000);
    }
  }

  function isTyping(target) {
    if (!target) return false;
    if (target.closest && target.closest("input, textarea, select, [contenteditable='true'], [contenteditable='']")) {
      return true;
    }
    return false;
  }

  var KONAMI = [
    "ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown",
    "ArrowLeft", "ArrowLeft", "ArrowRight", "ArrowRight", "b", "a"
  ];
  var konamiIndex = 0;
  var typedBuffer = "";

  document.addEventListener("keydown", function (event) {
    if (isTyping(event.target)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Escape") {
      hideToast();
      return;
    }
    if (event.key === KONAMI[konamiIndex]) {
      konamiIndex++;
      if (konamiIndex === KONAMI.length) {
        konamiIndex = 0;
        setVibe(true, "konami");
      }
    } else {
      konamiIndex = event.key === KONAMI[0] ? 1 : 0;
    }
  }, true);

  document.addEventListener("keydown", function (event) {
    if (isTyping(event.target)) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key.length !== 1) return;
    typedBuffer = (typedBuffer + event.key.toLowerCase()).slice(-6);
    if (typedBuffer === "aura" || typedBuffer === "cooked" || typedBuffer === "letcook") {
      typedBuffer = "";
      setVibe(true, "keyword");
    }
  }, true);

  var params = new window.URLSearchParams(window.location.search);
  if (params.get("vibe") === "1" || window.location.hash === "#aura" || window.location.hash === "#cooked") {
    setVibe(true, "url");
  }

  var stampCount = 0;
  document.addEventListener("click", function (event) {
    if (!event.target || !event.target.closest) return;
    var stamp = event.target.closest(".window__meta, .tile-card__stamp");
    if (!stamp) return;
    stampCount++;
    if (stampCount >= 5) {
      stampCount = 0;
      setVibe(true, "stamp");
      showToast("caught you. five clicks, no context", 3200);
    }
  }, true);

  var diskCount = 0;
  var heroCanvas = document.querySelector(".atlas--hero canvas");
  if (heroCanvas) {
    heroCanvas.addEventListener("click", function (event) {
      var rect = heroCanvas.getBoundingClientRect();
      var dx = event.clientX - (rect.left + rect.width / 2);
      var dy = event.clientY - (rect.top + rect.height / 2);
      if (dx * dx + dy * dy > 90 * 90) return;
      diskCount++;
      if (diskCount >= 5) {
        diskCount = 0;
        setVibe(true, "disk");
        showToast("bro really clicked the heptagon 5 times", 3200);
      }
    });
  }

  var quip = document.querySelector("[data-404-quip]");
  if (quip) {
    var quipIndex = 0;
    quip.addEventListener("click", function () {
      quipIndex = (quipIndex + 1) % QUIPS.length;
      quip.textContent = QUIPS[quipIndex];
    });
  }

  var eggButton = null;
  var eggPanel = null;

  function ensureEggHints() {
    if (eggButton) return;
    eggButton = document.createElement("button");
    eggButton.type = "button";
    eggButton.className = "egg-hint-toggle";
    eggButton.textContent = "egg hints";
    eggButton.setAttribute("aria-expanded", "false");
    eggButton.setAttribute("aria-controls", "egg-hints-panel");
    eggButton.addEventListener("click", function () {
      if (!eggPanel) return;
      var open = eggPanel.hidden;
      eggPanel.hidden = !open;
      eggButton.setAttribute("aria-expanded", open ? "true" : "false");
    });

    eggPanel = document.createElement("div");
    eggPanel.id = "egg-hints-panel";
    eggPanel.className = "egg-hints";
    eggPanel.hidden = true;
    eggPanel.setAttribute("role", "region");
    eggPanel.setAttribute("aria-label", "Easter egg hints");
    eggPanel.innerHTML =
      "<p><strong>Keyboard:</strong> ↑↑↓↓←→←→BA</p>" +
      "<p><strong>Type:</strong> aura, cooked, or letcook</p>" +
      "<p><strong>Clicks:</strong> the window stamp or the map center, five times</p>" +
      "<p><strong>URL:</strong> /?vibe=1, #aura, or #cooked</p>" +
      "<p><strong>Missing page:</strong> the quip cycles</p>";
    document.body.appendChild(eggPanel);
    document.body.appendChild(eggButton);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensureEggHints);
  } else {
    ensureEggHints();
  }

  document.addEventListener("keydown", function (event) {
    if (!eggPanel || eggPanel.hidden) return;
    if (isTyping(event.target)) return;
    if (event.key === "Escape") {
      eggPanel.hidden = true;
      if (eggButton) eggButton.setAttribute("aria-expanded", "false");
    }
  });

  console.log(
    "%ccaught in 4k inspecting the DOM",
    "font: 700 12px ui-monospace, monospace",
    ": no framework, no build step, just vibes and Möbius transforms. Try the egg hints button, or the old tricks: ↑↑↓↓←→←→BA, type aura or cooked, click the stamp five times, or click the center of the disk five times."
  );
})();