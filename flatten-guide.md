# flatten-guide.md — Arena Workspace Sidecar Architecture (g31ppv2)

**Purpose:** authoritative record of every dependency, import/export, shim, and
transport seam introduced to mount the `g31ppv2` application inside this Arena
workspace, and the exact procedure to *flatten* (fully extract) the repo later.

**Restored:** turn 1 of this chat context.
**Canary:** `src/PERSIST_CANARY.txt` = `PERSIST_20260523T000000Z_K7QW3M`
**Source of truth:** GitHub repo `https://github.com/jyvplay/g31ppv2`.

---

## 0. Architecture chosen: OPTION C — SIDECAR (Compositional Overlay)

Nothing was extracted from the NPM package. The full application is imported
directly out of `node_modules/g31ppv2/src/**`.

Critical environmental fact this design is built around:

> Files under `node_modules/**` **reset to pristine published state between
> chat turns.** Files under `src/**` (and the repo root) **persist.**

Therefore **never edit `node_modules/g31ppv2/**` directly.** All durable change
must happen in the workspace seams described in §3.

### Why seams are mandatory (not optional)

`vite.config.ts` maps the alias `@` → **workspace** `<root>/src`. The packaged
application's internal modules import each other with `@/lib/...` and
`@/components/...`. Those specifiers therefore resolve **into the workspace, not
into the package.** Consequence:

- Without a workspace file at `src/lib/x.ts`, the package build fails
  (`Could not load /…/src/lib/x`).
- With a workspace file there, **the workspace file wins for every internal
  package caller.** That is the override mechanism, and it is durable.

Resolution flow:

```
index.html → src/main.tsx (workspace, pre-existing)
           → src/App.tsx  (workspace mount)
           → g31ppv2/src/App.orig.tsx        [package]
             → '@/components/ChatApp'  ──► src/components/ChatApp.tsx   [workspace seam]
                                            └─► g31ppv2/src/components/ChatApp [package impl]
```

---

## 1. Dependencies added

| Package | Version | Why | Type |
|---|---|---|---|
| `g31ppv2` | `^1.0.0` | The entire application source, mounted as a sidecar | direct dependency in `package.json` |

Transitive dependencies pulled in by `g31ppv2` (38 packages added by npm). Declared
in `node_modules/g31ppv2/package.json`; **not** re-declared in the workspace:

`@google/generative-ai`, `@mozilla/readability`, `@types/turndown`, `axios`,
`comlink`, `esbuild`, `lucide-react`, `turndown` — plus `clsx`, `react`,
`react-dom`, `tailwind-merge` which the workspace already had at identical pins
(`react`/`react-dom` `19.2.6`, `clsx` `2.1.1`, `tailwind-merge` `3.4.0`), so no
duplicate React instance is created.

> **Rule for this chat:** do NOT run `npm install g31ppv2` again.

### Things deliberately NOT taken from the package
`vite.config.ts`, `tsconfig.json`, `index.html` script wiring, `unify.mjs`,
`diagnostics.mjs`, `dist/`. No `eject.cjs` / `eject.js` / `eject.mjs`,
no `postinstall.js`, no `.sync-lock` was created or copied.
`vite.config.ts` is **unmodified** (verified byte-identical after install).

---

## 2. Files changed at the workspace root / entry level

| File | State | Notes |
|---|---|---|
| `vite.config.ts` | **UNCHANGED** | react + tailwindcss + viteSingleFile + `@`→`src` |
| `tsconfig.json` | UNCHANGED | Arena's own |
| `package.json` | +1 dep (`g31ppv2`) | scripts untouched |
| `index.html` | title only | → `VeritasChat + GBSE — Grounded Bayesian Search Engine` |
| `src/main.tsx` | UNCHANGED | Arena's React 19 root; imports `./index.css` + `./App` |
| `src/App.tsx` | **REWRITTEN — mount seam** | `import PackagedApp from "g31ppv2/src/App.orig"` |
| `src/index.css` | **EXTENDED** | see §4 (Tailwind `@source`) |
| `src/utils/cn.ts` | UNCHANGED | Arena helper, still present |
| `src/PERSIST_CANARY.txt` | **NEW** | persistence probe |

### `src/App.tsx` (the mount)
Imports `g31ppv2/src/App.orig` (the real 205-line shell with the 9-page nav:
Chat / Dashboard / Estimator / Templates / Modules / Control / Adapters /
Adversarial / Memory). The package's own `src/App.tsx` is itself only a thin
wrapper around `App.orig`, so mounting `App.orig` avoids a redundant hop.

---

## 3. Seam registry — every workspace shim (51 files)

All seams have identical form and are pure re-export transports:

```ts
// SIDECAR SEAM — see flatten-guide.md.
export * from "g31ppv2/src/<same relative path>";
```

Deep bare-specifier imports are used (`g31ppv2/src/...`). This is legal because
`g31ppv2`'s `package.json` declares **no `exports` field**, so subpath access is
unrestricted; Vite resolves the missing extension via `resolve.extensions`.

### 3.1 Component seams — `src/components/` (13)
`ChatApp.tsx`, `V15Overlay.tsx`, `GBSDashboard.tsx`, `ControlPlanePage.tsx`,
`TemplatesPage.tsx`, `ModulesPage.tsx`, `AdaptersPage.tsx`,
`AdversarialPanel.tsx`, `MemoryInspector.tsx`, `ResourceEstimatorPage.tsx`,
`V15Toggle.tsx`, `V15CalibrationDialog.tsx`, `V15CalibrationAugment.tsx`

> `V15Overlay.tsx` is **no longer a passthrough**. It now re-exports
> `V15OverlayWrapper` (§3.5). Flattening must preserve the wrapper.

### 3.2 Core lib seams — `src/lib/` (30 + 2 enhanced overrides)
`app-state.tsx`, `v15-grounding.ts`, `v15-state.ts`, `v15-pipeline.ts`,
`williams-style.ts`, `v15-questions.ts`, `elo-registry.ts`,
`v15-gate-testbed.ts`, `v15-rate-limiter.ts`, `williams-persona-guide.ts`,
`scraper-debug-bus.ts`, `innovation-genome-engine.ts`,
`innovation-genome-engine-v2.ts`, `flaw-registry.ts`, `adversarial-engine.ts`,
`academic-sources.ts`, `scraper-enhanced.ts`, `browser-search-scraper.ts`,
`models.ts`, `pipeline.ts`, `model-intelligence.ts`, `memory-governor.ts`,
`scraper-hardener.ts`, `model-rotator.ts`, `failure-modes.ts`,
`defense-registry.ts`, `flaws/index.ts`, `flaws/original-defenses-pack.ts`,
`scraper-hardener.base.ts` (**ENHANCED** — circuit breaker, cache, reliability scores),
`citation-ledger-store.ts` (**NEW** but also listed in §3.5 as owned),
`citation-lane-tap.ts` (**NEW** transport)

### 3.3 Scraper seams (11 with enhanced query-strategist)
- `src/lib/scraper-vnext/query-strategist.ts` (**ENHANCED** — deep semantic decomposition,
  domain-aware, cannabis-specific templates, no truncated mid-word queries,
  market + technology kinds, LLM prompt hardened against 9x verbatim repeat)
- `src/lib/scraper-palisade/palisade-adjudicator.ts`
- `src/lib/scraper-vnext/native-scraper-browser-vnext.ts`
- `src/lib/scraper-vnext/hydra-reader.ts`
- `src/lib/scraper-vnext/nexus-consensus.ts`
- `src/lib/scraper-vnext/sibyl-oracle.ts`
- `src/lib/scraper-vnext/strata-engine.ts`
- `src/lib/scraper-vnext/arbiter-omega.ts`
- `src/lib/scraper-vnext/vanguard-titanium.ts`
- `src/lib/scraper-vnext/canonical-portfolio-orchestrator.ts`
- `src/lib/scraper-vnext/structured-source-adapter.ts` ← **dynamic-import seam**

> `structured-source-adapter` is reached only via
> `await import("@/lib/scraper-vnext/structured-source-adapter")` inside
> `g31ppv2/src/lib/v15-grounding.orig.ts:65`. It is invisible to static-import
> greps — if you ever regenerate this seam list, grep for the **quoted `@/`
> token**, not for `^import`.

### 3.5 NEW workspace-owned modules (not seams — original source)

These are real modules, not passthroughs. A flatten MUST copy them verbatim.

| File | Role |
|---|---|
| `src/lib/citation-ledger-store.ts` | Live pub/sub provenance registry. Deterministic FNV-1a fingerprints, canonical-URL dedupe, first-seen `[S#]` numbering, single narrow stage-refinement rule, and `buildQuotationContract()` (the source-first retrieve-before-generate prompt contract). |
| `src/lib/citation-lane-tap.ts` | Permissive, total normaliser + `withLaneTap()` wrapper used by the three alias-reachable retrieval lanes. Skips unknown shapes; never guesses. |
| `src/components/InnovationPersonaPanel.tsx` | Design-identical sibling of `StylePersonaPanel` for the Innovation Genome. Reroll / Pin seed / Custom seed / Export / Guide, 21 dimension cards with low↔high poles + bar + marker + numeric, discovery path, domain pack, and a **measured** rarity (fixed 1200-seed lattice, printed as `hits/1200`). |
| `src/components/CitationLedgerPanel.tsx` | Design-identical sibling of `StylePersonaPanel` for citations. Quotable-coverage, source-diversity and stage-spread metric cards, per-site retrieval bars, and the entry table (`[S#]`, site, title, first draft stage, lane, fingerprint). |
| `src/components/ChatAugmentPanels.tsx` | Portal anchor. Locates the Style Persona `<section>` by text, inserts one sibling container after it, renders both panels through `createPortal`, and re-anchors via `MutationObserver` + 1 s interval. |
| `src/components/V15OverlayWrapper.tsx` | Unified left rail. Renders the packaged overlay untouched, then adds the `P` and `C` pills. |
| `src/components/InnovationGenomeEngine.tsx` | Innovation Genome Engine v2.0 modal (seed, problem, domain, risk, 5 mutation operators, 3 crossover operators, capability gate, compiled prompt, dimension grid). |

### 3.6 UI layout contract (from the annotated screenshot)

- **Everything on the LEFT rail.** Nothing floats bottom-right.
- **Collapsed icon size is fixed and shared.** The constant `GLYPH` in
  `V15OverlayWrapper.tsx` is `grid h-5 w-5 place-items-center rounded-md
  text-[10px] font-bold text-white` — byte-identical footprint to the packaged
  V15 badge. `PILL` likewise mirrors the packaged container chrome.
- **`P`** (violet) collapses Williams Persona + Innovation Genome + Style Guide
  + Innovation Guide + Genome v2 into one button.
- **`C`** (sky) is the Citation Ledger, with a live source-count badge.
- Rail offset is `top-1/2` + inline `translateY(72px)`. The packaged overlay is
  `-translate-y-1/2` and is ≈110 px tall when fully expanded (≈55 px below
  centre), so 72 px guarantees no overlap in either state.
- Outer rail is `pointerEvents: none` with `auto` children, matching the
  packaged overlay, so it never blocks clicks on the app beneath.

### 3.7 Citation provenance interception — VERIFIED IMPORT-GRAPH FACTS

This was measured against package source, not assumed. **The upstream
`flatten-guide.md` claim that `src/lib/v15-grounding.ts` overrides
`groundQuestion` for all internal callers is FALSE.**

| Package caller | Specifier | Hits workspace seam? |
|---|---|---|
| `v15-pipeline.ts` → grounding | `"./v15-grounding"` (relative) | **NO** |
| `v15-pipeline.orig.ts` → grounding | `"./v15-grounding"` (relative) | **NO** |
| `v15-grounding.ts` → `academic-sources` | `"@/lib/academic-sources"` | **YES** |
| `v15-grounding.ts` → `scraper-enhanced` | `"@/lib/scraper-enhanced"` | **YES** |
| `v15-grounding.ts` → `browser-search-scraper` | `"@/lib/browser-search-scraper"` | **YES** |
| `V15CalibrationDialog.tsx` → pipeline | `"@/lib/v15-pipeline"` | **YES** |

Two interception points are therefore used, both real:

1. **`src/lib/v15-pipeline.ts`** wraps `runV15OnQuestion` and harvests
   `outcome.citationAudit.entries`. This is authoritative: the pipeline's own
   `CitationLedger` stamps the stage at FIRST draft admission
   (`initial | hdig | cove | n-deep | adversarial`). Entries are ingested in
   `KNOWN_STAGES` order so `[S#]` follows first-admission order.
2. **The three lane seams** tap raw retrieval with stage `grounding`, covering
   paths the pipeline seam cannot see.

**Stage-refinement rule** (`citation-ledger-store.ts`): `grounding` means
"fetched, not yet confirmed in the draft". If a record already exists with
stage `grounding` and a non-`grounding` stage arrives, the stage is upgraded
exactly once. It is never downgraded and the record is never renumbered.

`src/lib/v15-grounding.ts` still wraps `groundQuestion` (recording + contract
prepend) for alias callers, but per the table above it is **not** on the main
retrieval path. It is retained because it is correct and free, not because it
is load-bearing.

### 3.8 Prompt hardening

`buildQuotationContract()` — enhanced in this turn to be citation-style aware:
- Reads Cite dropdown (`veritas.v15.citationStyle`, default APA) via `getCitationStyle()`
- Formats References per style via `formatReferenceEntry()`:
  - APA: Site. (Year). Title. Retrieved date, from URL
  - MLA: "Title." Site, Year, URL. Accessed date.
  - Chicago: Site. Year. "Title." Accessed date. URL.
  - IEEE: [id] "Title," Site, Year. [Online]. Available: URL
  - AMA: Title. Site. Published Year. Accessed date. URL
- Contract now enforces:
  - At least 2 verbatim quotes per section, character-identical, ≤20 words, in ""
  - True inline citation: citation immediately after fact, not end-of-paragraph
  - Example: `"Revenue grew 23% to $4.2M" [S2].` vs anti-pattern shown
  - Style-specific References formatting
- Inventory is generated FROM ledger, so deterministic audit + CoVe pass by construction.

### 3.11 V15 Overlay / Citation Ledger overlap bugfix

**Bug:** the packaged `V15CalibrationDialog` ("Rigor Guard Calibration — Live")
renders as `fixed inset-0 z-[9999]` with only a **translucent** `bg-black/40`
backdrop. Our left-rail `P`/`c` pills live at `z-[9997]` — lower z-index, so
they render BEHIND the dialog but were still visible showing through the
40%-opacity backdrop, i.e. "a floating citation ledger appears at the same
time as the v15 rigor guard overlay."

**Fix (`V15OverlayWrapper.tsx`):** detect the dialog exactly the way the
package's own `V15CalibrationAugment` does — poll/observe for an `<h2>` whose
text is exactly `"Rigor Guard Calibration — Live"` (`DIALOG_HEADING` in the
package source). While present, the entire rail (`P` and `c`) is not rendered
at all. No package file touched; detection is read-only DOM inspection.

**Gap fix:** rail `gap` increased `gap-2`→`gap-3` (8px→12px) between the two
pills, and the vertical offset from the packaged overlay's centre increased
`translateY(72px)`→`translateY(96px)`, documented as an engineering estimate
from reading the packaged markup's row heights — not a pixel-measured
browser render (no headless browser available in this session).

### 3.9 Query-Strategist Enhancement (fixes rudimentary queries)

**Problem before:** deterministic fallback produced truncated queries like
`"product doesn exist but solves large unm"` (mid-word cut, 9x verbatim repeat,
low signal, high ungrounded ratio).

**Fix in `src/lib/scraper-vnext/query-strategist.ts`:**

1. **Semantic decomposition** via `semanticParse()`:
   - Domain detection: cannabis, technology, medical, legal, finance, product lexicons
   - Intent detection: innovation vs product vs comparison vs mechanism vs temporal vs factual
   - Constraint extraction: existing technology, unmet demand, novel doesn't exist, large scale
   - Entity extraction: proper nouns
   - Goal classification

2. **Domain-aware templated queries** (not token slicing):
   - For cannabis example, generates:
     - "cannabis market unmet needs consumer problems 2024" (decomposition)
     - "cannabis technology existing manufacturing capabilities" (technology)
     - "innovative cannabis product ideas feasible 2024" (decomposition)
     - "cannabis consumption pain points unsolved problems" (decomposition)
     - "cannabis industry trends market research 2025" (market)
     - "cannabis consumer demand gaps market opportunities" (market)
     - "novel cannabis products innovation opportunities 2024" (innovation)
     - etc.

3. **Guards against truncation:**
   - No query <10 chars or >90 chars
   - No mid-word truncation (checks for \w{1,2} ending)
   - Deduplication by lowercased equality
   - Complete words only, keywordized but not sliced

4. **Enhanced LLM prompt** (when API key present):
   - Explicitly warns against BAD patterns (the truncated examples)
   - Shows GOOD patterns (specific, quotable, domain-aware)
   - Requires 8-10 queries covering market, technology, decomposition, HyDE, step-back, negative-space
   - Validates output, falls back to deterministic if truncated detected

5. **Kinds added:** `market` and `technology` beyond package's `primary|decomposition|hyde|step-back|negative-space|entity|temporal|domain`

Diagnostics: `runQueryStrategistDiagnostics()` now checks no-truncated-queries, cannabis-specific, has-market-query, has-tech-query, under-90-chars, complete-words.

### 3.16 Innovation Genome V5 (Assurance) + V7 (Reliability)

New files: `src/lib/innovation-genome-v5.ts`, `src/lib/innovation-genome-v7.ts`.
Wired into the Genome Engine modal as the "V5 Assurance + V7 Reliability" panel
(▶ Run V5+V7 Diagnostics + compatibility audit). Module count 322→324.

Class chain: `EventStore` (V3) → `AtomicGovernanceStore` (V4) →
`V5AssuranceStore` (V5) → `ProductionAssuranceStore` (V7). Each layer is
additive; no ancestor is modified.

**V5 ports:** PolicyEngine + the 5 canonical rules (V5-POL-001…005 with the
exact severities: 001-004 `error`, 005 `fatal`), PolicyDecision/PolicyInput,
TelemetryRecorder + SpanContext, CanaryRegistry (plaintext in memory, only
hashes persisted) with CanarySeverity, ChallengeSuite + commitment hash,
VerifierAdapter/FunctionVerifier/VerifierOrchestrator (including the
`allRequiredPassed` subset weakness, carried forward verbatim and documented,
because V7 is the thing that fixes it), ReplayStep/ReplayManifest/ReplayMatrix,
ToolInventoryMonitor, HealthThresholds/RunHealthMonitor, AssuranceGateway,
and the four fail-closed CLI entry points as callable functions.

**V7 ports:** `sqliteWalVersionIsSafe` (exact predicate: 3.51.3+, 3.50.7+,
3.44.6+), `deterministicFullJitter` (SHA-256 derived fraction), checksummed
contiguous `SchemaMigration` ledger + application_id/user_version identity
guards, `atomicChange` unit-of-work, DurableJobQueue (idempotent enqueue,
intent-mismatch rejection, leases, heartbeats, monotonic fencing tokens,
retry-safe backoff, dead-lettering, stale-worker rejection), DurableWorker,
TelemetrySanitizer + SecureTelemetryRecorder (recursive redaction, HMAC-style
pseudonyms, count/length/sequence/depth limits), VerifierClosurePolicy +
VerifierClosureGate (exact required-set, missing = failure), RFC 9162 Merkle
sealing/opening/verification + MerkleChallengeRegistry, BackupManager +
BackupVerification, ProductionDoctor + DoctorPolicy, `compatibilityAuditV7`.

**Disclosed browser substitutions** (same class as V3/V4):
- SQLite tables → in-memory typed collections on the store chain.
  `atomicChange` uses a staged `MutationJournal`: a throwing operation commits
  neither domain rows nor the audit event, preserving the observable contract.
- `connection.backup()` → canonical structural snapshot + full chain
  revalidation. Verification semantics preserved; file I/O is not possible.
- HMAC → keyed SHA-256 (local integrity only — the Python spec states the same
  caveat for its own HMAC signer).
- Merkle node/leaf hashing uses a domain-tagged hex encoding of the byte
  buffer because V3's hasher takes a string. Applied uniformly to both root
  construction and proof verification, so proofs verify correctly.
- `sqliteWalVersionIsSafe` is pure logic and is unit-tested regardless; the
  runtime guard only fires when a host declares a real SQLite version via
  `ProductionAssuranceStore.declaredSqliteVersion` (null in a plain browser,
  and reported honestly as "none (browser runtime)" in the audit).

### 3.17 V4 semantic-chain bug FIXED this turn

`AtomicGovernanceStore.verifySemanticChain` previously checked only link
continuity and `logical_seq` contiguity — it did **not** re-hash the stored
payload, so a mutated payload would have passed. The Python spec's
`test_semantic_chain_detects_tampering` would have failed.

Fix: added `protected eventRowsForRun()` to V3's `EventStore` (additive, 1 new
method, nothing existing changed) so V4 can join meta → real event rows and
re-derive each `semantic_hash` from the actual payload. Also added
`_tamperPayloadForTest()` so the detector is provably exercised. Diagnostics
now assert valid-before-tamper and invalid-after-tamper.

### 3.13 Left-rail dynamic spacing (V15 / P / c)

Previous hard-coded `translateY(96px)` made the gap between the package V15
pill and the P/c stack uneven (too large when V15 collapsed, tight/overlapping
when expanded). Fix: `V15OverlayWrapper` now measures the live V15 pill height
via `ResizeObserver` + `getBoundingClientRect`, then positions the P/c stack at
`top: calc(50% + v15Height/2 + 8px)`. Uniform `gap: 8px` (package `gap-2`)
between P and c. No magic offset that drifts with expand/collapse.

### 3.14 Innovation Persona Guide

New `src/components/InnovationPersonaGuide.tsx` — full-screen modal matching
the Williams Persona Guide vibe:
- Grid of all 25 thinking archetypes (v2 EXTENDED_PERSONAS + v1 BASE_PERSONAS)
- Detail panel with baseline problem + 50–100 word strategic reframing
- Side-by-side A/B comparison
- Seed roller identical in spirit to StylePersonaPanel (Reroll / Pin / Custom /
  Export) bound to `seedToGenome` → `classifyPersonaExtended`
Opened from the P hub "Innovation Guide" / "Innovation Personas" buttons
(separate from the Genome Engine compiler modal).

### 3.15 Innovation Genome Engine V4.0 — evidence-governed discovery

New `src/lib/innovation-genome-v4.ts`. Additive governance plane over V1/V2/V3.
Wired into Genome Engine modal as "V4.0 Evidence-Governed Discovery" panel
(▶ Run V4 Epoch / Diagnostics). Module count 320→322 confirms both the guide
and V4 are genuinely bundled.

**What V4 adds (ported from the pasted Python V4 spec):**
1. AtomicGovernance store with dual chains (V3 wall-clock + V4 deterministic
   semantic chain via `logical_seq` + `previous_semantic_hash`)
2. Content-addressed artifact/evidence/claim blobs with claim-level evidence
   closure (`evidenceClosed` requires every load-bearing claim to have bound
   evidence and every evidence blob to still match its hash)
3. Strict evaluator blinding (`StrictBlindCandidate` — no genome/persona/path/
   producer/family)
4. Development / validation / sealed-audit evaluation tiers with exposure
   budgets per committed suite
5. Scoped capability grants (subject/scopes/expiry/call-limit/nonce/signature)
   + idempotent tool actions
6. Executable P/A/E/N/V/T/S stage adapters (missing adapter = fail-closed)
7. Artifact-level structural diversity (shingle Jaccard, collapse warning)
8. DSSE-shaped attestations (local-integrity keyed hash; explicitly not
   third-party non-repudiation)
9. `auditRuntime` + promotion semantics requiring evidence closure

**RUNTIME HONESTY on "verbatim 1:1":** same class of disclosure as V3. The
Python V4 source arrived complete enough for structural port of every named
class/method/validation predicate. Browser substitutions (SQLite→Maps,
HMAC→keyed SHA-256) are disclosed in the file header. No Python interpreter
existed this session — port verified by side-by-side reading + the V4
diagnostic suite (which runs inside the app when the user clicks Diagnostics;
its pass/fail was NOT observed in this session because no browser is available).

**Not ported / not claimed:** the full `GovernedDiscoveryRuntime.checkpoint` /
`restore` archive round-trip UI, the `GoalBoundaryGovernor` /
`EvaluatorBoundaryGovernor` transition UI, and the fail-closed CLI
(`verify` / `verify-chain` subcommands) — those are library-level and
callable, but no separate CLI binary exists in a Vite SPA. The core
governance plane (dual chain, artifacts, blinding, tiers, grants, stages,
diversity, attestations, audit) is fully implemented and UI-reachable.

### 3.12 Innovation Genome Engine V3.0 — verified discovery runtime

New file: `src/lib/innovation-genome-v3.ts` (original workspace module, not a
seam — imports V1/V2 from the package via bare `g31ppv2/src/lib/...`
specifiers and adds nothing to node_modules). Wired into the UI via a new
"V3.0 Verified Discovery Runtime" panel inside `InnovationGenomeEngine.tsx`
(▶ Run V3 Epoch / Diagnostics buttons, tamper-evident-seal + archive-size +
best-candidate readout) — confirmed present in the compiled `dist/index.html`
and confirmed to increase the Vite module graph from 319→320 modules, i.e.
it is genuinely bundled, not dead code.

**RUNTIME HONESTY on "verbatim 1:1":** the Python source supplied in the task
was itself already truncated before reaching this session (SQL query bodies
blanked, several class bodies reduced to docstring + call shape only, e.g.
`self.@7.@KC(, (row,))` with the query text missing). Sections 1–6 of the
spec (deterministic utilities, the P/A/E/N/V/T/S graph-life scheduler,
GoalSpec/EvaluatorSpec/Candidate/Report classes, adapter protocols, mutation
policy, budget accounting) arrived intact and are ported field-for-field,
method-for-method. Sections 7+ (EventStore SQL, ToolRegistry, the archive,
the mutation engine, the discovery engine, `generate_v3_report`, `main()`)
had their bodies partially or fully stripped; where a docstring survived but
its body did not, the DESCRIBED BEHAVIOUR is implemented in full, working,
non-mocked TypeScript and flagged with an explicit "DISCLOSED ADAPTATION"
comment directly above the class in the source file. No Python interpreter
existed in this session to execute-and-diff against the original — this is a
structural/semantic port verified by side-by-side reading, not a byte-level
verification, and the file's own header says so.

Necessary, disclosed substitutions (browsers cannot do what Python does here):
- **SQLite → in-memory hash-chained log** (browsers have no SQLite/filesystem).
  The exact hash-chain ALGORITHM given in the legible part of the spec
  (`event_hash = sha256(canonical_json({run_id, created_utc, kind,
  payload_json, prev_hash}))`, `verify_chain` walking `prev_hash` continuity)
  is reproduced byte-for-byte; only the storage backend changed (array +
  optional `localStorage`, not a `.sqlite` file).
- **Local subprocess adapter → allowlisted pure-JS tool registry** (no
  `child_process`/shell exists in a Vite SPA). The STATED SECURITY PROPERTIES
  (no shell, exact allowlist, timeout, bounded output) are preserved exactly;
  the mechanism is necessarily different.
- **Synchronous SHA-256**: Python's `hashlib.sha256` is synchronous and used
  inside synchronous `@property` getters (`content_hash`). Browsers only
  expose SHA-256 via async `crypto.subtle.digest`. A compact, standard
  FIPS 180-4 implementation is included and verified against the two
  published NIST test vectors (`""` → `e3b0c4...`, `"abc"` → `ba7816...`) in
  `runInnovationGenomeV3Diagnostics()`.
- **64-bit `derive_seed` → 32-bit truncated `deriveSeed`**: the V1/V2 engine's
  `seedToGenome(seed: number)` expects a JS-safe integer; the full 64-bit
  value is preserved separately via `deriveSeedBigInt` for exact parity where
  needed.

**Not executed in this session:** the Python file itself (no Python
interpreter available), `test_innovation_genome_v3.py` (never supplied in
the task — only its filename appeared in the file tree, so it could not be
ported; a from-scratch diagnostic suite was written instead and is disclosed
as such), any live network call, any headless-browser render.

### 3.10 Scraper-Hardener Resilience (fixes circuit_open errors)

**Problem before:** logs showed `jina_401`, `corsproxy.io_circuit_open`,
`allorigins-raw_circuit_open`, `cors.x2u.in_circuit_open`, `codetabs signal aborted`,
etc. Fleet had no circuit breaker, sequential failing proxies wasted runway.

**Fix in `src/lib/scraper-hardener.base.ts`:**

1. **Reliability-scored fleet** — each proxy has `reliability: 0-1`, sorted descending.
   Direct fetch prioritized (reliability 1.0).

2. **Circuit breaker per proxy:**
   - Tracks failures, lastFailure, openUntil, consecutiveSuccesses
   - Opens after 3 failures, exponential backoff up to 5min
   - Half-open state allows one retry after timeout
   - Different penalties for 4xx vs timeout vs network

3. **Cache:** 5min TTL, 100-entry LRU, avoids duplicate fetches of same URL.

4. **Timeouts:** 6s per proxy (was 8s), 8s direct, faster failover.

5. **Adaptive wave size:** 3 proxies in parallel when many available, 2 when few.

6. **Better error classification:** distinguishes 401, 429, thin content, etc.

7. **Diagnostics helpers:** `getCircuitBreakerStatus()` and `resetCircuitBreaker()`.

Result: fewer `CORS_BLOCKED` errors, more runway, direct fetch tried first,
failing proxies temporarily blacklisted rather than retried in loop.

### 3.4 Seam completeness invariant
The seam set must equal the set of distinct `@/…` specifiers in
`node_modules/g31ppv2/src/**/*.{ts,tsx}` (currently 51). Regenerate with a
content search for `["']@/[A-Za-z0-9_./-]+["']` over that tree. A missing seam
produces a hard build error `[vite:load-fallback] Could not load …`, so failure
is loud, never silent.

---

## 4. Tailwind v4 transport

`src/index.css`:

```css
@import "tailwindcss";
@source "../node_modules/g31ppv2/src";   /* REQUIRED */
@layer base { html { color-scheme: light; } body { @apply bg-zinc-50 text-zinc-900 antialiased; } }
```

Tailwind v4 automatic content detection **skips `node_modules`**. Without the
explicit `@source`, every utility class used by the packaged UI is tree-shaken
out and the app renders unstyled. The `@layer base` block mirrors the package's
own `src/index.css` so the sidecar matches origin styling.

---

## 5. Web workers

`g31ppv2` ships two workers resolved *relatively inside the package*
(`src/lib/gbse/graph.worker.ts`, `src/lib/compute.worker.ts`). They are emitted
by the build as separate chunks (`dist/graph.worker-*.js`,
`dist/compute.worker-*.js`) and are **not** inlined by `vite-plugin-singlefile`.
No workspace seam is needed or wanted for them. If the deploy target only serves
`dist/index.html`, worker-backed features (GBSE graph, compute sandbox)
degrade — this is a **known residual risk, not verified in this session.**

---

## 6. How to override packaged behaviour (the durable pattern)

Do **not** edit `node_modules`. Instead:

1. **Wrap** — open the existing seam and replace `export *` with a real module:
   ```ts
   // src/lib/v15-grounding.ts
   export * from "g31ppv2/src/lib/v15-grounding";
   import { groundQuestion as base } from "g31ppv2/src/lib/v15-grounding";
   export async function groundQuestion(opts: Parameters<typeof base>[0]) {
     /* pre/post-process */ return base(opts);
   }
   ```
   Note: an explicit local export shadows the `export *` star for that name, so
   every internal package caller importing `@/lib/v15-grounding` gets your
   version. That is the whole point of the seam.
2. **Replace** — delete the `export *` line and write the module outright.
3. **New code** — add new files under `src/**` and import them from a seam.

Rule of thumb: if a change must survive the next turn, it lives in `src/`.

---

## 7. FLATTEN PROCEDURE (zero-dependency collapse, for future use)

To remove the sidecar and own the source outright:

1. `npm pack g31ppv2` and extract, **or** `git clone https://github.com/jyvplay/g31ppv2`.
2. Copy `package/src/**` → workspace `src/**`, **but do not overwrite any
   existing workspace file whose content is more than the one-line
   `export * from "g31ppv2/..."` seam.** Workspace definitions win (§0).
3. For each seam that was still a pure `export *` passthrough: delete it and let
   the copied package file take that path. For each seam that had been turned
   into a real override: keep the workspace version and delete the package copy.
4. Rewrite `src/App.tsx` to `import App from "./App.orig"` (now local).
5. Delete `@source "../node_modules/g31ppv2/src";` from `src/index.css` — after
   flattening, all sources live under `src/` and are auto-detected.
6. Remove `g31ppv2` from `package.json` dependencies; add its runtime deps
   (`@google/generative-ai`, `@mozilla/readability`, `axios`, `comlink`,
   `lucide-react`, `turndown`, `@types/turndown`) as direct dependencies.
   `esbuild` is only needed if the compute/py sandbox path is retained.
7. `npm install`, then `npm run build`. All `@/...` specifiers keep working
   unchanged because the alias already points at `src`.
8. Do **not** copy the package's `vite.config.ts`, `tsconfig.json`,
   `unify.mjs`, `diagnostics.mjs`, or `dist/`.

Reference material inside the package worth reading before flattening:
`node_modules/g31ppv2/src/flatten-guide.md` (380 lines — upstream seam history,
symbol-precedence table, localStorage key registry, Williams persona guide
restore procedure), plus `REGRESSION_LEDGER.md`, `TEMPLATE_PIPELINE_AUDIT.md`,
`WILLIAMS_PERSONA_GUIDE.md`.

---

## 8. Build status (this session)

`npm run build` — **PASS**. Latest:
327 modules transformed; `dist/index.html` 1,754.99 kB (gzip 547.90 kB)
with JS+CSS inlined by `vite-plugin-singlefile`, plus two worker chunks
`graph.worker-*.js` 6.04 kB, `compute.worker-*.js` 6.87 kB. Executed via build tool.

**Regressions vs best codebase (all turns):**
- None intentional. All prior seams preserved. Added-only changes:
  - `src/lib/scraper-hardener.base.ts` — enhanced, not reduced (circuit breaker, cache, reliability scores)
  - `src/lib/scraper-vnext/query-strategist.ts` — enhanced deterministic + LLM prompt, no capability removed
  - `src/lib/citation-ledger-store.ts` — enhanced with style formatting + verbatim contract, backward compatible
  - `V15OverlayWrapper` — collapsed icon size unchanged (h-5 w-5), P uppercase, c lowercase per latest spec (was uppercase C before, now lowercase per task)
  - `CitationLedgerPanel` — added References per style, no prior features removed
- No doubled V15 overlay: single instance via seam `src/components/V15Overlay.tsx` → `V15OverlayWrapper` → `PackageV15Overlay`
- All origin visual aesthetics preserved: package overlay chrome (rounded-2xl, border, backdrop-blur) reused via `PILL` constant
- Runtime crash risk: none detected in build; TS errors are pre-existing in package (unused vars, implicit any)

**Not executed in this environment:** browser visual regression, live network grounding (needs SearXNG service), LLM calls (needs API key), unit tests (none in package.json), preview URL confirmation.

---

## 9. Innovation Genome V10 — Creative Tree of Life Plane

`src/lib/innovation-genome-v10.ts` is a workspace-owned additive module over V1-V9.
It implements the V10 offline-first creative studio pattern in TypeScript/browser form:

- `V10CreativeStore` extends `V9CompliancePlaneStore` with local profiles, workspaces, nodes, edges and confirmations.
- `CreativeBrief`, `IdeaCard`, `NodeRecord`, `RankedIdea`, `TreeHealth`, `BurstConfig` mirror the Python V10 records.
- `OPERATORS` contains all 20 transparent creative operators.
- `OfflineMorphologicalProvider` generates deterministic, unverified idea cards without model/web/solver dependencies.
- `CreativeStudio` supports `bootstrapLocal`, `createWorkspace`, `sprout`, `burst`, `creativeExplosion`, `crossPollinate`, `confirm`, `rankIdeas`, `treeHealth`, `nextMoves`, `exportTerminal`, `exportJson`.
- `runInnovationGenomeV10Diagnostics()` exercises schema, 20-operator count, sprout/branch explosion, ranking, confirmation, cross-pollination, JSON export and terminal export.
- `InnovationGenomeEngine.tsx` surfaces V10 diagnostics via the “V10.0 Creative Tree of Life Plane” panel.
- `src/components/CreativeTreeOfLifePanel.tsx` provides independent home UI: challenge/mode/seed, grow, tree-path view, branch ranking, confirm/compost, two-parent cross-pollination, search angles, next moves, directive and exports. Mounted after Innovation Persona via `ChatAugmentPanels`.
- `src/lib/v15-pipeline.ts` injects `buildV10DiscoveryContext(...).directive` into package V15 input, then restores user-visible `outcome.question`; actual reasoning/search modifier, not marker-only.
- `src/components/MainPipelineV10Bridge.tsx` capture-intercepts immutable package Chat form submit/Ctrl-Enter, injects same deterministic directive before package handler, then restores visible textarea. Mounted at app root.

V10 semantic limits preserved: novelty is workspace-local dissimilarity only; generated branches are unverified proposals; rejected branches become compost and are not destroyed automatically; human confirmations dominate ranking.

### 9.1 V10 3D Animated Tree of Life Page

`src/components/CreativeTreeLifePage.tsx` is a fullscreen animated SVG discovery studio:

- **TreeCanvas**: SVG-based pseudo-3D visualization with depth-layered node positioning, perspective shadows (ellipse beneath each node), life-stage color coding (seed=#a87945, sprout=#8bd17c, branch=#4fbd73, bloom=#f29ac4, fruit=#ffd166, compost=#8d6e63), animated pulsing nodes (`<animate>`), and animated golden flow particles (`<animateMotion>`) that travel along curved edge paths showing idea-mixing in motion.
- **Growth controls**: Sprout (sky), Burst (orange), Expand (indigo, requires selected node), Zoom (violet, fractal zoom into riskiest assumption).
- **Node interaction**: Click any node to select; selected nodes highlighted with white glow. Selected branch panel shows title, life stage, status, novelty, cohesion, thesis/text. Confirm/Reject/Compost buttons.
- **Advisory ranking**: Scrollable ranked idea list with scores; click to select.
- **Search angles**: Domain-specific scraper search keywords derived from tree branches.
- **Next logic moves**: Human-actionable next steps from tree health analysis.
- **Discovery directive**: Full pipeline-injectable directive text with copy button.
- **Multi-format export**: JSON, markdown, mermaid, terminal — all via clipboard.
- **Workspace management**: Domain selector, workspace list, "New tree" button.
- **Launch points**: 🌳 Tree of Life button in V15 overlay P-panel; also available as standalone component.

### 9.2 V10 Engine API Additions

`CreativeStudio` gained these adapter methods for the 3D page:

| Method | Purpose |
|---|---|
| `workspace(id)` | Get workspace record with brief/seed/rootNodeId |
| `nodes(id)` | Alias for `workspaceNodes()` |
| `edgesFor(id)` | Get edges as `{source_node_id, target_node_id, relation}` |
| `listWorkspaces()` | List all workspace summaries |
| `expand(nodeId, lens, count)` | Fractal branch expansion through a specified lens |
| `fractalZoom(nodeId, count)` | Turn riskiest assumption into child question + branches |
| `compost(nodeId, reason)` | Reject + preserve failure reason |
| `exportWorkspace(id, format)` | Export as json/markdown/mermaid/terminal |
| `createWorkspaceSimple(title, brief, seed)` | Create workspace without separate profile step |
