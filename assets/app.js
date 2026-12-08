/* First-export onboarding wizard — DOM wiring. All logic lives in wizard.js. No network. */
(function () {
  "use strict";
  var W = window.ExportWizard;
  var KEY = "omsme-first-export-v1";
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ---- saved state (untrusted: normalised through wizard.js) ---- */
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { saved = {}; }
  var state = { country: saved.country === "PH" ? "PH" : "IN", profiles: {}, marks: {} };
  ["IN", "PH"].forEach(function (c) {
    var p = (saved.profiles && saved.profiles[c]) || {};
    state.profiles[c] = W.normalizeProfile({ country: c, entity: p.entity, exports: p.exports, regulated: p.regulated });
    var m = saved.marks && saved.marks[c];
    state.marks[c] = {};
    if (m && typeof m === "object") Object.keys(m).forEach(function (k) { if (m[k] === "done" || m[k] === "skipped") state.marks[c][k] = m[k]; });
  });
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: keep working unsaved */ }
  }

  var plan, rows = {};

  function profile() { return state.profiles[state.country]; }

  /* ---- profile controls ---- */
  function paintProfile() {
    var p = profile();
    document.querySelectorAll("[data-country]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.country === state.country)); });
    document.querySelectorAll("[data-exports]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.exports === p.exports)); });
    var sel = $("entity");
    sel.textContent = "";
    W.COUNTRIES[state.country].entities.forEach(function (e) {
      var o = el("option", null, e.label); o.value = e.id; sel.appendChild(o);
    });
    sel.value = p.entity;
    $("regulated").checked = p.regulated;
  }

  function setProfile(patch) {
    var p = profile();
    var next = { country: state.country, entity: p.entity, exports: p.exports, regulated: p.regulated };
    Object.keys(patch).forEach(function (k) { next[k] = patch[k]; });
    state.profiles[state.country] = W.normalizeProfile(next);
    rebuild();
  }

  /* ---- plan list ---- */
  function titleOf(id) {
    for (var i = 0; i < plan.steps.length; i++) if (plan.steps[i].id === id) return plan.steps[i].title;
    return id;
  }

  function buildList() {
    var ol = $("plan");
    ol.textContent = "";
    rows = {};
    $("plan-title").textContent = "Your registration path — " + W.COUNTRIES[state.country].name;
    plan.steps.forEach(function (s, i) {
      var li = el("li", "step");
      li.id = "step-" + s.id;
      var head = el("div", "step-head");
      head.appendChild(el("span", "num", String(i + 1)));
      var h = el("h3", null, s.title);
      head.appendChild(h);
      head.appendChild(el("span", "badge " + s.kind.slice(0, 3), s.kind));
      li.appendChild(head);

      var status = el("p", "status");
      li.appendChild(status);

      var meta = el("p", "meta");
      meta.appendChild(el("span", null, s.agency));
      if (s.portal) {
        meta.appendChild(document.createTextNode(" · "));
        var a = el("a", null, s.portal.label);
        a.href = s.portal.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        meta.appendChild(a);
      }
      li.appendChild(meta);
      li.appendChild(el("p", "why", s.why));

      var prep = el("div", "prep");
      prep.appendChild(el("strong", null, "Prepare"));
      var ul = el("ul");
      s.prepare.forEach(function (t) { ul.appendChild(el("li", null, t)); });
      prep.appendChild(ul);
      li.appendChild(prep);
      var got = el("p", "got");
      got.appendChild(el("strong", null, "You get: "));
      got.appendChild(document.createTextNode(s.output));
      li.appendChild(got);
      if (s.requires.length) {
        li.appendChild(el("p", "needs", "Comes after: " + s.requires.map(titleOf).join("; ")));
      }

      var ctl = el("div", "ctl");
      var done = checkbox("Done", function (on) { mark(s.id, on ? "done" : null); });
      ctl.appendChild(done.label);
      var skip = null;
      if (s.kind !== "required") {
        skip = checkbox("Not needed for me", function (on) { mark(s.id, on ? "skipped" : null); });
        ctl.appendChild(skip.label);
      }
      li.appendChild(ctl);
      ol.appendChild(li);
      rows[s.id] = { li: li, status: status, done: done.input, skip: skip && skip.input };
    });
  }

  function checkbox(text, onChange) {
    var label = el("label", "chk");
    var input = el("input"); input.type = "checkbox";
    input.addEventListener("change", function () { onChange(input.checked); });
    label.appendChild(input);
    label.appendChild(el("span", null, text));
    return { label: label, input: input };
  }

  function mark(id, value) {
    var m = state.marks[state.country];
    if (value) m[id] = value; else delete m[id];
    paintState();
  }

  /* ---- status panel ---- */
  function paintState() {
    var ev = W.evaluate(plan, state.marks[state.country]);
    save(); // raw ticks kept, so steps hidden by a profile change come back ticked
    ev.states.forEach(function (st) {
      var r = rows[st.id];
      r.li.dataset.state = st.state;
      r.done.checked = st.state === "done";
      if (r.skip) { r.skip.checked = st.state === "skipped"; r.skip.disabled = st.state === "done"; }
      r.done.disabled = st.state === "skipped";
      r.status.textContent = st.state === "done" ? "Done" :
        st.state === "skipped" ? "Marked not needed" :
        st.state === "ready" ? (st.id === ev.next ? "Next — ready to start" : "Ready to start") :
        "Waiting on: " + st.blockedBy.map(titleOf).join("; ");
    });

    if (ev.next) {
      $("next-title").textContent = titleOf(ev.next);
      $("next-sub").textContent = ev.readyToShip ? "All required steps are done — this one is recommended or optional." : "Step " + (plan.steps.map(function (s) { return s.id; }).indexOf(ev.next) + 1) + " of " + plan.steps.length;
    } else if (ev.readyToShip) {
      $("next-title").textContent = "Ready for your first shipment";
      $("next-sub").textContent = "Every step is done or marked not needed.";
    } else {
      $("next-title").textContent = "Nothing ready";
      $("next-sub").textContent = "Untick a step marked not needed, or check out-of-order ticks below.";
    }
    $("bar-fill").style.width = ev.percent + "%";
    $("c-total").textContent = ev.counts.total;
    $("c-done").textContent = ev.counts.done;
    $("c-skipped").textContent = ev.counts.skipped;
    $("c-ready").textContent = ev.counts.ready;
    $("c-blocked").textContent = ev.counts.blocked;
    $("c-req").textContent = ev.counts.requiredOpen;

    var w = $("warnings");
    w.textContent = "";
    ev.warnings.forEach(function (x) { w.appendChild(el("p", "note", x.message)); });
    return ev;
  }

  function rebuild() {
    plan = W.buildPlan(profile());
    paintProfile();
    buildList();
    paintState();
    $("copy-msg").textContent = "";
  }

  /* ---- events ---- */
  document.querySelectorAll("[data-country]").forEach(function (b) {
    b.addEventListener("click", function () { state.country = b.dataset.country; rebuild(); });
  });
  document.querySelectorAll("[data-exports]").forEach(function (b) {
    b.addEventListener("click", function () { setProfile({ exports: b.dataset.exports }); });
  });
  $("entity").addEventListener("change", function () { setProfile({ entity: $("entity").value }); });
  $("regulated").addEventListener("change", function () { setProfile({ regulated: $("regulated").checked }); });
  $("print").addEventListener("click", function () { window.print(); });
  $("reset").addEventListener("click", function () {
    state.marks[state.country] = {};
    paintState();
  });
  $("copy").addEventListener("click", function () {
    var txt = W.checklistText(plan, W.evaluate(plan, state.marks[state.country]));
    var msg = $("copy-msg");
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { msg.textContent = "Checklist copied."; },
        function () { msg.textContent = "Copy was blocked by the browser — use Print instead."; });
    } else {
      msg.textContent = "Copy is not available here — use Print instead.";
    }
  });

  rebuild();
})();
