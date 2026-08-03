// SIDECAR SEAM — see flatten-guide.md.
//
// Additive override: re-exports the entire package grounding stack unchanged,
// then shadows ONLY `groundQuestion` so that every source the lane fleet
// actually fetched is (a) recorded in the live citation ledger store and
// (b) preceded by the source-first quotation contract in the evidence block.
//
// Nothing is removed: the package implementation still performs all retrieval;
// this wrapper adds provenance capture and prompt hardening around it.
export * from "./v15-grounding.orig";

import { groundQuestion as packageGroundQuestion } from "./v15-grounding.orig";
import {
  recordCitationSources,
  buildQuotationContract,
  getCitationLedgerSnapshot,
} from "@/lib/citation-ledger-store";

type GroundQuestionArgs = Parameters<typeof packageGroundQuestion>[0];
type GroundQuestionResult = Awaited<ReturnType<typeof packageGroundQuestion>>;

export async function groundQuestion(opts: GroundQuestionArgs): Promise<GroundQuestionResult> {
  const result = await packageGroundQuestion(opts);

  try {
    if (result?.ok && Array.isArray(result.sources) && result.sources.length > 0) {
      recordCitationSources(result.sources, {
        stage: "grounding",
        lane: result.provider || "grounding",
        question: opts?.question,
      });

      const contract = buildQuotationContract(getCitationLedgerSnapshot().records);
      if (contract && typeof result.evidenceBlock === "string") {
        // Prepend, never replace: the packaged evidence text is preserved byte
        // for byte so downstream parsers and the deterministic audit still work.
        return { ...result, evidenceBlock: `${contract}\n\n${result.evidenceBlock}` };
      }
    }
  } catch {
    /* provenance capture must never break retrieval */
  }

  return result;
}


// Titanium Egress State Helper
export function getTitaniumEgressEnabled(): boolean {
  try {
    return localStorage.getItem("veritas.v15.enableTitaniumEgress") === "true";
  } catch {
    return false;
  }
}

export function setTitaniumEgressEnabled(enabled: boolean): void {
  try {
    localStorage.setItem("veritas.v15.enableTitaniumEgress", enabled ? "true" : "false");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("veritas:titanium-egress-changed", { detail: enabled }));
    }
  } catch {
    /* storage optional */
  }
}
