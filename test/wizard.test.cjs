"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../assets/wizard.js");

const ids = (plan) => plan.steps.map((s) => s.id);
const before = (plan, a, b) => ids(plan).indexOf(a) < ids(plan).indexOf(b);
const stateOf = (ev, id) => ev.states.find((s) => s.id === id).state;

test("every step is well-formed and every requirement points at a real step", () => {
  const all = new Set(W.STEPS.map((s) => s.id));
  assert.equal(all.size, W.STEPS.length, "unique ids");
  for (const s of W.STEPS) {
    assert.ok(W.COUNTRIES[s.country], s.id);
    assert.ok(s.title && s.agency && s.why && s.output, s.id);
    assert.ok(s.prepare.length >= 1, s.id);
    for (const r of s.requires || []) assert.ok(all.has(r), s.id + " -> " + r);
    if (s.portal) assert.match(s.portal.url, /^https:\/\//, s.id);
  }
});

test("every profile combination yields a valid plan: prerequisites always come first", () => {
  for (const country of Object.keys(W.COUNTRIES)) {
    for (const e of W.COUNTRIES[country].entities) {
      for (const exports of ["goods", "services"]) {
        for (const regulated of [false, true]) {
          const plan = W.buildPlan({ country, entity: e.id, exports, regulated });
          const seen = new Set();
          for (const s of plan.steps) {
            for (const r of s.requires) assert.ok(seen.has(r), `${country}/${e.id}: ${s.id} before ${r}`);
            assert.ok(W.KINDS.includes(s.kind));
            seen.add(s.id);
          }
        }
      }
    }
  }
});

test("India, proprietor, goods: the catalogue's ordered path", () => {
  const plan = W.buildPlan({ country: "IN", entity: "proprietor", exports: "goods" });
  assert.deepEqual(ids(plan), [
    "in-pan", "in-bank", "in-gst", "in-udyam", "in-iec", "in-iec-link",
    "in-adcode", "in-adcode-port", "in-lut", "in-rcmc"
  ]);
  // a proprietor does not set up a separate entity, and the dropped requirement does not block PAN
  assert.deepEqual(plan.steps[0].requires, []);
  assert.ok(before(plan, "in-iec", "in-adcode"));
  assert.ok(before(plan, "in-gst", "in-udyam"));
  assert.equal(plan.steps.find((s) => s.id === "in-iec").kind, "required");
});

test("India, company: entity set-up comes first; services drop the customs AD-code steps", () => {
  const goods = W.buildPlan({ country: "IN", entity: "company", exports: "goods" });
  assert.equal(ids(goods)[0], "in-entity");
  assert.deepEqual(goods.steps[1].requires, ["in-entity"]);
  const svc = W.buildPlan({ country: "IN", entity: "company", exports: "services" });
  assert.ok(!ids(svc).includes("in-adcode"));
  assert.ok(!ids(svc).includes("in-adcode-port"));
  assert.equal(svc.steps.find((s) => s.id === "in-iec").kind, "recommended");
  assert.equal(svc.steps.find((s) => s.id === "in-gst").kind, "recommended");
});

test("regulated products add the product-registration step after IEC", () => {
  const plan = W.buildPlan({ country: "IN", entity: "llp", exports: "goods", regulated: true });
  assert.ok(ids(plan).includes("in-regulated"));
  assert.ok(before(plan, "in-iec", "in-regulated"));
  assert.ok(!ids(W.buildPlan({ country: "IN", entity: "llp" })).includes("in-regulated"));
});

test("Philippines: DTI for sole proprietors, SEC for the rest, then LGU -> BIR -> bank -> CPRS", () => {
  const sole = W.buildPlan({ country: "PH", entity: "sole", exports: "goods" });
  assert.deepEqual(ids(sole), ["ph-dti", "ph-barangay", "ph-mayor", "ph-bir", "ph-bank", "ph-cprs", "ph-broker"]);
  assert.deepEqual(sole.steps[1].requires, ["ph-dti"]);
  for (const entity of ["partnership", "corporation", "opc"]) {
    const p = W.buildPlan({ country: "PH", entity });
    assert.equal(ids(p)[0], "ph-sec", entity);
    assert.ok(!ids(p).includes("ph-dti"), entity);
  }
  const svc = W.buildPlan({ country: "PH", entity: "corporation", exports: "services" });
  assert.ok(!ids(svc).includes("ph-cprs"));
  assert.ok(!ids(svc).includes("ph-broker"));
  const reg = W.buildPlan({ country: "PH", entity: "sole", regulated: true });
  assert.ok(before(reg, "ph-bir", "ph-regulated"));
});

test("profile input is validated: unknown country throws, bad fields fall back to safe defaults", () => {
  assert.throws(() => W.buildPlan({ country: "XX" }), /Unknown country/);
  assert.throws(() => W.buildPlan(null), /Unknown country/);
  const p = W.normalizeProfile({ country: "PH", entity: "llp", exports: "weird", regulated: "yes" });
  assert.deepEqual(p, { country: "PH", entity: "sole", exports: "goods", regulated: false });
});

test("topoSort keeps catalogue order on ties and rejects cycles", () => {
  const n = (id, requires) => ({ id, requires });
  assert.deepEqual(W.topoSort([n("c", ["b"]), n("a", []), n("b", ["a"])]).map((x) => x.id), ["a", "b", "c"]);
  assert.deepEqual(W.topoSort([n("x", []), n("y", [])]).map((x) => x.id), ["x", "y"]);
  assert.throws(() => W.topoSort([n("a", ["b"]), n("b", ["a"]), n("c", [])]), /cycle among: a, b/);
});

test("evaluate: next step, blocked-by, progress and ready-to-ship", () => {
  const plan = W.buildPlan({ country: "IN", entity: "proprietor", exports: "goods" });
  let ev = W.evaluate(plan, {});
  assert.equal(ev.next, "in-pan");
  assert.equal(stateOf(ev, "in-pan"), "ready");
  assert.deepEqual(ev.states.find((s) => s.id === "in-iec").blockedBy, ["in-pan", "in-bank"]);
  assert.equal(ev.percent, 0);
  assert.equal(ev.readyToShip, false);

  ev = W.evaluate(plan, { "in-pan": "done", "in-bank": "done" });
  assert.equal(ev.next, "in-gst");
  assert.equal(stateOf(ev, "in-iec"), "ready");
  assert.equal(ev.percent, 20); // 2 of 10

  const required = plan.steps.filter((s) => s.kind === "required").map((s) => s.id);
  const all = Object.fromEntries(required.map((id) => [id, "done"]));
  ev = W.evaluate(plan, all);
  assert.equal(ev.readyToShip, true);
  assert.equal(ev.counts.requiredOpen, 0);
  assert.equal(ev.next, "in-udyam"); // recommended steps are still offered
});

test("skipping a recommended step unblocks what depends on it; required steps cannot be skipped", () => {
  const plan = W.buildPlan({ country: "IN", entity: "proprietor", exports: "services" });
  let ev = W.evaluate(plan, { "in-pan": "done", "in-gst": "skipped" });
  assert.equal(stateOf(ev, "in-gst"), "skipped");
  assert.equal(stateOf(ev, "in-udyam"), "ready");
  assert.equal(stateOf(ev, "in-lut"), "ready"); // depends only on GST, which was skipped

  ev = W.evaluate(plan, { "in-pan": "skipped" }); // PAN is required
  assert.equal(stateOf(ev, "in-pan"), "ready");
  assert.equal(ev.counts.skipped, 0);
});

test("marking a step done out of order is kept but warned about", () => {
  const plan = W.buildPlan({ country: "PH", entity: "sole", exports: "goods" });
  const ev = W.evaluate(plan, { "ph-bir": "done" });
  assert.equal(stateOf(ev, "ph-bir"), "done");
  assert.equal(ev.warnings.length, 1);
  assert.match(ev.warnings[0].message, /BIR registration.*before .*Mayor/);
  assert.equal(stateOf(ev, "ph-bank"), "ready");
  assert.equal(ev.next, "ph-dti");
});

test("sanitizeMarks drops unknown ids, bad values and non-object input", () => {
  const plan = W.buildPlan({ country: "PH", entity: "corporation" });
  assert.deepEqual(W.sanitizeMarks(plan, { "ph-sec": "done", "in-pan": "done", "ph-bir": "maybe", "ph-broker": "skipped" }),
    { "ph-sec": "done", "ph-broker": "skipped" });
  assert.deepEqual(W.sanitizeMarks(plan, "garbage"), {});
  assert.deepEqual(W.sanitizeMarks(plan, null), {});
});

test("checklistText lists every step with its state box and portal", () => {
  const plan = W.buildPlan({ country: "IN", entity: "partnership", exports: "goods", regulated: true });
  const ev = W.evaluate(plan, { "in-entity": "done", "in-rcmc": "skipped" });
  const txt = W.checklistText(plan, ev);
  assert.match(txt, /India \(Partnership firm, goods, regulated product\)/);
  assert.match(txt, /\[x\] 1\. Set up the legal entity/);
  assert.match(txt, /\[-\] \d+\. RCMC/);
  assert.match(txt, /https:\/\/www\.dgft\.gov\.in\//);
  assert.equal(txt.split("\n").filter((l) => /^\[/.test(l)).length, plan.steps.length);
});

test("PH barangay clearance is applied for at the city or municipal hall (RA 11032)", () => {
  const s = W.STEPS.find((x) => x.id === "ph-barangay");
  assert.match(s.agency, /City or municipal hall \(BPLO\)/);
  assert.match(s.why, /RA 11032/);
  assert.doesNotMatch(s.agency, /^Barangay where/);
});

test("PH mayor's permit renewal is not stated as January for every LGU (RA 11032 s.11(e))", () => {
  // Review fix: s.11(e) lets the LGU renew in January or on the permit's anniversary date.
  const s = W.STEPS.find((x) => x.id === "ph-mayor");
  assert.match(s.output, /January, or on the permit's anniversary date/);
  assert.doesNotMatch(s.output, /renewed every January/);
  assert.match(W.STEPS.find((x) => x.id === "ph-barangay").why, /section 11\(f\)/);
});
