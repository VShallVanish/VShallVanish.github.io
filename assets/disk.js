/* Poincare disk site atlas. Vanilla JS, zero dependencies.
   Geometry: {7,3} hyperbolic tiling, Mobius view, geodesic edges, Klein hit tests,
   ordered dither, drag/wheel/keyboard panning, and tile descriptions. */
(function () {
  "use strict";

  var TAU = Math.PI * 2;
  var MAX_PAN_R = 0.88;
  var XR = 0.985;
  var ZMIN = 0.72, ZMAX = 2.6;

  function cAdd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cSub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cMul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cConj(a) { return [a[0], -a[1]]; }
  function cDiv(a, b) {
    var d = b[0] * b[0] + b[1] * b[1];
    return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
  }
  function cAbs(z) { return Math.hypot(z[0], z[1]); }
  function polar(r, deg) { var t = deg * Math.PI / 180; return [r * Math.cos(t), r * Math.sin(t)]; }

  function toKlein(z) {
    var d = 1 + z[0] * z[0] + z[1] * z[1];
    return [2 * z[0] / d, 2 * z[1] / d];
  }

  function view(z, a) {
    var az = cMul(cConj(a), z);
    return cDiv(cSub(z, a), [1 - az[0], -az[1]]);
  }
  function invView(w, a) {
    var aw = cMul(cConj(a), w);
    return cDiv(cAdd(w, a), [1 + aw[0], aw[1]]);
  }
  function hdist(a) { return 2 * Math.atanh(Math.min(cAbs(a), 0.999999)); }

  /* Solve view(p, a) = w for a. This is the exact "grab the tile" drag rule. */
  function centerFor(p, w) {
    var b = cSub(p, w), q = cMul(p, w);
    var num = cAdd(b, cMul(q, cConj(b)));
    var den = 1 - (q[0] * q[0] + q[1] * q[1]);
    if (den < 1e-6) return null;
    return [num[0] / den, num[1] / den];
  }
  function clampA(a) {
    var r = cAbs(a);
    if (r > MAX_PAN_R) { var s = MAX_PAN_R / r; return [a[0] * s, a[1] * s]; }
    return a;
  }
  function clampW(w) {
    var r = cAbs(w);
    if (r > XR) { var s = XR / r; return [w[0] * s, w[1] * s]; }
    return w;
  }

  /* -------- hyperbolic tiling {n,k} -------- */
  function acosh(x) { return Math.log(x + Math.sqrt(x * x - 1)); }

  function edgeCircle(a, b) {
    var det = 4 * (a[0] * b[1] - b[0] * a[1]);
    if (Math.abs(det) < 1e-12) return null;
    var ra = 1 + a[0] * a[0] + a[1] * a[1];
    var rb = 1 + b[0] * b[0] + b[1] * b[1];
    var cx = (2 * (ra * b[1] - rb * a[1])) / det;
    var cy = (2 * (a[0] * rb - b[0] * ra)) / det;
    return { c: [cx, cy], r2: cx * cx + cy * cy - 1 };
  }

  function reflect(p, a, b) {
    var cir = edgeCircle(a, b);
    if (!cir) {
      var th = Math.atan2(a[1], a[0]);
      var cs = Math.cos(2 * th), sn = Math.sin(2 * th);
      return [cs * p[0] + sn * p[1], sn * p[0] - cs * p[1]];
    }
    var q = [p[0] - cir.c[0], p[1] - cir.c[1]];
    var d = q[0] * q[0] + q[1] * q[1];
    if (d < 1e-14) return p;
    return [cir.c[0] + cir.r2 * q[0] / d, cir.c[1] + cir.r2 * q[1] / d];
  }

  function buildTiling(n, k, depth) {
    var A = Math.PI / n, B = Math.PI / k;
    var coshA = Math.cos(A) / Math.sin(B);
    var coshB = Math.cos(B) / Math.sin(A);
    var rv = Math.tanh(acosh(coshA * coshB) / 2);
    var base = [];
    for (var j = 0; j < n; j++) base.push(polar(rv, 360 * j / n));
    var tiles = [{ verts: base, level: 0, center: [0, 0], idx: 0, parent: -1 }];
    var seen = { "0,0": true };
    for (var qi = 0; qi < tiles.length; qi++) {
      var t = tiles[qi];
      if (t.level >= depth) continue;
      for (var e = 0; e < n; e++) {
        var va = t.verts[e], vb = t.verts[(e + 1) % n];
        var nc = reflect(t.center, va, vb);
        var key = Math.round(nc[0] * 1e4) + "," + Math.round(nc[1] * 1e4);
        if (seen[key]) continue;
        seen[key] = true;
        var nv = [];
        for (var m = 0; m < n; m++) nv.push(reflect(t.verts[m], va, vb));
        tiles.push({ verts: nv, level: t.level + 1, center: nc, idx: tiles.length, parent: qi });
      }
    }
    for (var i = 0; i < tiles.length; i++) tiles[i].kverts = tiles[i].verts.map(toKlein);
    return tiles;
  }

  function geoPoints(p, q) {
    var det = 4 * (p[0] * q[1] - q[0] * p[1]);
    if (Math.abs(det) < 1e-12) return [p, q];
    var cir = edgeCircle(p, q);
    var R = Math.sqrt(Math.max(cir.r2, 0));
    var a1 = Math.atan2(p[1] - cir.c[1], p[0] - cir.c[0]);
    var a2 = Math.atan2(q[1] - cir.c[1], q[0] - cir.c[0]);
    var d = a2 - a1;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    var mid = a1 + d / 2;
    var mx = cir.c[0] + R * Math.cos(mid), my = cir.c[1] + R * Math.sin(mid);
    if (mx * mx + my * my > 1) d -= (d > 0 ? TAU : -TAU);
    var out = [];
    for (var i = 0; i <= 10; i++) {
      var ang = a1 + d * i / 10;
      out.push([cir.c[0] + R * Math.cos(ang), cir.c[1] + R * Math.sin(ang)]);
    }
    return out;
  }

  /* -------- the map: one node per tile -------- */
  var NODES = [
    { id: "home", kind: "start", group: "home", label: "HOME", title: "V", href: "/", parent: null,
      tint: "#ffd6e2", status: "start",
      blurb: "I'm Vansh. This is a map of things I have made, am making, and would like to try. Drag to pan, scroll to zoom, or click a tile to open it." },

    { id: "work", kind: "district", group: "work", label: "WORK", title: "Work", href: "/projects/", parent: "home",
      tint: "#9fe3cd", status: "projects",
      blurb: "Projects I have built and smaller experiments." },
    { id: "lab", kind: "district", group: "lab", label: "LAB", title: "Lab", href: "/research/", parent: "home",
      tint: "#c9b8ff", status: "tools",
      blurb: "Experiments and tools that started as questions." },
    { id: "school", kind: "district", group: "school", label: "SCHOOL", title: "School", href: "/projects/#school", parent: "home",
      tint: "#ffd08a", status: "coursework",
      blurb: "Course projects and assignments." },
    { id: "ideas", kind: "district", group: "ideas", label: "IDEAS", title: "Ideas", href: "/ideas/", parent: "home",
      tint: "#ffb3c7", status: "ideas",
      blurb: "Things I would like to try. None are finished." },
    { id: "notes", kind: "district", group: "notes", label: "NOTES", title: "Notes", href: "/writing/", parent: "home",
      tint: "#a9d6f5", status: "notes",
      blurb: "Things I noticed while making other things." },
    { id: "about", kind: "district", group: "about", label: "ABOUT", title: "About", href: "/about/", parent: "home",
      tint: "#f3e2a0", status: "about",
      blurb: "A little about me, and how to reach me." },
    { id: "github", kind: "district", group: "github", label: "GITHUB", title: "GitHub", href: "https://github.com/VShallVanish", parent: "home",
      tint: "#c8bfe0", status: "GitHub",
      blurb: "The rest of my code, older bits, and smaller projects." },

    { id: "phys-sim", group: "work", label: "PHYS-SIM", short: "PHYS", title: "phys-sim", href: "/projects/#phys-sim", parent: "work",
      tint: "#9fe3cd", status: "Rust engine",
      blurb: "I'm writing a physics engine in Rust. Balls roll down a ramp and bump into things, and every run is compared with the last one to check that it behaves the same way." },
    { id: "vbrowser", group: "work", label: "BROWSER", title: "VBrowser", href: "https://github.com/VShallVanish/VBrowser", parent: "work",
      tint: "#a9d6f5", status: "CS 398 · fall 2024",
      blurb: "I built a text-mode web browser in Python while working through a book. It fetches pages over raw sockets, parses HTML, and lays out text with simple styles. It does not draw images or apply CSS yet." },
    { id: "dialogue", group: "work", label: "DIALOGUE", title: "Pedestrian dialogue prototype", href: "/projects/#dialogue", parent: "work",
      tint: "#c9b8ff", status: "prototype",
      blurb: "A small experiment: local language models give background characters in a game something to say while the game itself keeps moving smoothly." },
    { id: "renderer", group: "work", label: "RENDERER", title: "Metal renderer experiment", href: "/projects/#renderer", parent: "work",
      tint: "#ffd6e2", status: "prototype",
      blurb: "A small graphics experiment where I tried two ways of making a low-resolution picture look bigger on a Mac." },
    { id: "translator", group: "work", label: "TRANSLATOR", title: "C to Rust translation tool", href: "/projects/#translator", parent: "work",
      tint: "#ffd08a", status: "CS 487 · fall 2026",
      blurb: "A tool that rewrites small programs from one language into another, then asks a proof checker whether the rewrite really means the same thing." },
    { id: "glasses", group: "work", label: "GLASSES", short: "HUD", title: "Smart glasses model dashboard", href: "/projects/#glasses-dashboard", parent: "work",
      tint: "#b7e6f5", status: "local tool",
      blurb: "A compact page for comparing AI models on my laptop, shaped to fit the tiny corner of a pair of smart glasses." },
    { id: "fitness", group: "work", label: "FITNESS", title: "Fitness API client", href: "/projects/#fitness-client", parent: "work",
      tint: "#9fe3cd", status: "API client",
      blurb: "A small program that reads my fitness data through an API. It can look at the numbers, but it is not allowed to change anything." },
    { id: "site", group: "work", label: "THIS SITE", short: "SITE", title: "Personal site", href: "/about/#site", parent: "work",
      tint: "#ffb3c7", status: "static site",
      blurb: "This page is a map drawn inside a Poincare disk, a circle that behaves like a strange curved world. Every tile is clickable, and I drew the pixel art myself." },

    { id: "sig-vr", group: "work", label: "SIG-VR", short: "SIG", title: "SIG-VR", href: "/projects/#sig-vr", parent: "work",
      tint: "#ffb3c7", status: "ongoing",
      blurb: "I founded the ACM @ UIC Special Interest Group in VR, and I'm still leading an ongoing Unity / Meta Building Blocks spell-casting project." },

    { id: "probe", group: "lab", label: "PROB. NOTE", short: "PROB", title: "When a program should say 'maybe'", href: "/research/probabilistic-physics-engines.html", parent: "lab",
      tint: "#c9b8ff", status: "note",
      blurb: "A short note asking what it means for a physics program to give a range of likely answers instead of pretending it knows one exact number." },
    { id: "study-search", group: "lab", label: "STUDY SEARCH", short: "SEARCH", title: "A search tool for my notes", href: "/research/#study-search", parent: "lab",
      tint: "#a9d6f5", status: "notes",
      blurb: "A local search tool for books and class notes that shows exactly where each answer came from. I paused it while I rethink the pieces." },
    { id: "memory-tool", group: "lab", label: "MEMORY", title: "Local memory tool", href: "/research/#memory-tool", parent: "lab",
      tint: "#f3e2a0", status: "local tool",
      blurb: "A plugin that lets my local tools remember what happened last week. Everything stays on this laptop." },
    { id: "model-board", group: "lab", label: "MODEL BOARD", short: "MODELS", title: "Local model leaderboard", href: "/research/#model-board", parent: "lab",
      tint: "#9fe3cd", status: "benchmark",
      blurb: "A small scoreboard for AI models running on my laptop, with short, fair test runs instead of giant numbers." },
    { id: "benchmarks", group: "lab", label: "BENCHMARKS", short: "TOK/S", title: "Local benchmarks", href: "/benchmarks/", parent: "lab",
      tint: "#b7e6f5", status: "serving engines", sprite: "benchmarks",
      blurb: "I keep the raw runs from the models I test on this laptop: engines, quantizations, speed, memory, and the cases that did not go the way I hoped." },
    { id: "ml-experiments", group: "lab", label: "ML LAB", short: "ML", title: "ML experiments", href: "/research/#ml-experiments", parent: "lab",
      tint: "#ffd6e2", status: "small studies", sprite: "experiments",
      blurb: "I run small studies on local models: how quantization changes their mistakes, what survives repeated passes, and which setup I checked and found would not work." },

    { id: "terrain", group: "school", label: "HEIGHT MAP", short: "TERRAIN", title: "From a picture to a landscape", href: "/projects/#cs425-terrain", parent: "school",
      tint: "#9fe3cd", status: "CS 425", sprite: "terrain",
      blurb: "I turned a flat grayscale picture into a 3D landscape. Darker pixels became lower ground and brighter pixels became hills, and I can move the camera around it." },
    { id: "lighting", group: "school", label: "LIGHTING", short: "LIGHT", title: "How light makes a shape look round", href: "/projects/#cs425-lighting", parent: "school",
      tint: "#ffd08a", status: "CS 425", sprite: "lighting",
      blurb: "I gave the landscape a sun and a spotlight, then worked out the brightness of every pixel so hills and valleys look solid instead of flat." },
    { id: "raytracer", group: "school", label: "RAY TRACER", short: "RAYS", title: "A light-bouncing picture maker", href: "/projects/#cs425-raytracer", parent: "school",
      tint: "#c9b8ff", status: "CS 425", sprite: "raytracer",
      blurb: "I wrote a small program that shoots pretend beams of light from the camera, bounces them off spheres and a floor, and draws real shadows and reflections." },
    { id: "depth", group: "school", label: "GPU TEST", title: "GPU repetition experiment", href: "/projects/#accelerator", parent: "school",
      tint: "#ffd08a", status: "CS 594",
      blurb: "A class project about a simple question: at what point does asking a GPU to repeat the same job stop saving time?" },
    { id: "perception", group: "school", label: "PERCEPTION", short: "PERCEP", title: "Which charts are easiest to read?", href: "https://vshallvanish.github.io/Visualization-Study-1/", parent: "school",
      tint: "#ffd6e2", status: "CS 526 · spring 2026",
      blurb: "A study where people compared highlighted numbers on tilted charts, to see which chart shapes are easiest for the eye to follow." },
    { id: "crowd", group: "school", label: "CROWD", title: "Crowd density prototype", href: "/projects/#crowd", parent: "school",
      tint: "#b7e6f5", status: "CS 494 · spring 2026",
      blurb: "An early prototype that tries to show how busy a street is through augmented-reality glasses." },
    { id: "cs342", group: "school", label: "CS 342", title: "Two Java client-server programs", href: "/projects/#cs342", parent: "school",
      tint: "#c9b8ff", status: "CS 342 · spring 2024",
      blurb: "Two class projects where two programs talk to each other over a network. A good excuse to learn what a socket actually does." },
    { id: "cs211", group: "school", label: "CS 211", title: "An early C project", href: "/projects/#cs211", parent: "school",
      tint: "#9fe3cd", status: "CS 211 · fall 2023",
      blurb: "One of my first C projects. I remember pointers being a lot of work." },

    { id: "learner", group: "ideas", label: "LEARNER", title: "A tutor with receipts", href: "/ideas/#learner", parent: "ideas",
      tint: "#ffb3c7", status: "idea",
      blurb: "A tutor that shows its receipts: what it thinks I know, why it thinks so, and what changed my mind. I would like to build the smallest working version." },
    { id: "when", group: "ideas", label: "WHEN", title: "A memory that remembers when", href: "/ideas/#memory", parent: "ideas",
      tint: "#c9b8ff", status: "idea",
      blurb: "A memory that records when I learned something, so it can tell what I believed then from what I know now." },
    { id: "replay", group: "ideas", label: "REPLAY", title: "The same answer on every chip", href: "/ideas/#replay", parent: "ideas",
      tint: "#a9d6f5", status: "idea",
      blurb: "A question I want to test: can the same simulation produce the exact same result on every kind of computer chip?" },
    { id: "stress", group: "ideas", label: "STRESS", title: "A physics toy that breaks in public", href: "/ideas/#stress", parent: "ideas",
      tint: "#ffd08a", status: "idea",
      blurb: "A physics toy that lets a simulation fail visibly instead of hiding errors in an average." },
    { id: "debugger", group: "ideas", label: "DEBUGGER", title: "A classroom physics debugger", href: "/ideas/#classroom", parent: "ideas",
      tint: "#9fe3cd", status: "idea",
      blurb: "A simple debugging tool for physics students, small enough to use during a class." },
    { id: "splats", group: "ideas", label: "SPLATS", title: "Drawing 3D blobs on a tiny board", href: "/ideas/#splats", parent: "ideas",
      tint: "#ffd6e2", status: "idea",
      blurb: "A test of whether a tiny Jetson board can draw a 3D scene made of fuzzy blobs fast enough to feel solid." },
    { id: "zerocopy", group: "ideas", label: "ZERO COPY", short: "ZERO", title: "Pictures without extra copies", href: "/ideas/#zero-copy", parent: "ideas",
      tint: "#b7e6f5", status: "idea",
      blurb: "An experiment about sending pictures between linked Unreal Engine computers without making an extra copy first." },

    { id: "game-pilot", group: "ideas", label: "GAME PILOT", short: "PILOT", title: "A pilot that can play anything", href: "/ideas/#game-pilot", parent: "ideas",
      tint: "#ffd08a", status: "idea",
      blurb: "A local model that watches a game through whatever surfaces it can reach and decides what to press next, with one adapter per platform." },

    { id: "energy", group: "notes", label: "ENERGY", title: "What the solver's flag hides", href: "/writing/#solver-budget", parent: "notes",
      tint: "#a9d6f5", status: "note",
      blurb: "What a physics solver's 'done' flag does not tell you about the energy it quietly adds to a scene." },
    { id: "sampling", group: "notes", label: "SAMPLING", title: "Picking an uncertain number once", href: "/writing/#ensemble-layer", parent: "notes",
      tint: "#9fe3cd", status: "note",
      blurb: "Why I pick an uncertain number once at the start of a simulation run instead of changing it at every step." },
    { id: "webstudy", group: "notes", label: "WEB STUDY", short: "WEB", title: "Running a study in a browser", href: "/writing/#perception-study", parent: "notes",
      tint: "#ffd08a", status: "note",
      blurb: "What I learned from putting a chart-reading experiment in a web browser and asking real people to try it." },
    { id: "map", group: "notes", label: "MAP", title: "A homepage inside a disk", href: "/writing/#map", parent: "notes",
      tint: "#c9b8ff", status: "note",
      blurb: "How this homepage ended up living inside a Poincare disk." },

    { id: "now", group: "about", label: "NOW", title: "What I'm up to", href: "/about/#now", parent: "about",
      tint: "#f3e2a0", status: "current",
      blurb: "Right now I am working on my physics engine, my classes, and getting large AI models to run well on my laptop." }
  ];

  function inPoly(p, verts) {
    var inside = false;
    for (var i = 0, j = verts.length - 1; i < verts.length; j = i++) {
      var xi = verts[i][0], yi = verts[i][1], xj = verts[j][0], yj = verts[j][1];
      if (((yi > p[1]) !== (yj > p[1])) &&
          (p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }

  function angleDeg(z) { return ((Math.atan2(z[1], z[0]) * 180 / Math.PI) + 360) % 360; }

  function layoutNodes(tiles) {
    var map = {};
    for (var i = 0; i < NODES.length; i++) { map[NODES[i].id] = NODES[i]; NODES[i].pos = [0, 0]; NODES[i].tile = 0; }
    var kidsOf = {};
    for (var t = 0; t < tiles.length; t++) {
      var par = tiles[t].parent;
      if (par >= 0) { if (!kidsOf[par]) kidsOf[par] = []; kidsOf[par].push(tiles[t].idx); }
    }
    var lvl1 = tiles.filter(function (x) { return x.level === 1; }).sort(function (a, b) { return angleDeg(a.center) - angleDeg(b.center); });
    var groups = ["work", "lab", "school", "ideas", "notes", "about", "github"];
    for (var g = 0; g < groups.length && g < lvl1.length; g++) {
      var gn = map[groups[g]];
      gn.tile = lvl1[g].idx;
      gn.pos = lvl1[g].center.slice();
    }
    function descendants(root) {
      var out = [], queue = (kidsOf[root] || []).slice();
      while (queue.length) {
        var ti = queue.shift(), tt = tiles[ti];
        if (tt.level > 3) continue;
        out.push(tt);
        var cs = kidsOf[ti] || [];
        for (var c = 0; c < cs.length; c++) queue.push(cs[c]);
      }
      return out;
    }
    function spread(children, slots) {
      var used = 0;
      for (var k = 0; k < children.length; k++) {
        var idx = slots.length === 1 ? 0 : Math.floor((k * slots.length) / children.length);
        if (idx >= slots.length) idx = slots.length - 1;
        var st = slots[idx];
        children[k].tile = st.idx;
        children[k].pos = st.center.slice();
      }
    }
    for (var g2 = 0; g2 < groups.length; g2++) {
      var dist = map[groups[g2]];
      var kids = NODES.filter(function (n) { return n.parent === groups[g2]; });
      if (!kids.length) continue;
      var desc = descendants(dist.tile);
      var direct = desc.filter(function (x) { return x.level === 2; }).sort(function (a, b) { return angleDeg(a.center) - angleDeg(b.center); });
      var deep = desc.filter(function (x) { return x.level === 3; }).sort(function (a, b) { return angleDeg(a.center) - angleDeg(b.center); });
      if (kids.length <= direct.length) {
        spread(kids, direct);
      } else {
        spread(kids.slice(0, direct.length), direct);
        spread(kids.slice(direct.length), deep);
      }
    }
  }

  /* -------- pastel palette, dithering, pixel sprites -------- */
  var PALETTE = [
    [255, 249, 240], [255, 244, 228], [252, 237, 220], [246, 227, 200],
    [205, 240, 225], [180, 226, 206], [251, 208, 222], [245, 178, 200],
    [218, 204, 255], [197, 180, 243], [255, 223, 170], [248, 208, 126],
    [169, 214, 245], [255, 255, 255], [255, 255, 255],
    [246, 230, 173], [200, 191, 225], [191, 230, 245],
    [58, 42, 80], [86, 65, 110], [116, 92, 140], [158, 134, 180],
    [232, 102, 141], [48, 157, 131], [123, 102, 201], [196, 138, 63]
  ];
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  var SPREAD = 24;
  var Q = (function () {
    var lut = new Uint8Array(32768);
    var pal32 = new Uint32Array(PALETTE.length);
    for (var i = 0; i < PALETTE.length; i++) {
      var p = PALETTE[i];
      pal32[i] = (255 << 24) | (p[2] << 16) | (p[1] << 8) | p[0];
    }
    for (var r = 0; r < 32; r++) for (var g = 0; g < 32; g++) for (var b = 0; b < 32; b++) {
      var rr = r * 8 + 4, gg = g * 8 + 4, bb = b * 8 + 4, best = 0, bd = 1e9;
      for (var k = 0; k < PALETTE.length; k++) {
        var dr = rr - PALETTE[k][0], dg = gg - PALETTE[k][1], db = bb - PALETTE[k][2];
        var dd = dr * dr + dg * dg + db * db;
        if (dd < bd) { bd = dd; best = k; }
      }
      lut[(r << 10) | (g << 5) | b] = best;
    }
    return { lut: lut, pal32: pal32 };
  })();

  var TINTS = ["#f9e4b7", "#cdf0e0", "#e0d4ff", "#ffd8cf", "#cfe8fb", "#ffe9bd", "#d8d0ef"];
  var INK = "#3a2a50";
  var LINK = "#e8668d";
  var SPR_COL = { K: INK, W: "#ffffff" };

  var ARTS = {
    home: [
      "...KKK...", "..KBBK...", ".KBBWBK..", "KBBBWWBK.", "KABBBBBAK",
      ".KABBAK..", "..KAABK..", "...KAK...", "....K...."
    ],
    work: [
      ".KKKKKKK.", "KBBBBBBBK", "KBBKWKBBK", "KBBBBBBBK", "KKKKKKKKK",
      "KAAAAAAAK", "KAAWAWAAK", "KAAAAAAAK", ".KKKKKKK."
    ],
    lab: [
      "...KKK...", "..KAAK...", "..KAAK...", ".KAAAAK..", ".KAAAAK..",
      "KAAABAAAK", "KABWWBAAK", "KAABBBAAK", ".KKKKKKK."
    ],
    school: [
      ".KKKKKKK.", "KBBBBBBBK", "KBWBBBBBK", "KBBBBBBBK", "KKKKKKKKK",
      "KAAAAAAAK", "KAAWAAAAK", "KAAAAAAAK", ".KKKKKKK."
    ],
    ideas: [
      "....K....", "...KBK...", "...KBK...", "KKKBABKKK", ".KKBABKK.",
      "..KBABK..", "...KBK...", "..KBBK...", "...K.K..."
    ],
    notes: [
      ".KKKKKKK.", "KAAAAAAAK", "KAWAAAAAK", "KAAKAAAAK", "KAAKKKAAK",
      "KAAAAAAAK", "KAAAAAAAK", "KBBBBBBBK", ".KKKKKKK."
    ],
    about: [
      "..KKKKK..", ".KBBBBBK.", "KBBBBBBBK", "KBWBBBWBK", "KBBBBBBBK",
      "KBBKKKBBK", "KBBBKBBBK", ".KBBBBBK.", "..KKKKK.."
    ],
    github: [
      ".KKKKKKK.", "KBBBBBBBK", "KBKKKBBBK", "KBK.KBBBK", "KBKKKBBBK",
      "KBBBBBBBK", "KBKKKKKBK", "KBBBBBBBK", ".KKKKKKK."
    ],
    terrain: [
      "....W....", "...KKK...", "..KBBBK..", ".KBBAAAK.", "KBBAAAAAK",
      "KAAAAAAAK", "KABBBBAAK", "KBBBBBBBK", ".KKKKKKK."
    ],
    lighting: [
      "...KKK...", "..KBBWK..", ".KBBWBBK.", "..KBBWK..", "...KKK...",
      "....K....", "...KAK...", "..KAAAK..", ".KKKKKKK."
    ],
    raytracer: [
      "..KKKKK..", ".KBBBBBK.", "KBWBBBWK.", "KBWBBBBK.", "KBBBBBBK.",
      "KABBBBAK.", ".KBAABK..", "..KKKK...", "....K...."
    ],
    benchmarks: [
      "..KKKKK..", ".KBBBBBK.", "KBBBBWBBK", "KBBWAAWBK", "KBBAAAAAK",
      "KBBBBBBBK", ".KBBBBBK.", "..KBBK...", "...KK...."
    ],
    experiments: [
      "KKKKKKKKK", "KAAAAAAAK", "KAABBBAAK", "KABWKWBAK", "KABWKWBAK",
      "KAABBBAAK", "KAAAAAAAK", "KBBBBBBBK", "KKKKKKKKK"
    ]
  };
  var ART_ACCENT = {
    home: "#ffd08a", work: "#ffd08a", lab: "#9fe3cd", school: "#ffb3c7",
    ideas: "#ffd08a", notes: "#ffb3c7", about: "#ffb3c7", github: "#c9b8ff",
    terrain: "#ffd08a", lighting: "#ffb3c7", raytracer: "#9fe3cd", benchmarks: "#ffd08a", experiments: "#b7e6f5"
  };
  for (var ak in ARTS) {
    for (var ar = 0; ar < ARTS[ak].length; ar++) {
      if (ARTS[ak][ar].length !== 9) throw new Error("sprite row width " + ak + " " + ar);
    }
  }

  var STARS = [
    [0.05, 0.12, "#2f9d86"], [0.94, 0.08, "#7f6bc9"], [0.04, 0.86, "#e8668d"],
    [0.95, 0.88, "#c48a3f"], [0.10, 0.56, "#7f6bc9"], [0.90, 0.44, "#2f9d86"],
    [0.46, 0.055, "#d68a3c"], [0.02, 0.36, "#c9b8e3"], [0.98, 0.68, "#c9b8e3"],
    [0.16, 0.24, "#f1b7cf"], [0.83, 0.20, "#9fe3cd"], [0.20, 0.82, "#ffe08a"],
    [0.80, 0.82, "#d9cbff"], [0.27, 0.45, "#a9d6f5"], [0.73, 0.55, "#ffb3c7"],
    [0.37, 0.92, "#9fe3cd"], [0.64, 0.07, "#ffb3c7"]
  ];

  function drawSprite(ctx, art, px, py, tint, accent, scale) {
    var s = scale || 1;
    var h = art.length, w = art[0].length;
    var tw = w * s, th = h * s;
    var x0 = Math.round(px - tw / 2), y0 = Math.round(py - th / 2);
    var halo = Math.max(tw, th) / 2 + 2.5 * s;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.fillStyle = "rgba(58,42,80,0.20)";
    ctx.beginPath(); ctx.arc(px + 1.5 * s, py + 2 * s, halo, 0, TAU); ctx.fill();
    ctx.fillStyle = "#fffdf6";
    ctx.beginPath(); ctx.arc(px, py, halo, 0, TAU); ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1, Math.round(s * 0.55));
    ctx.stroke();
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var ch = art[y][x];
      if (ch === ".") continue;
      ctx.fillStyle = ch === "A" ? tint : ch === "B" ? accent : ch === "W" ? "#ffffff" : ch === "C" ? "#fffdf6" : ch === "D" ? "#7f6699" : INK;
      ctx.fillRect(x0 + x * s, y0 + y * s, s, s);
    }
    ctx.restore();
    return halo;
  }

  function spriteFor(node, isDock) {
    if (node.id === "home") return { art: ARTS.home, key: "home" };
    if (node.sprite) return { art: ARTS[node.sprite], key: node.sprite };
    if (node.kind === "district") return { art: ARTS[node.group] || ARTS.work, key: node.group };
    return { art: ARTS[node.group] || ARTS.work, key: node.group };
  }

  /* -------- atlas instance -------- */
  function setupAtlas(el) {
    var isDock = el.dataset.atlas === "dock";
    if (isDock) document.body.classList.add("has-dock");
    var canvas = el.querySelector("canvas");
    var ctx = canvas.getContext("2d");
    var off = document.createElement("canvas");
    var octx = off.getContext("2d", { willReadFrequently: true });

    var tiles = buildTiling(7, 3, 3);
    layoutNodes(tiles);
    var byId = {}, nodeByTile = {};
    for (var i = 0; i < NODES.length; i++) { byId[NODES[i].id] = NODES[i]; nodeByTile[NODES[i].tile] = NODES[i]; }
    var nodeList = isDock ? NODES.filter(function (n) { return n.id === "home" || n.kind === "district"; }) : NODES;

    var current = el.dataset.current || null;
    var start = byId[current] || byId.home;
    var a = start.pos.slice();
    var selected = start, peek = null;

    var W = 1, H = 1, cx = 0, cy = 0, R = 1, baseR = 1, zoom = 1, spriteScale = 1, cssW = 0;
    function syncZoomLabel() {
      var zl = el.querySelector("[data-zoom-level]");
      if (zl) zl.textContent = zoom.toFixed(1) + "x";
    }
    function setZoom(toZoom, clientX, clientY) {
      toZoom = Math.max(ZMIN, Math.min(ZMAX, toZoom));
      if (!isFinite(toZoom) || Math.abs(toZoom - zoom) < 1e-4) return;
      var rect = canvas.getBoundingClientRect();
      var oldR = R;
      var px = clientX == null ? cx : (clientX - rect.left) / Math.max(1, rect.width) * W;
      var py = clientY == null ? cy : (clientY - rect.top) / Math.max(1, rect.height) * H;
      var s0 = [(px - cx) / oldR, -(py - cy) / oldR];
      var anchorW = (clientX != null && s0[0] * s0[0] + s0[1] * s0[1] < 0.96) ? invView(s0, a) : null;
      zoom = toZoom;
      R = baseR * zoom;
      if (anchorW) {
        var na = centerFor(anchorW, [(px - cx) / R, -(py - cy) / R]);
        if (na) a = clampA(na);
      }
      syncZoomLabel();
      requestRender();
    }
    function measure() {
      if (isDock) {
        W = H = 168; cssW = 168;
      } else {
        var rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return;
        cssW = rect.width;
        var k = 1;
        while ((rect.width / k) * (rect.height / k) > 420000 && k < 5) k++;
        W = Math.max(1, Math.round(rect.width / k));
        H = Math.max(1, Math.round(rect.height / k));
      }
      canvas.width = W; canvas.height = H;
      off.width = W; off.height = H;
      cx = W / 2; cy = H / 2;
      baseR = Math.min(W, H) * (isDock ? 0.44 : 0.425);
      R = baseR * zoom;
      spriteScale = isDock ? 1 : Math.max(2, Math.round(baseR / 100));
    }
    measure();

    var labels = el.querySelector(".atlas-labels");
    var anchors = [];
    if (!isDock) {
      for (var k = 0; k < NODES.length; k++) (function (node) {
        var an = document.createElement("a");
        an.className = "atlas-node";
        an.href = node.href;
        an.setAttribute("aria-label", node.title + ": " + node.blurb);
        if (node.id === current) an.setAttribute("aria-current", "page");
        var tag = document.createElement("span");
        tag.className = "atlas-label";
        tag.textContent = cssW < 560 && node.short ? node.short : node.label;
        an.appendChild(tag);
        an.addEventListener("click", function (ev) {
          if (ev.defaultPrevented || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
          if (typeof ev.button === "number" && ev.button !== 0) return;
          if (ev.detail === 0) return; // keyboard activation should follow the href
          ev.preventDefault();
          select(node);
        });
        an.addEventListener("focus", function () { setPeek(node); });
        an.addEventListener("blur", function () { if (peek === node) setPeek(null); });
        labels.appendChild(an);
        anchors.push({ node: node, el: an });
      })(NODES[k]);
    }

    var card = isDock ? null : (document.getElementById("tile-card") || el.querySelector(".tile-card"));
    var coord = el.querySelector("[data-coord]");
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var anim = null, rafPending = false;

    function fmt(x) { return (Math.round(x * 100) / 100).toFixed(2); }
    function fmtA(z) {
      var sign = z[1] < 0 ? " - " : " + ";
      return fmt(z[0]) + sign + fmt(Math.abs(z[1])) + "i";
    }
    function displayNode() { return peek || selected; }
    function syncCard() {
      if (!card) return;
      var node = displayNode();
      card.dataset.tone = node.group || "home";
      card.classList.toggle("is-peek", !!peek && peek !== selected);
      var kindEl = card.querySelector("[data-kind]");
      var statusEl = card.querySelector("[data-status]");
      var titleEl = card.querySelector("[data-title]");
      var blurbEl = card.querySelector("[data-blurb]");
      var openEl = card.querySelector("[data-open]");
      var openTxt = card.querySelector("[data-open-text]");
      if (kindEl) kindEl.textContent = node.kind === "start" ? "home tile" : node.kind === "district" ? "drawer" : (node.group || "work") + " tile";
      if (statusEl) statusEl.textContent = node.status || "";
      if (titleEl) titleEl.textContent = node.title;
      if (blurbEl) blurbEl.textContent = node.blurb;
      if (openEl) {
        var ext = /^https?:/i.test(node.href);
        openEl.href = node.href;
        openEl.target = ext ? "_blank" : "_self";
        openEl.rel = ext ? "noopener" : "";
        if (openTxt) openTxt.textContent = ext ? "open in a new tab" : "open this tile";
      }
    }
    function setPeek(node) {
      if (peek === node) return;
      peek = node;
      syncCard();
      requestRender();
    }
    function select(node) {
      cancelAnim();
      selected = node;
      peek = null;
      syncCard();
      if (cAbs(cSub(node.pos, a)) < 1e-4) { requestRender(); return; }
      animateTo(node.pos.slice(), null);
    }
    function animateTo(target, done) {
      cancelAnim();
      if (reduced) { a = target.slice(); requestRender(); if (done) done(); return; }
      var a0 = a.slice(), s = view(target, a0), rs = cAbs(s);
      if (rs < 1e-5) { a = target.slice(); requestRender(); if (done) done(); return; }
      var startT = performance.now(), DUR = 460;
      var token = { raf: 0 };
      anim = token;
      function frame(now) {
        if (anim !== token) return;
        var u = Math.min(1, (now - startT) / DUR);
        var e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        var qr = Math.tanh(e * Math.atanh(Math.min(rs, 0.999999)));
        var q = [s[0] / rs * qr, s[1] / rs * qr];
        a = invView(q, a0);
        render();
        if (u >= 1) {
          a = target.slice(); anim = null; render();
          if (done) done();
          return;
        }
        token.raf = requestAnimationFrame(frame);
      }
      token.raf = requestAnimationFrame(frame);
    }
    function cancelAnim() {
      if (!anim) return;
      cancelAnimationFrame(anim.raf); anim = null;
    }

    function geoPath(c, p, q) {
      var pts = geoPoints(p, q);
      c.moveTo(cx + pts[0][0] * R, cy - pts[0][1] * R);
      for (var j = 1; j < pts.length; j++) c.lineTo(cx + pts[j][0] * R, cy - pts[j][1] * R);
    }

    function nodeAt(px, py) {
      var s = [(px - cx) / R, -(py - cy) / R];
      if (cAbs(s) > 0.985) return null;
      var w = invView(s, a);
      var kw = toKlein(w);
      for (var i = 0; i < nodeList.length; i++) {
        var tile = tiles[nodeList[i].tile];
        if (tile && inPoly(kw, tile.kverts)) return nodeList[i];
      }
      return null;
    }

    function render() {
      octx.globalAlpha = 1;
      octx.fillStyle = "#fffaf0";
      octx.fillRect(0, 0, W, H);

      for (var s = 0; s < STARS.length; s++) {
        var sx = Math.round(STARS[s][0] * W), sy = Math.round(STARS[s][1] * H);
        octx.fillStyle = STARS[s][2];
        octx.fillRect(sx - 2, sy, 5, 1);
        octx.fillRect(sx, sy - 2, 1, 5);
        octx.fillRect(sx - 4, sy + 4, 1, 1);
        octx.fillRect(sx + 4, sy - 4, 1, 1);
      }
      if (isDock) octx.fillRect(0, 0, W, H);

      var disp = displayNode();
      octx.save();
      octx.beginPath();
      octx.arc(cx, cy, R, 0, TAU);
      octx.clip();
      octx.fillStyle = "#fff3e3";
      octx.fillRect(0, 0, W, H);

      for (var t = 0; t < tiles.length; t++) {
        var tile = tiles[t];
        var first = true;
        octx.beginPath();
        for (var e = 0; e < 7; e++) {
          var p0 = view(tile.verts[e], a);
          var p1 = view(tile.verts[(e + 1) % 7], a);
          var gs = geoPoints(p0, p1);
          for (var g = 0; g < gs.length; g++) {
            var gx = cx + gs[g][0] * R, gy = cy - gs[g][1] * R;
            if (first) { octx.moveTo(gx, gy); first = false; }
            else octx.lineTo(gx, gy);
          }
        }
        octx.closePath();
        var nd = nodeByTile[t];
        var active = nd && disp && nd.id === disp.id;
        octx.globalAlpha = active ? 0.92 : 0.56;
        octx.fillStyle = nd ? nd.tint : TINTS[(tile.level + t + (tile.center[0] > 0 ? 1 : 0)) % TINTS.length];
        octx.fill();
        octx.globalAlpha = active ? 0.95 : 0.42;
        octx.strokeStyle = INK;
        octx.lineWidth = active ? 1.6 : 0.8;
        octx.stroke();
      }
      octx.globalAlpha = 1;

      var gr = octx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R);
      gr.addColorStop(0, "rgba(255,250,240,0)");
      gr.addColorStop(0.62, "rgba(218,204,255,0.20)");
      gr.addColorStop(1, "rgba(255,178,200,0.34)");
      octx.fillStyle = gr;
      octx.fillRect(0, 0, W, H);

      octx.restore();

      // ordered dither for background + tiles
      var img = octx.getImageData(0, 0, W, H);
      var d = img.data, out = new Uint32Array(d.buffer);
      for (var y = 0; y < H; y++) {
        var by = (y & 3) * 4;
        for (var x = 0; x < W; x++) {
          var id4 = (y * W + x) * 4;
          var od = ((BAYER[by + (x & 3)] + 0.5) / 16 - 0.5) * SPREAD;
          var rv = d[id4] + od, gv = d[id4 + 1] + od, bv = d[id4 + 2] + od;
          rv = rv < 0 ? 0 : (rv > 255 ? 255 : rv);
          gv = gv < 0 ? 0 : (gv > 255 ? 255 : gv);
          bv = bv < 0 ? 0 : (bv > 255 ? 255 : bv);
          out[id4 >> 2] = Q.pal32[Q.lut[((rv >> 3) << 10) | ((gv >> 3) << 5) | (bv >> 3)]];
        }
      }
      ctx.putImageData(img, 0, 0);

      // crisp layer above the dither
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, TAU);
      ctx.strokeStyle = INK;
      ctx.lineWidth = isDock ? 1.5 : 2;
      ctx.stroke();

      /* crisp connecting lines above the dither so they stay readable */
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(1, R - 1), 0, TAU);
      ctx.clip();
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.setLineDash([]);
      var lw = isDock ? 1.15 : (cssW < 560 ? 1.45 : 2.0);
      var chain = {};
      for (var cn = disp; cn; cn = cn.parent ? byId[cn.parent] : null) chain[cn.id] = true;
      for (var n = 0; n < nodeList.length; n++) {
        var ln = nodeList[n];
        if (!ln.parent || ln.id === "home") continue;
        if (chain[ln.id] && chain[ln.parent]) continue;
        var lpar = byId[ln.parent]; if (!lpar) continue;
        ctx.beginPath(); geoPath(ctx, view(ln.pos, a), view(lpar.pos, a));
        ctx.strokeStyle = "rgba(255,253,246,0.95)"; ctx.globalAlpha = 0.9; ctx.lineWidth = lw + 2.6; ctx.stroke();
        ctx.strokeStyle = "#3a2a50"; ctx.globalAlpha = 0.78; ctx.lineWidth = lw; ctx.stroke();
      }
      for (var n2 = 0; n2 < nodeList.length; n2++) {
        var sn = nodeList[n2];
        if (!sn.parent || sn.id === "home" || !(chain[sn.id] && chain[sn.parent])) continue;
        var spar = byId[sn.parent]; if (!spar) continue;
        ctx.beginPath(); geoPath(ctx, view(sn.pos, a), view(spar.pos, a));
        ctx.strokeStyle = "rgba(255,253,246,0.98)"; ctx.globalAlpha = 0.98; ctx.lineWidth = lw + 3.4; ctx.stroke();
        ctx.strokeStyle = "#2f2150"; ctx.globalAlpha = 0.96; ctx.lineWidth = lw + 0.9; ctx.stroke();
      }
      ctx.restore();

      for (var m = 0; m < nodeList.length; m++) {
        var node = nodeList[m];
        var z = view(node.pos, a), rr = cAbs(z);
        if (rr > 0.965) continue;
        var sxpx = cx + z[0] * R, sypx = cy - z[1] * R;
        var sp = spriteFor(node, isDock);
        var sc = isDock ? 1 : spriteScale;
        var haloR = drawSprite(ctx, sp.art, sxpx, sypx, node.tint, ART_ACCENT[sp.key] || "#ffd08a", sc);
        if (node.id === disp.id) {
          ctx.beginPath();
          ctx.arc(sxpx, sypx, haloR + 3.5 * sc, 0, TAU);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.8;
          ctx.setLineDash([3, 2]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // DOM labels live over the canvas
      for (var q = 0; q < anchors.length; q++) {
        var item = anchors[q], an = item.el, nd3 = item.node;
        var zz = view(nd3.pos, a), r3 = cAbs(zz);
        if (r3 > 0.965) {
          an.style.visibility = "hidden";
          an.tabIndex = -1;
          continue;
        }
        var px = cx + zz[0] * R, py = cy - zz[1] * R;
        an.style.visibility = "visible";
        an.tabIndex = 0;
        an.style.left = (px / W * 100).toFixed(2) + "%";
        an.style.top = (py / H * 100).toFixed(2) + "%";
        var lit = nd3.id === disp.id || nd3.kind === "district" || nd3.id === "home";
        if (lit && r3 > 0.84) lit = false;
        an.classList.toggle("is-lit", lit);
        an.classList.toggle("is-active", nd3.id === disp.id);
      }

      if (coord) coord.textContent = "a = " + fmtA(a);
    }

    var rafScheduled = false;
    function requestRender() {
      if (rafScheduled) return;
      rafScheduled = true;
      requestAnimationFrame(function () { rafScheduled = false; render(); });
    }

    function goDock(node) {
      if (node.id === current || (node.id === "home" && start.id === "home")) { return; }
      animateTo(node.pos.slice(), function () { location.href = node.href; });
    }

    /* -------- pointer drag, tap and wheel panning -------- */
    var drag = null, suppressClick = false, lastPointer = null;
    var pointers = {}, pinchStart = null;
    function twoPointers() {
      var ids = Object.keys(pointers);
      if (ids.length < 2) return null;
      var p1 = pointers[ids[0]], p2 = pointers[ids[1]];
      return { dist: Math.hypot(p2.x - p1.x, p2.y - p1.y), mx: (p1.x + p2.x) / 2, my: (p1.y + p2.y) / 2 };
    }
    function pack(e) {
      var rect = canvas.getBoundingClientRect();
      var px = (e.clientX - rect.left) / rect.width * W;
      var py = (e.clientY - rect.top) / rect.height * H;
      var rectCss = canvas.getBoundingClientRect();
      return { px: px, py: py, sx: e.clientX - rectCss.left, sy: e.clientY - rectCss.top, cx: e.clientX, cy: e.clientY };
    }
    function diskPoint(px, py) { return clampW([(px - cx) / R, -(py - cy) / R]); }

    function onPointerDown(ev) {
      if (isDock) return;
      if (ev.button !== undefined && ev.button !== 0) return;
      pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var tp = twoPointers();
      if (tp && tp.dist > 0) {
        drag = null; suppressClick = true;
        el.classList.remove("is-dragging");
        pinchStart = { dist: tp.dist, zoom: zoom };
        ev.preventDefault();
        return;
      }
      var rect = canvas.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width * W;
      var py = (ev.clientY - rect.top) / rect.height * H;
      var w0 = diskPoint(px, py);
      if (cAbs(w0) > 0.98) return;
      drag = { id: ev.pointerId, startClient: [ev.clientX, ev.clientY], world: invView(w0, a), moved: false, pointerType: ev.pointerType };
      try { canvas.setPointerCapture(ev.pointerId); } catch (err) {}
      suppressClick = false;
    }
    function onPointerMove(ev) {
      if (isDock) return;
      if (pointers[ev.pointerId]) pointers[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      if (pinchStart) {
        var tp = twoPointers();
        if (tp && tp.dist > 0) {
          ev.preventDefault();
          cancelAnim();
          setZoom(pinchStart.zoom * tp.dist / pinchStart.dist, tp.mx, tp.my);
          return;
        }
      }
      var rect = canvas.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width * W;
      var py = (ev.clientY - rect.top) / rect.height * H;
      if (drag && drag.id === ev.pointerId) {
        var dx = ev.clientX - drag.startClient[0], dy = ev.clientY - drag.startClient[1];
        if (!drag.moved && dx * dx + dy * dy > 36) {
          drag.moved = true;
          cancelAnim();
          el.classList.add("is-dragging");
          peek = null;
          syncCard();
        }
        if (drag.moved) {
          ev.preventDefault();
          canvas.style.cursor = "grabbing";
          var w = diskPoint(px, py);
          var na = centerFor(drag.world, w);
          if (na) a = clampA(na);
          lastPointer = { px: px, py: py };
          requestRender();
          return;
        }
      }
      var hit = nodeAt(px, py);
      lastPointer = { px: px, py: py };
      setPeek(hit);
      canvas.style.cursor = hit && hit.id !== selected.id ? "pointer" : "grab";
    }
    function endDrag(ev, cancelled) {
      if (pointers[ev.pointerId]) delete pointers[ev.pointerId];
      if (Object.keys(pointers).length < 2) pinchStart = null;
      if (!drag || drag.id !== ev.pointerId) return;
      try { canvas.releasePointerCapture(ev.pointerId); } catch (err) {}
      var wasDrag = drag.moved;
      drag = null;
      el.classList.remove("is-dragging");
      if (cancelled) return;
      if (wasDrag) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 0); canvas.style.cursor = "grab"; return; }
      var rect = canvas.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width * W;
      var py = (ev.clientY - rect.top) / rect.height * H;
      if (isDock) {
        var dhit = nodeAt(px, py);
        if (dhit) goDock(dhit);
        return;
      }
      var hit = nodeAt(px, py);
      if (hit) select(hit);
    }
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", function (ev) { endDrag(ev, false); });
    canvas.addEventListener("pointercancel", function (ev) { endDrag(ev, true); });
    if (isDock) {
      canvas.addEventListener("pointerup", function (ev) {
        var rect = canvas.getBoundingClientRect();
        var px = (ev.clientX - rect.left) / rect.width * W;
        var py = (ev.clientY - rect.top) / rect.height * H;
        var hit = nodeAt(px, py);
        if (hit) goDock(hit);
      });
    }
    canvas.addEventListener("lostpointercapture", function (ev) { if (drag && drag.id === ev.pointerId && !drag.moved) drag = null; });
    canvas.addEventListener("pointerleave", function () { if (!drag && !isDock) { setPeek(null); } });
    window.addEventListener("blur", function () { if (drag) { drag = null; el.classList.remove("is-dragging"); } });

    if (!isDock) {
      canvas.addEventListener("wheel", function (ev) {
        ev.preventDefault();
        cancelAnim();
        var k = ev.deltaY;
        if (ev.deltaMode === 1) k *= 16;
        else if (ev.deltaMode === 2) k *= 240;
        var factor = Math.exp(-k * (ev.ctrlKey ? 0.008 : 0.0016));
        setZoom(zoom * factor, ev.clientX, ev.clientY);
      }, { passive: false });

      canvas.addEventListener("keydown", function (ev) {
        var step = 0.035 * Math.max(1, R / 180);
        if (ev.key === "ArrowLeft" || ev.key === "ArrowRight" || ev.key === "ArrowUp" || ev.key === "ArrowDown") {
          if (ev.altKey || ev.metaKey || ev.ctrlKey) return;
          ev.preventDefault();
          cancelAnim();
          var dx = ev.key === "ArrowLeft" ? -step : ev.key === "ArrowRight" ? step : 0;
          var dy = ev.key === "ArrowUp" ? step : ev.key === "ArrowDown" ? -step : 0;
          if (ev.shiftKey) { dx *= 3; dy *= 3; }
          a = clampA(invView([dx, dy], a));
          requestRender();
        } else if (ev.key === "+" || ev.key === "=") {
          ev.preventDefault();
          setZoom(zoom * 1.2);
        } else if (ev.key === "-" || ev.key === "_") {
          ev.preventDefault();
          setZoom(zoom / 1.2);
        } else if (ev.key === "0") {
          ev.preventDefault();
          setZoom(1);
        } else if (ev.key === "Home" || ev.key === "h" || ev.key === "H") {
          ev.preventDefault();
          homeView();
        }
      });

      function homeView() {
        selected = byId.home; peek = null; syncCard();
        zoom = 1; R = baseR; syncZoomLabel();
        animateTo([0, 0], null);
      }
      var homeBtn = document.getElementById("atlas-home");
      if (homeBtn) homeBtn.addEventListener("click", homeView);
      var zi = el.querySelector("[data-zoom-in]"); if (zi) zi.addEventListener("click", function () { setZoom(zoom * 1.25); });
      var zo = el.querySelector("[data-zoom-out]"); if (zo) zo.addEventListener("click", function () { setZoom(zoom / 1.25); });
      var zr = el.querySelector("[data-zoom-reset]"); if (zr) zr.addEventListener("click", function () { setZoom(1); });

      document.addEventListener("keydown", function (ev) {
        if (ev.key === "Escape") {
          if (peek) { setPeek(null); return; }
          if (selected.id !== "home") homeView();
        }
      });
    }

    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted) { cancelAnim(); a = start.pos.slice(); selected = start; peek = null; syncCard(); render(); }
    });

    var resizePending = false;
    function schedule() {
      if (isDock || resizePending) return;
      resizePending = true;
      requestAnimationFrame(function () {
        resizePending = false;
        measure();
        for (var q2 = 0; q2 < anchors.length; q2++) {
          var nd = anchors[q2].node;
          var t = anchors[q2].el.firstChild;
          if (t) t.textContent = cssW < 560 && nd.short ? nd.short : nd.label;
        }
        render();
      });
    }
    if (!isDock) {
      if (window.ResizeObserver) new ResizeObserver(schedule).observe(el);
      else window.addEventListener("resize", schedule);
    }

    if (!isDock) canvas.style.cursor = "grab";
    syncCard();
    syncZoomLabel();
    render();
  }

  function setHeaderVar() {
    var h = document.querySelector(".site-head");
    if (h) document.documentElement.style.setProperty("--header-h", h.offsetHeight + "px");
  }

  function init() {
    setHeaderVar();
    window.addEventListener("resize", setHeaderVar);
    var els = document.querySelectorAll(".atlas");
    for (var i = 0; i < els.length; i++) setupAtlas(els[i]);
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      view: view, invView: invView, hdist: hdist, centerFor: centerFor,
      buildTiling: buildTiling, reflect: reflect, edgeCircle: edgeCircle,
      geoPoints: geoPoints, NODES: NODES, polar: polar, clampA: clampA,
      toKlein: toKlein, inPoly: inPoly, layoutNodes: layoutNodes, MAX_PAN_R: MAX_PAN_R,
      ZMIN: ZMIN, ZMAX: ZMAX
    };
  }
})();
