/* Shared easter eggs and the studio: Konami code, typed keywords, URL trigger,
   stamp clicks, 404 quips, vibe mode, plus a persistent DAG quick-jump panel.
   Vanilla JS, zero dependencies. */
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

  function initStudio() {
    if (studioPanel) return;
    studioTrigger = document.createElement("button");
    studioTrigger.type = "button";
    studioTrigger.className = "studio-tab";
    studioTrigger.textContent = "DAG · ⌘K";
    studioTrigger.setAttribute("aria-expanded", "false");
    studioTrigger.setAttribute("aria-controls", "studio-panel");
    studioTrigger.addEventListener("click", function () { toggleStudio(true); });
    document.body.appendChild(studioTrigger);

    studioBackdrop = document.createElement("div");
    studioBackdrop.className = "studio-backdrop";
    studioBackdrop.hidden = true;
    studioBackdrop.addEventListener("click", function () { toggleStudio(false); });

    studioPanel = document.createElement("div");
    studioPanel.className = "studio-panel";
    studioPanel.id = "studio-panel";
    studioPanel.hidden = true;
    studioPanel.setAttribute("role", "dialog");
    studioPanel.setAttribute("aria-modal", "true");
    studioPanel.setAttribute("aria-label", "Site DAG and quick jump");

    var head = document.createElement("div");
    head.className = "studio-head";
    var title = document.createElement("div");
    title.className = "studio-title";
    title.innerHTML = "<strong>DAG / studio</strong><span>pages, entries, and what depends on what</span>";
    var close = document.createElement("button");
    close.type = "button";
    close.className = "studio-close";
    close.textContent = "x";
    close.setAttribute("aria-label", "close studio");
    close.addEventListener("click", function () { toggleStudio(false); });
    head.appendChild(title);
    head.appendChild(close);

    var body = document.createElement("div");
    body.className = "studio-body";

    var graph = document.createElement("div");
    graph.className = "studio-graph";
    renderDagGraph(graph);

    var controls = document.createElement("div");
    controls.className = "studio-controls";
    studioInput = document.createElement("input");
    studioInput.type = "search";
    studioInput.placeholder = "jump to a page or entry…";
    studioInput.setAttribute("aria-label", "Search the site DAG");
    studioInput.addEventListener("input", function () { renderDagResults(studioInput.value); });
    studioInput.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") { event.preventDefault(); moveDagResult(1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); moveDagResult(-1); }
      else if (event.key === "Enter") { event.preventDefault(); activateDagResult(activeDagIndex); }
    });
    var spin = document.createElement("button");
    spin.type = "button";
    spin.className = "pixel-btn studio-spin";
    spin.textContent = "spin the map";
    spin.addEventListener("click", function () { dagSpin(); });
    controls.appendChild(studioInput);
    controls.appendChild(spin);

    studioResults = document.createElement("div");
    studioResults.className = "studio-results";
    studioResults.setAttribute("role", "listbox");
    studioResults.setAttribute("aria-label", "DAG results");
    studioResults.addEventListener("keydown", function (event) {
      if (event.key === "ArrowDown") { event.preventDefault(); moveDagResult(1); }
      else if (event.key === "ArrowUp") { event.preventDefault(); moveDagResult(-1); }
      else if (event.key === "Enter") { event.preventDefault(); activateDagResult(activeDagIndex); }
    });

    body.appendChild(graph);
    body.appendChild(controls);
    body.appendChild(studioResults);

    studioPanel.appendChild(head);
    studioPanel.appendChild(body);

    document.body.appendChild(studioBackdrop);
    document.body.appendChild(studioPanel);

    renderDagResults("");
  }

  function toggleStudio(open) {
    initStudio();
    studioOpen = open;
    studioPanel.hidden = !open;
    studioBackdrop.hidden = !open;
    studioTrigger.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("studio-open", open);
    if (open) {
      studioInput.focus();
      renderDagResults("");
    } else {
      studioTrigger.focus();
    }
  }

  function dagGroup(node) {
    if (node.parent) {
      var p = dagNodeById[node.parent];
      return p ? dagGroup(p) : "work";
    }
    return node.id;
  }

  function renderDagGraph(container) {
    var groups = ["home", "work", "lab", "school", "ideas", "notes", "about", "github"];
    var col = {};
    groups.forEach(function (g, i) { col[g] = i; });

    var rows = {};
    dagNodes.forEach(function (node) {
      var g = dagGroup(node);
      if (!rows[g]) rows[g] = 0;
      node._x = col[g] == null ? 8 : col[g] * 158 + 72;
      node._y = 52 + rows[g] * 58;
      rows[g]++;
    });

    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 1320 940");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Directed graph of site pages, entries, and new projects");

    dagEdges.forEach(function (edge) {
      var a = dagNodeById[edge[0]], b = dagNodeById[edge[1]];
      if (!a || !b) return;
      var line = document.createElementNS("http://www.w3.org/2000/svg", "line");
      line.setAttribute("x1", a._x + 52);
      line.setAttribute("y1", a._y + 17);
      line.setAttribute("x2", b._x + 52);
      line.setAttribute("y2", b._y + 17);
      line.setAttribute("class", "dag-edge");
      svg.appendChild(line);
    });

    dagNodes.forEach(function (node) {
      var g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      var rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", node._x);
      rect.setAttribute("y", node._y);
      rect.setAttribute("width", 104);
      rect.setAttribute("height", 34);
      rect.setAttribute("rx", 9);
      rect.setAttribute("class", "dag-node" + (node.new ? " is-new" : ""));
      g.appendChild(rect);

      var text = document.createElementNS("http://www.w3.org/2000/svg", "text");
      text.setAttribute("x", node._x + 52);
      text.setAttribute("y", node._y + 22);
      text.setAttribute("text-anchor", "middle");
      text.textContent = node.label;
      g.appendChild(text);
      svg.appendChild(g);
    });

    container.appendChild(svg);
  }

  function renderDagResults(query) {
    if (!studioResults) return;
    var q = (query || "").trim().toLowerCase();
    studioResults.innerHTML = "";
    var matches = dagNodes.filter(function (node) {
      return !q || node.label.toLowerCase().indexOf(q) !== -1 || node.href.toLowerCase().indexOf(q) !== -1;
    });
    activeDagIndex = 0;

    if (!matches.length) {
      var empty = document.createElement("p");
      empty.className = "studio-empty";
      empty.textContent = "No match. Try a page, an entry, or “spin the map.”";
      studioResults.appendChild(empty);
      return;
    }

    matches.forEach(function (node, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "studio-result";
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", "false");
      button.dataset.id = node.id;
      var label = document.createElement("span");
      label.className = "studio-result__label";
      label.textContent = node.label;
      var meta = document.createElement("span");
      meta.className = "studio-result__meta";
      meta.textContent = node.href;
      button.appendChild(label);
      button.appendChild(meta);
      button.addEventListener("click", function () { activateDagResult(node.id); });
      studioResults.appendChild(button);
    });
  }

  function dagVisibleResults() {
    return Array.prototype.slice.call(studioResults.querySelectorAll(".studio-result"));
  }

  function moveDagResult(delta) {
    var buttons = dagVisibleResults();
    if (!buttons.length) return;
    buttons[activeDagIndex].classList.remove("is-active");
    buttons[activeDagIndex].setAttribute("aria-selected", "false");
    activeDagIndex = (activeDagIndex + delta + buttons.length) % buttons.length;
    buttons[activeDagIndex].classList.add("is-active");
    buttons[activeDagIndex].setAttribute("aria-selected", "true");
    buttons[activeDagIndex].focus();
  }

  function activateDagResult(value) {
    var buttons = dagVisibleResults();
    if (!buttons.length) return;
    var button = null;
    if (typeof value === "number") {
      button = buttons[value];
    } else {
      button = Array.prototype.find.call(buttons, function (b) { return b.dataset.id === value; });
    }
    if (!button) return;
    var node = dagNodeById[button.dataset.id];
    if (!node) return;
    toggleStudio(false);
    window.location.href = node.href;
  }

  function dagSpin() {
    var candidates = dagNodes.filter(function (node) { return node.href && node.href !== "#"; });
    if (!candidates.length) return;
    var node = candidates[Math.floor(Math.random() * candidates.length)];
    toggleStudio(false);
    showToast("spun the map to " + node.label, 2600);
    window.location.href = node.href;
  }

  var dagNodes = [
    { id: "home", label: "Home", href: "/", parent: null },
    { id: "work", label: "Work", href: "/projects/", parent: "home" },
    { id: "lab", label: "Lab", href: "/research/", parent: "home" },
    { id: "school", label: "School", href: "/projects/#school", parent: "home" },
    { id: "ideas", label: "Ideas", href: "/ideas/", parent: "home" },
    { id: "notes", label: "Notes", href: "/writing/", parent: "home" },
    { id: "about", label: "About", href: "/about/", parent: "home" },
    { id: "github", label: "GitHub", href: "https://github.com/VShallVanish", parent: "home" },
    { id: "phys-sim", label: "phys-sim", href: "/projects/#phys-sim", parent: "work" },
    { id: "sig-vr", label: "SIG-VR", href: "/projects/#sig-vr", parent: "work", new: true },
    { id: "vbrowser", label: "VBrowser", href: "/projects/#vbrowser", parent: "work" },
    { id: "dialogue", label: "Dialogue", href: "/projects/#dialogue", parent: "work" },
    { id: "renderer", label: "Renderer", href: "/projects/#renderer", parent: "work" },
    { id: "translator", label: "Translator", href: "/projects/#translator", parent: "work" },
    { id: "glasses", label: "Glasses", href: "/projects/#glasses-dashboard", parent: "work" },
    { id: "fitness", label: "Fitness", href: "/projects/#fitness-client", parent: "work" },
    { id: "site", label: "This site", href: "/about/#site", parent: "work" },
    { id: "probe", label: "Prob. note", href: "/research/probabilistic-physics-engines.html", parent: "lab" },
    { id: "study-search", label: "Study search", href: "/research/#study-search", parent: "lab" },
    { id: "memory-tool", label: "Memory tool", href: "/research/#memory-tool", parent: "lab" },
    { id: "model-board", label: "Model board", href: "/research/#model-board", parent: "lab" },
    { id: "benchmarks", label: "Benchmarks", href: "/benchmarks/", parent: "lab" },
    { id: "ml-experiments", label: "ML experiments", href: "/research/#ml-experiments", parent: "lab" },
    { id: "terrain", label: "Terrain", href: "/projects/#cs425-terrain", parent: "school" },
    { id: "lighting", label: "Lighting", href: "/projects/#cs425-lighting", parent: "school" },
    { id: "raytracer", label: "Ray tracer", href: "/projects/#cs425-raytracer", parent: "school" },
    { id: "depth", label: "GPU test", href: "/projects/#accelerator", parent: "school" },
    { id: "perception", label: "Perception", href: "https://vshallvanish.github.io/Visualization-Study-1/", parent: "school" },
    { id: "crowd", label: "Crowd", href: "/projects/#crowd", parent: "school" },
    { id: "cs342", label: "CS 342", href: "/projects/#cs342", parent: "school" },
    { id: "cs211", label: "CS 211", href: "/projects/#cs211", parent: "school" },
    { id: "learner", label: "Learner", href: "/ideas/#learner", parent: "ideas" },
    { id: "when", label: "When", href: "/ideas/#memory", parent: "ideas" },
    { id: "replay", label: "Replay", href: "/ideas/#replay", parent: "ideas" },
    { id: "stress", label: "Stress", href: "/ideas/#stress", parent: "ideas" },
    { id: "debugger", label: "Debugger", href: "/ideas/#classroom", parent: "ideas" },
    { id: "splats", label: "Splats", href: "/ideas/#splats", parent: "ideas" },
    { id: "zerocopy", label: "Zero copy", href: "/ideas/#zero-copy", parent: "ideas" },
    { id: "game-pilot", label: "Game pilot", href: "/ideas/#game-pilot", parent: "ideas", new: true },
    { id: "energy", label: "Energy", href: "/writing/#solver-budget", parent: "notes" },
    { id: "sampling", label: "Sampling", href: "/writing/#ensemble-layer", parent: "notes" },
    { id: "webstudy", label: "Web study", href: "/writing/#perception-study", parent: "notes" },
    { id: "map", label: "Map", href: "/writing/#map", parent: "notes" },
    { id: "now", label: "Now", href: "/about/#now", parent: "about" }
  ];

  var dagEdges = [
    ["home", "work"], ["home", "lab"], ["home", "school"], ["home", "ideas"], ["home", "notes"], ["home", "about"], ["home", "github"],
    ["work", "phys-sim"], ["work", "sig-vr"], ["work", "vbrowser"], ["work", "dialogue"], ["work", "renderer"], ["work", "translator"], ["work", "glasses"], ["work", "fitness"], ["work", "site"],
    ["lab", "probe"], ["lab", "study-search"], ["lab", "memory-tool"], ["lab", "model-board"], ["lab", "benchmarks"], ["lab", "ml-experiments"],
    ["school", "terrain"], ["school", "lighting"], ["school", "raytracer"], ["school", "depth"], ["school", "perception"], ["school", "crowd"], ["school", "cs342"], ["school", "cs211"],
    ["ideas", "learner"], ["ideas", "when"], ["ideas", "replay"], ["ideas", "stress"], ["ideas", "debugger"], ["ideas", "splats"], ["ideas", "zerocopy"], ["ideas", "game-pilot"],
    ["notes", "energy"], ["notes", "sampling"], ["notes", "webstudy"], ["notes", "map"],
    ["about", "now"]
  ];

  var dagNodeById = {};
  dagNodes.forEach(function (node) { dagNodeById[node.id] = node; });

  var studioPanel = null, studioBackdrop = null, studioTrigger = null;
  var studioInput = null, studioResults = null, studioOpen = false;
  var activeDagIndex = 0;

  initStudio();

  document.addEventListener("keydown", function (event) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      toggleStudio(!studioOpen);
    } else if (event.key === "Escape" && studioOpen) {
      toggleStudio(false);
    }
  });

  console.log(
    "%ccaught in 4k inspecting the DOM",
    "font: 700 12px ui-monospace, monospace",
    ": no framework, no build step, just vibes and Möbius transforms. Try ↑↑↓↓←→←→BA, type aura or cooked, click the stamp five times, or click the center of the disk five times."
  );
})();