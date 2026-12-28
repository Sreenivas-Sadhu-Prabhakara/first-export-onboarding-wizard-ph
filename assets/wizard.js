/* First-export onboarding wizard — pure logic. No DOM, no network.
   Loaded as a browser global (window.ExportWizard) and as a CommonJS module for node --test.

   Input: a country (IN or PH) and a short business profile (entity type, goods or
   services, regulated product or not).
   Output: the first-time registrations that apply, in an order that respects every
   prerequisite (a stable topological sort), and — given which steps the user has
   marked done or skipped — what is ready now, what is blocked and by what, and
   which steps were marked done before their prerequisites.

   Each step is a checklist item to confirm with the agency, not legal advice.
   Fees are deliberately not stated: they change; the portal shows the current fee. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ExportWizard = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var COUNTRIES = {
    IN: { name: "India", entities: [
      { id: "proprietor", label: "Sole proprietorship" },
      { id: "partnership", label: "Partnership firm" },
      { id: "llp", label: "LLP" },
      { id: "company", label: "Private limited company" }
    ] },
    PH: { name: "Philippines", entities: [
      { id: "sole", label: "Sole proprietorship" },
      { id: "partnership", label: "Partnership" },
      { id: "corporation", label: "Corporation" },
      { id: "opc", label: "One Person Corporation (OPC)" }
    ] }
  };

  function goods(p) { return p.exports === "goods"; }
  function isEntity() {
    var ids = Array.prototype.slice.call(arguments);
    return function (p) { return ids.indexOf(p.entity) >= 0; };
  }

  /* kind: "required" | "recommended" | "optional", or a function of the profile.
     when: applicability test (default: always). requires: step ids; a requirement
     that does not apply to this profile is dropped, not treated as blocking. */
  var STEPS = [
    /* ------------------------------ India ------------------------------ */
    { id: "in-entity", country: "IN", when: isEntity("partnership", "llp", "company"), kind: "required",
      title: "Set up the legal entity",
      agency: "Ministry of Corporate Affairs (company / LLP) · State Registrar of Firms (partnership)",
      portal: { label: "mca.gov.in", url: "https://www.mca.gov.in/" },
      why: "Every later registration is issued to the entity, so it has to exist first. Companies and LLPs are incorporated on the MCA portal; a partnership starts with a partnership deed, and registering it with the state Registrar of Firms is advisable (banks often ask for it).",
      prepare: ["ID and address proof of every partner / director", "Proof of the registered office address (rent agreement or ownership proof, plus a utility bill)", "Proposed names, and the partnership deed or incorporation documents"],
      output: "Certificate of incorporation (company / LLP) or a signed partnership deed" },

    { id: "in-pan", country: "IN", kind: "required", requires: ["in-entity"],
      title: "PAN for the exporting business",
      agency: "Income Tax Department",
      portal: { label: "incometax.gov.in", url: "https://www.incometax.gov.in/" },
      why: "The IEC is issued against the business's PAN, and GST and Udyam are PAN-based too. A proprietor uses their own PAN. A partnership firm applies for its own PAN. Companies and LLPs normally get a PAN with incorporation.",
      prepare: ["Proprietor: your existing personal PAN", "Firm / LLP / company: the entity's PAN (apply if it was not allotted at incorporation)", "Check that the business name matches exactly across PAN, bank and GST records"],
      output: "PAN of the exporting entity" },

    { id: "in-bank", country: "IN", kind: "required", requires: ["in-pan"],
      title: "Current account in the business's name at an Authorised Dealer bank",
      agency: "Your bank (an AD Category-I bank that handles foreign exchange)",
      portal: { label: "RBI: list of authorised dealers", url: "https://www.rbi.org.in/" },
      why: "Export proceeds are received through an Authorised Dealer bank, and the IEC application asks for the account's details. Opening the account at the bank you will export through saves changing banks (and AD codes) later.",
      prepare: ["PAN of the business, KYC of proprietor / partners / directors", "Entity documents (deed, incorporation certificate) and business address proof", "Ask the bank whether the branch handles export bills and inward remittances"],
      output: "Account number, and a cancelled cheque or bank certificate for the IEC application" },

    { id: "in-gst", country: "IN", requires: ["in-pan"],
      kind: function (p) { return goods(p) ? "required" : "recommended"; },
      title: "GST registration",
      agency: "GST Network (Central and State GST)",
      portal: { label: "gst.gov.in", url: "https://www.gst.gov.in/" },
      why: "Exports are zero-rated supplies under the IGST Act, and claiming the refund of input tax (or of IGST paid on exports) needs a GSTIN. Exporters of goods generally need registration because an export is treated as an inter-State supply; service exporters below the threshold may not — check current rules for your case.",
      prepare: ["PAN, Aadhaar and photograph of the proprietor / partners / directors", "Proof of principal place of business (rent agreement / ownership proof + utility bill)", "Bank account details", "Application in Form GST REG-01 with Aadhaar authentication"],
      output: "GSTIN and the registration certificate" },

    { id: "in-udyam", country: "IN", kind: "recommended", requires: ["in-pan", "in-gst"],
      title: "Udyam registration (MSME)",
      agency: "Ministry of MSME",
      portal: { label: "udyamregistration.gov.in", url: "https://udyamregistration.gov.in/" },
      why: "Udyam is the free, self-declared MSME registration. It is what export promotion schemes, priority-sector bank credit and MSME payment protections look for. It pulls PAN and GST data automatically, so do it after GST if you need GST.",
      prepare: ["Aadhaar of the proprietor / managing partner / director", "PAN and GSTIN of the business", "Bank account, NIC activity code, employee count, investment and turnover figures"],
      output: "Udyam Registration Number and the e-certificate" },

    { id: "in-iec", country: "IN", requires: ["in-pan", "in-bank"],
      kind: function (p) { return goods(p) ? "required" : "recommended"; },
      title: "Importer-Exporter Code (IEC) on DGFT",
      agency: "Directorate General of Foreign Trade (DGFT)",
      portal: { label: "dgft.gov.in", url: "https://www.dgft.gov.in/" },
      why: "No goods can be exported from India without an IEC, except by exempted categories. Service exporters generally need it only to claim benefits under the Foreign Trade Policy — check current rules. It is applied for online on the DGFT portal in form ANF-2A.",
      prepare: ["PAN of the business", "Proof of business address", "Cancelled cheque or bank certificate of the current account", "Aadhaar OTP or a digital signature to sign the application", "Mobile number and email that will be linked to the IEC"],
      output: "IEC (issued against the business's PAN)" },

    { id: "in-iec-link", country: "IN", kind: "recommended", requires: ["in-iec", "in-gst", "in-udyam"],
      title: "Link GSTIN, Udyam and bank in the IEC profile — and diarise the annual update",
      agency: "DGFT",
      portal: { label: "dgft.gov.in", url: "https://www.dgft.gov.in/" },
      why: "Customs, banks and export promotion councils match your IEC against GST and bank records, so keep the IEC profile complete. IEC holders must also confirm or update their IEC details every year (DGFT has set this window as April–June), or the IEC can be deactivated — check current rules.",
      prepare: ["GSTIN(s) and Udyam number", "Branch addresses, if any", "Bank account details as the bank holds them"],
      output: "A complete IEC profile; a calendar reminder for the annual update" },

    { id: "in-adcode", country: "IN", when: goods, kind: "required", requires: ["in-bank", "in-iec"],
      title: "Get the AD code letter from your bank",
      agency: "Your Authorised Dealer bank",
      portal: null,
      why: "The AD code identifies your bank to Customs so that export proceeds can be tracked against each shipping bill. Your bank issues it on its letterhead once your account and IEC are in place.",
      prepare: ["IEC", "Current-account details", "A request letter on the business's letterhead (your bank may have its own format)"],
      output: "AD code letter from the bank" },

    { id: "in-adcode-port", country: "IN", when: goods, kind: "required", requires: ["in-adcode"],
      title: "Register the AD code with Customs at each port of export",
      agency: "Indian Customs (ICEGATE)",
      portal: { label: "icegate.gov.in", url: "https://www.icegate.gov.in/" },
      why: "A shipping bill cannot be filed at a port where your AD code is not registered. Registration is per port (sea port, air cargo complex or ICD), so register at the ports you will actually ship from — your customs broker can usually help.",
      prepare: ["IEC and AD code letter", "Bank account number and IFSC", "Codes of the port(s) / ICD(s) you will ship from"],
      output: "AD code registered against your IEC at each port" },

    { id: "in-lut", country: "IN", kind: "recommended", requires: ["in-gst"],
      title: "File a Letter of Undertaking (LUT) to export without paying IGST",
      agency: "GST Network",
      portal: { label: "gst.gov.in", url: "https://www.gst.gov.in/" },
      why: "With an LUT you export without paying IGST and claim a refund of input tax credit instead, which keeps cash free. The alternative is to pay IGST on the export and claim it back. The LUT is filed online in Form GST RFD-11 and is valid for one financial year, so it must be renewed each year.",
      prepare: ["GSTIN login", "Details of two independent witnesses", "Authorised signatory's Aadhaar / DSC to sign"],
      output: "LUT acknowledgment (ARN) for the financial year" },

    { id: "in-regulated", country: "IN", when: function (p) { return p.regulated; }, kind: "required", requires: ["in-iec"],
      title: "Product-specific registrations (food, agri, spices, drugs, etc.)",
      agency: "The authority for your product (for example FSSAI, APEDA, Spices Board, CDSCO)",
      portal: { label: "dgft.gov.in", url: "https://www.dgft.gov.in/" },
      why: "Some products need a licence or registration before export — for example a food business licence from FSSAI, registration with a commodity board such as APEDA or the Spices Board, or a drug licence. Which one depends on the product and the buyer's country; check the ITC(HS) export policy for your HS code and the relevant authority.",
      prepare: ["HS code of the product", "IEC, GSTIN and business address proof", "Manufacturing / processing premises details"],
      output: "The licence or registration your product needs" },

    { id: "in-rcmc", country: "IN", kind: "optional", requires: ["in-iec"],
      title: "RCMC from your Export Promotion Council or commodity board",
      agency: "Export Promotion Council / commodity board for your product",
      portal: { label: "dgft.gov.in", url: "https://www.dgft.gov.in/" },
      why: "A Registration-cum-Membership Certificate (RCMC) is needed to claim most benefits under the Foreign Trade Policy and gives access to council trade fairs and buyer leads. Not needed for the first shipment itself, unless your product's board makes registration compulsory.",
      prepare: ["IEC", "The council or board that covers your main product", "Membership fee as set by the council"],
      output: "RCMC (check its validity period and renewal)" },

    /* --------------------------- Philippines ---------------------------- */
    { id: "ph-dti", country: "PH", when: isEntity("sole"), kind: "required",
      title: "DTI business name registration",
      agency: "Department of Trade and Industry (DTI)",
      portal: { label: "bnrs.dti.gov.ph", url: "https://bnrs.dti.gov.ph/" },
      why: "A sole proprietor who trades under a business name registers it with DTI. Every later permit — barangay, mayor's permit, BIR — is issued in that registered name.",
      prepare: ["A valid government-issued ID", "Two or three alternative business names", "Territorial scope you want (barangay, city/municipality, regional or national)"],
      output: "DTI Certificate of Business Name Registration" },

    { id: "ph-sec", country: "PH", when: isEntity("partnership", "corporation", "opc"), kind: "required",
      title: "SEC registration (partnership, corporation or OPC)",
      agency: "Securities and Exchange Commission (SEC)",
      portal: { label: "sec.gov.ph", url: "https://www.sec.gov.ph/" },
      why: "Partnerships and corporations — including One Person Corporations allowed under the Revised Corporation Code (RA 11232) — come into existence on SEC registration, which is done online.",
      prepare: ["Verified / reserved company name", "Articles of Partnership, or Articles of Incorporation and By-laws (OPC: Articles only)", "IDs and TINs of partners / incorporators / directors and the treasurer"],
      output: "SEC Certificate of Registration / Incorporation" },

    { id: "ph-barangay", country: "PH", kind: "required", requires: ["ph-dti", "ph-sec"],
      title: "Barangay clearance for the business address (applied for with the mayor's permit)",
      agency: "City or municipal hall (BPLO), for the barangay",
      portal: null,
      // RA 11032 (Ease of Doing Business Act, 2018) s.11(f): barangay clearance is applied for at the city/municipal hall; RA 7160 s.152 keeps it a condition of the permit.
      why: "The business permit is issued only with the barangay's clearance of the business location (RA 7160, section 152). Under the Ease of Doing Business Act (RA 11032, section 11(f)) you apply for it at the city or municipal hall together with the mayor's permit, not by a separate trip to the barangay.",
      prepare: ["DTI or SEC certificate", "Lease contract or proof of ownership of the premises", "Valid ID of the owner / authorised representative"],
      output: "Barangay business clearance" },

    { id: "ph-mayor", country: "PH", kind: "required", requires: ["ph-barangay"],
      title: "Mayor's / business permit",
      agency: "City or municipal Business Permits and Licensing Office (BPLO)",
      portal: null,
      why: "The local business permit lets you operate at that address. Many LGUs run a one-stop shop, and requirements and order vary by LGU — check with your BPLO.",
      prepare: ["DTI or SEC certificate and barangay clearance", "Lease contract or title, location sketch", "Fire safety inspection and other clearances your LGU asks for"],
      // RA 11032 s.11(e): valid one year; the LGU renews in the first month of the year or on the anniversary date.
      output: "Mayor's / business permit, valid for one year (renewed in January, or on the permit's anniversary date where your LGU uses that — ask your BPLO)" },

    { id: "ph-bir", country: "PH", kind: "required", requires: ["ph-mayor"],
      title: "BIR registration — TIN, Certificate of Registration (Form 2303), books and invoices",
      agency: "Bureau of Internal Revenue (BIR), your Revenue District Office",
      portal: { label: "bir.gov.ph (ORUS)", url: "https://www.bir.gov.ph/" },
      why: "You cannot issue invoices or file returns without BIR registration. Sole proprietors register with BIR Form 1901, partnerships and corporations with BIR Form 1903; the online route is ORUS. Invoicing rules changed under the Ease of Paying Taxes Act (RA 11976) — check current BIR rules for invoices and books.",
      prepare: ["DTI or SEC certificate and mayor's permit (or proof of application)", "Lease contract or title of the business address", "Valid IDs; TIN of the owner / partners / officers", "Books of accounts to register (manual, loose-leaf or computerised)"],
      output: "TIN and BIR Certificate of Registration (Form 2303), registered books, authority for invoices" },

    { id: "ph-bank", country: "PH", kind: "required", requires: ["ph-bir"],
      title: "Business bank account (ask about a foreign-currency account)",
      agency: "Your bank",
      portal: null,
      why: "Buyers pay export invoices into a business account, usually in US dollars or another foreign currency. Banks typically ask for the DTI/SEC, mayor's permit and BIR 2303 before opening one, and exporter registration asks for the account.",
      prepare: ["DTI/SEC certificate, mayor's permit, BIR Form 2303", "IDs of authorised signatories; board / partners' resolution for corporations and partnerships", "Ask whether the branch handles inward remittances and export documents (letters of credit, collections)"],
      output: "Peso and/or foreign-currency business account" },

    { id: "ph-cprs", country: "PH", when: goods, kind: "required", requires: ["ph-bir", "ph-bank"],
      title: "Exporter accreditation — DTI Export Marketing Bureau via CPRS",
      agency: "DTI Export Marketing Bureau (EMB) · Bureau of Customs",
      portal: { label: "dti.gov.ph", url: "https://www.dti.gov.ph/" },
      why: "First-time exporters of goods register their client profile as an exporter through the Client Profile Registration System (CPRS) so that Customs and other agencies can process their export declarations and certificates. Confirm the current route, forms and requirements with DTI-EMB and the Bureau of Customs.",
      prepare: ["DTI/SEC certificate, mayor's permit and BIR Form 2303", "Bank details of the business account", "IDs and specimen signatures of authorised signatories", "Description and HS codes of the products you will export"],
      output: "Exporter accreditation / registered client profile" },

    { id: "ph-regulated", country: "PH", when: function (p) { return p.regulated; }, kind: "required", requires: ["ph-bir"],
      title: "Product-specific registrations (food, plant, fishery, animal products, etc.)",
      agency: "The agency for your product (for example FDA, DA-BPI, DA-BFAR, DA-BAI)",
      portal: { label: "tradenet.gov.ph", url: "https://tradenet.gov.ph/" },
      why: "Regulated products need an agency licence or registration before export — for example an FDA License to Operate for processed food, or registration with DA-BPI or DA-BFAR for plant and fishery products — and per-shipment permits are increasingly processed on TradeNet, the Philippine National Single Window. See the Open MSME PH export clearance navigator for product-by-product detail.",
      prepare: ["HS code / description of the product", "Facility details (plant, packing house, warehouse)", "DTI/SEC, mayor's permit and BIR 2303"],
      output: "The licence / registration your product needs" },

    { id: "ph-broker", country: "PH", when: goods, kind: "optional", requires: ["ph-cprs"],
      title: "Line up a licensed customs broker and a freight forwarder",
      agency: "Private service providers",
      portal: null,
      why: "Most first-time exporters have a licensed customs broker lodge the export declaration and a forwarder book the cargo. Agree early on who prepares which document (invoice, packing list, certificate of origin).",
      prepare: ["Your accreditation details", "Product, HS code, destination and expected shipment volume", "Incoterm you plan to quote"],
      output: "Broker and forwarder engaged for the first shipment" }
  ];

  var BY_ID = {};
  STEPS.forEach(function (s) { BY_ID[s.id] = s; });

  var KINDS = ["required", "recommended", "optional"];

  /* Profile comes from the UI or localStorage: treat it as untrusted. */
  function normalizeProfile(raw) {
    raw = raw || {};
    var country = raw.country;
    if (!COUNTRIES[country]) throw new Error("Unknown country: " + country);
    var ents = COUNTRIES[country].entities.map(function (e) { return e.id; });
    return {
      country: country,
      entity: ents.indexOf(raw.entity) >= 0 ? raw.entity : ents[0],
      exports: raw.exports === "services" ? "services" : "goods",
      regulated: raw.regulated === true
    };
  }

  function kindOf(step, p) {
    var k = typeof step.kind === "function" ? step.kind(p) : step.kind;
    if (KINDS.indexOf(k) < 0) throw new Error("Bad kind for " + step.id + ": " + k);
    return k;
  }

  /* Applicable steps for the profile, in an order where every step comes after its
     prerequisites. Ties keep catalogue order (stable Kahn's algorithm), so the plan
     reads the way an adviser would explain it. */
  function buildPlan(rawProfile) {
    var p = normalizeProfile(rawProfile);
    var picked = STEPS.filter(function (s) { return s.country === p.country && (!s.when || s.when(p)); });
    var inPlan = {};
    picked.forEach(function (s) { inPlan[s.id] = true; });
    var nodes = picked.map(function (s, i) {
      (s.requires || []).forEach(function (r) {
        if (!BY_ID[r]) throw new Error(s.id + " requires unknown step " + r);
      });
      return {
        id: s.id, order: i, title: s.title, agency: s.agency, portal: s.portal, why: s.why,
        prepare: s.prepare.slice(), output: s.output, kind: kindOf(s, p),
        requires: (s.requires || []).filter(function (r) { return inPlan[r]; })
      };
    });
    return { profile: p, steps: topoSort(nodes) };
  }

  function topoSort(nodes) {
    var byId = {}, indeg = {}, out = [], done = {};
    nodes.forEach(function (n) { byId[n.id] = n; indeg[n.id] = n.requires.length; });
    while (out.length < nodes.length) {
      var next = null;
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!done[n.id] && indeg[n.id] === 0) { next = n; break; }
      }
      if (!next) {
        var stuck = nodes.filter(function (m) { return !done[m.id]; }).map(function (m) { return m.id; });
        throw new Error("Dependency cycle among: " + stuck.join(", "));
      }
      done[next.id] = true;
      out.push(next);
      nodes.forEach(function (m) { if (m.requires.indexOf(next.id) >= 0) indeg[m.id]--; });
    }
    return out;
  }

  /* Marks come from localStorage: keep only known step ids with known values.
     A required step cannot be skipped, so a "skipped" mark on one is dropped. */
  function sanitizeMarks(plan, raw) {
    var clean = {};
    if (!raw || typeof raw !== "object") return clean;
    plan.steps.forEach(function (s) {
      var v = raw[s.id];
      if (v === "done" || (v === "skipped" && s.kind !== "required")) clean[s.id] = v;
    });
    return clean;
  }

  /* State of every step given the user's marks.
     done/skipped = resolved; ready = all prerequisites resolved; blocked = waiting on
     the listed prerequisites. A step marked done while a prerequisite is still open
     is kept as done (the user may really have it) but raises an out-of-order warning. */
  function evaluate(plan, rawMarks) {
    var marks = sanitizeMarks(plan, rawMarks);
    var resolved = function (id) { return marks[id] === "done" || marks[id] === "skipped"; };
    var titleOf = {};
    plan.steps.forEach(function (s) { titleOf[s.id] = s.title; });
    var counts = { total: plan.steps.length, done: 0, skipped: 0, ready: 0, blocked: 0, requiredOpen: 0 };
    var warnings = [];
    var next = null;
    var states = plan.steps.map(function (s) {
      var open = s.requires.filter(function (r) { return !resolved(r); });
      var state = marks[s.id] || (open.length ? "blocked" : "ready");
      counts[state]++;
      if (!resolved(s.id) && s.kind === "required") counts.requiredOpen++;
      if (state === "done" && open.length) {
        warnings.push({ id: s.id, message: "“" + s.title + "” is marked done before " +
          open.map(function (r) { return "“" + titleOf[r] + "”"; }).join(" and ") +
          ". Check that it was issued with the right details." });
      }
      if (state === "ready" && next === null) next = s.id;
      return { id: s.id, state: state, blockedBy: state === "blocked" ? open : [] };
    });
    var resolvedCount = counts.done + counts.skipped;
    return {
      states: states,
      next: next,
      counts: counts,
      percent: counts.total ? Math.floor(resolvedCount * 100 / counts.total) : 0,
      readyToShip: counts.requiredOpen === 0,
      warnings: warnings,
      marks: marks
    };
  }

  /* Plain-text checklist (for copying into an email to a CA / broker or printing). */
  function checklistText(plan, ev) {
    var c = COUNTRIES[plan.profile.country];
    var ent = c.entities.filter(function (e) { return e.id === plan.profile.entity; })[0];
    var stateOf = {};
    ev.states.forEach(function (s) { stateOf[s.id] = s.state; });
    var box = { done: "[x]", skipped: "[-]", ready: "[ ]", blocked: "[ ]" };
    var lines = ["First-export registrations — " + c.name + " (" + ent.label + ", " + plan.profile.exports +
      (plan.profile.regulated ? ", regulated product" : "") + ")", ""];
    plan.steps.forEach(function (s, i) {
      lines.push(box[stateOf[s.id]] + " " + (i + 1) + ". " + s.title + " [" + s.kind + "]");
      lines.push("    " + s.agency + (s.portal ? " — " + s.portal.url : ""));
      lines.push("    You get: " + s.output);
    });
    lines.push("", "Progress: " + ev.percent + "% · required steps open: " + ev.counts.requiredOpen);
    lines.push("Checklist only — confirm current requirements with each agency.");
    return lines.join("\n");
  }

  return {
    COUNTRIES: COUNTRIES, STEPS: STEPS, KINDS: KINDS,
    normalizeProfile: normalizeProfile, buildPlan: buildPlan, topoSort: topoSort,
    sanitizeMarks: sanitizeMarks, evaluate: evaluate, checklistText: checklistText
  };
});
