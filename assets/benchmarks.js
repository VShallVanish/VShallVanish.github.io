(function () {
  "use strict";
  // Every row value is escaped with esc(); numeric formatters return digits only, so innerHTML stays safe.
  var DATA_URL = "/assets/data/benchmarks.json";
  var data = null;
  var fields = ["engine", "family", "quantization", "source"];
  var ids = ["bm-engine", "bm-family", "bm-quant", "bm-source"];
  var $ = function (id) { return document.getElementById(id); };
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function number(v) { return typeof v === "number" && isFinite(v) ? v : null; }
  function fmt(v, digits) {
    var n = number(v);
    if (n === null) return "—";
    return n.toFixed(digits == null ? 1 : digits).replace(/\.0+$/, "");
  }
  function median(vals) {
    if (!vals.length) return null;
    var a = vals.slice().sort(function (x, y) { return x - y; });
    var m = Math.floor(a.length / 2);
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }
  function options(select, values) {
    values.forEach(function (v) {
      var o = document.createElement("option");
      o.value = v; o.textContent = v;
      select.appendChild(o);
    });
  }
  function fail(message) {
    var s = $("bm-status");
    s.textContent = message + " ";
    var a = document.createElement("a");
    a.href = DATA_URL; a.textContent = "Open the raw JSON";
    s.appendChild(a);
    $("bm-table-wrap").hidden = true;
  }
  function current() {
    var out = {};
    fields.forEach(function (f, i) { out[f] = $(ids[i]).value; });
    return out;
  }
  function filteredRows() {
    var f = current();
    return data.rows.filter(function (r) {
      return (!f.engine || r.engine === f.engine) &&
             (!f.family || r.family === f.family) &&
             (!f.quantization || r.quantization === f.quantization) &&
             (!f.source || r.source === f.source);
    });
  }
  function kpi(label, value) {
    return '<div class="bm-kpi"><b>' + esc(value) + '</b><span>' + esc(label) + '</span></div>';
  }
  function renderChart(rows) {
    var by = {};
    rows.forEach(function (r) {
      if (r.row_type !== "run" || number(r.decode_tps) === null || !r.engine) return;
      (by[r.engine] = by[r.engine] || []).push(r.decode_tps);
    });
    var names = Object.keys(by).sort();
    var bars = names.map(function (n) { return { name: n, value: median(by[n]), n: by[n].length }; })
                    .filter(function (b) { return b.value !== null; });
    var host = $("bm-chart");
    if (!bars.length) {
      host.innerHTML = "<h2>Median decode speed by engine</h2><p>No decode-speed run rows match these filters.</p>";
      return;
    }
    var max = Math.max.apply(null, bars.map(function (b) { return b.value; })) || 1;
    var w = 700, left = 118, top = 18, rowH = 38, barH = 18;
    var h = top + bars.length * rowH + 20;
    var x0 = left, span = w - left - 70;
    var parts = ['<h2>Median decode speed by engine</h2>',
      '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="Zero-based bar chart of median decode tokens per second by engine for the current filters.">',
      '<title>Median decode tokens per second by engine</title>',
      '<desc>' + esc(bars.map(function (b) { return b.name + ": " + fmt(b.value) + " tokens per second over " + b.n + " runs"; }).join("; ")) + '</desc>',
      '<line x1="' + x0 + '" y1="' + (top - 4) + '" x2="' + x0 + '" y2="' + (top + bars.length * rowH) + '" stroke="#c9b8ff" stroke-width="2"/>'];
    bars.forEach(function (b, i) {
      var y = top + i * rowH;
      var width = Math.max(2, (b.value / max) * span);
      parts.push('<text x="' + (left - 10) + '" y="' + (y + barH - 4) + '" text-anchor="end" font-size="13" fill="#3a2a50">' + esc(b.name) + '</text>');
      parts.push('<rect x="' + x0 + '" y="' + y + '" width="' + width.toFixed(1) + '" height="' + barH + '" rx="4" fill="#e8668d" stroke="#3a2a50" stroke-width="1.5"/>');
      parts.push('<text x="' + (x0 + width + 8).toFixed(1) + '" y="' + (y + barH - 4) + '" font-size="13" fill="#3a2a50">' + esc(fmt(b.value)) + ' tok/s (n=' + b.n + ')</text>');
    });
    parts.push('</svg>');
    host.innerHTML = parts.join("");
  }
  function render() {
    if (!data) return;
    var rows = filteredRows();
    $("bm-count").textContent = rows.length + " of " + data.rows.length + " rows";
    var runs = rows.filter(function (r) { return r.row_type === "run"; });
    var dec = runs.map(function (r) { return number(r.decode_tps); }).filter(function (v) { return v !== null; });
    var pre = runs.map(function (r) { return number(r.prefill_tps); }).filter(function (v) { return v !== null; });
    var tt = runs.map(function (r) { return number(r.ttft_ms); }).filter(function (v) { return v !== null; });
    var peaks = rows.map(function (r) { return number(r.peak_gib); }).filter(function (v) { return v !== null; });
    var models = {}, engines = {};
    rows.forEach(function (r) { if (r.model) models[r.model] = 1; if (r.engine) engines[r.engine] = 1; });
    $("bm-kpis").innerHTML =
      kpi("rows in view", rows.length) +
      kpi("distinct models", Object.keys(models).length) +
      kpi("med decode tok/s", fmt(median(dec))) +
      kpi("med prefill tok/s", fmt(median(pre))) +
      kpi("med TTFT ms", fmt(median(tt), 0)) +
      kpi("peak GiB", fmt(peaks.length ? Math.max.apply(null, peaks) : null, 2));
    $("bm-status").hidden = true;
    renderChart(rows);
    $("bm-caption").textContent = rows.length + " rows shown. Runs and published aggregates are labelled in the Type column.";
    $("bm-body").innerHTML = rows.map(function (r) {
      return "<tr><td>" + esc(r.date) + "</td><td>" + esc(r.model) + "</td><td>" + esc(r.engine) + "</td><td>" + esc(r.quantization) +
        '</td><td class="num">' + esc(r.context == null ? "—" : r.context) + '</td><td class="num">' + esc(fmt(r.decode_tps)) +
        '</td><td class="num">' + esc(fmt(r.prefill_tps)) + '</td><td class="num">' + esc(fmt(r.ttft_ms, 0)) +
        '</td><td class="num">' + esc(fmt(r.peak_gib, 2)) + "</td><td>" + esc(r.source) + "</td><td>" + esc(r.row_type) + "</td></tr>";
    }).join("");
    $("bm-table-wrap").hidden = rows.length === 0;
  }
  function init() {
    fields.forEach(function (f, i) {
      var vals = Array.from(new Set(data.rows.map(function (r) { return r[f]; }).filter(Boolean))).sort();
      options($(ids[i]), vals);
      $(ids[i]).addEventListener("change", render);
    });
    render();
  }
  fetch(DATA_URL).then(function (res) {
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.json();
  }).then(function (json) {
    if (!json || json.schema_version !== 1 || !Array.isArray(json.rows)) throw new Error("Unexpected data format");
    data = json;
    init();
  }).catch(function (err) {
    fail("I could not load the results file right now (" + err.message + ").");
  });
}());
