# First-export onboarding wizard (India + Philippines)

A free, in-browser walkthrough of the **first registrations a domestic business needs before
its first export shipment** — in the order they have to happen, with the portal, what to
prepare and what you get for each step, and a tracker that shows what is done, what is ready
and what is still waiting on an earlier step. Part of **Open MSME**, free open-source tools for
micro and small businesses in India and the Philippines
(<https://sreenivas-sadhu-prabhakara.github.io/openmsme/>).

Live: <https://sreenivas-sadhu-prabhakara.github.io/first-export-onboarding-wizard-ph/>

## What it does

1. You pick the country (India or the Philippines), your business type (proprietorship,
   partnership, LLP / company; or sole proprietorship, partnership, corporation, OPC), whether
   you export goods or services, and whether your product is regulated.
2. The wizard keeps only the steps that apply, drops prerequisites that do not apply to you
   (a proprietor has no entity to incorporate, a services exporter registers no AD code at a
   port), and orders the rest with a stable topological sort so that every step comes after
   the steps it depends on.
3. Each step is labelled **required**, **recommended** or **optional**. You tick steps as
   done, or mark recommended/optional ones as not needed. Every open step is shown as
   **ready** or **waiting on** named earlier steps; the panel shows the next step, progress,
   and how many required steps are still open.
4. Ticking a step before its prerequisites (you already hold a BIR certificate, say) keeps the
   tick but raises an **out-of-order warning** so you can check it was issued with the right
   details.
5. Copy the checklist as plain text (to send to your CA, consultant or broker) or print it.

Profile and ticks are kept in this browser's `localStorage` only; there are no network calls.

## Who it's for

Domestic MSMEs doing their first-ever export, and the consultants who help them, in India
and the Philippines.

## The named rules it implements

| Country | Step | Authority / instrument |
|---|---|---|
| IN | Entity set-up (company / LLP / partnership) | MCA portal; partnership deed and state Registrar of Firms |
| IN | PAN of the exporting business | Income Tax Department |
| IN | Current account at an AD Category-I bank | RBI-authorised dealer bank |
| IN | GST registration (Form GST REG-01) | GST — exports are zero-rated supplies under the IGST Act |
| IN | Udyam registration | Ministry of MSME, udyamregistration.gov.in |
| IN | Importer-Exporter Code (ANF-2A), issued against PAN | DGFT |
| IN | Link GSTIN/Udyam/bank in the IEC profile; annual IEC update | DGFT (window April–June — check current rules) |
| IN | AD code letter, and AD code registration per port | Your AD bank; Indian Customs (ICEGATE) |
| IN | Letter of Undertaking to export without IGST (Form GST RFD-11), per financial year | GST |
| IN | Product-specific licences (FSSAI, APEDA, Spices Board, CDSCO …) | Relevant authority; ITC(HS) export policy |
| IN | RCMC | Export Promotion Council / commodity board |
| PH | Business name registration (sole proprietor) | DTI, bnrs.dti.gov.ph |
| PH | SEC registration (partnership, corporation, OPC under the Revised Corporation Code, RA 11232) | SEC |
| PH | Barangay clearance, applied for at the city or municipal hall together with the Mayor's / business permit (RA 11032 Ease of Doing Business Act, 2018, s.11(f); still a condition of the permit under RA 7160 s.152). The permit is valid one year and renewed in January or on its anniversary date, as the LGU chooses (RA 11032 s.11(e)). Source, read 29 December 2026: <https://lawphil.net/statutes/repacts/ra2018/ra_11032_2018.html> | City/municipal BPLO, for the barangay |
| PH | BIR registration (Form 1901 / 1903, ORUS) → Certificate of Registration (Form 2303), books, invoices (Ease of Paying Taxes Act, RA 11976) | BIR |
| PH | Business / foreign-currency bank account | Your bank |
| PH | Exporter accreditation via the Client Profile Registration System (CPRS) | DTI Export Marketing Bureau · Bureau of Customs |
| PH | Product-specific registrations (FDA LTO, DA-BPI, DA-BFAR, DA-BAI); TradeNet permits | Relevant agency |
| PH | Customs broker and freight forwarder | Private providers |

Fees are deliberately not shown: they change, and each portal shows the current fee.

## Install and run

Static page, no build step, no dependencies.

```sh
python3 -m http.server 8137   # then open http://localhost:8137/
node --test                   # core-logic tests (Node 18+)
```

The ordering, state and checklist logic is in `assets/wizard.js` (pure functions, also loaded
by the tests); `assets/app.js` only wires the page.

## Scope and accuracy

- **A checklist, not legal advice.** Forms, portals and document lists change; confirm each
  step with the agency before applying. Anything stated with a "check current rules" label is
  how the agency currently describes it, not a guarantee.
- Judgement calls made here: GST and IEC are marked **required** for goods exporters and
  **recommended** for service exporters (IEC is needed for services mainly to claim Foreign
  Trade Policy benefits); Udyam, the LUT and linking the IEC profile are **recommended**;
  RCMC and the PH broker/forwarder step are **optional**.
- The Philippine LGU order (barangay clearance and mayor's permit, both applied for at the city or
  municipal hall → BIR) is the common sequence; some LGUs run a different order. The CPRS route is shown as the catalogue
  describes it — confirm it with DTI-EMB and the Bureau of Customs.
- Not covered: cooperatives (CDA), PEZA/BOI-registered enterprises, SSS/PhilHealth/Pag-IBIG
  or EPF/ESI employer registrations, per-shipment documents (shipping bill, export
  declaration, certificates of origin), and product-by-product agency rules — see the Open MSME
  PH export clearance navigator for those.
- The plan steps are the same for every business of a type; the "Prepare" lists cover all
  entity types where they differ.

MIT licensed.
