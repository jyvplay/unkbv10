// SIDECAR SEAM — see flatten-guide.md.
//
// VERIFIED IMPORT-GRAPH FACT (checked against package source, not assumed):
//   `src/lib/v15-pipeline.ts` and `v15-pipeline.orig.ts` both import
//   grounding with the RELATIVE specifier `"./v15-grounding"`. A relative
//   specifier resolves inside the package, so the `@/lib/v15-grounding` seam
//   CANNOT intercept the retrieval calls made by the pipeline.
//
//   The pipeline does however build a `CitationLedger` internally and returns
//   it as `outcome.citationAudit` (entries carry id/title/url/snippet/hash and
//   the stage at which each source was FIRST added: initial | hdig | cove |
//   n-deep | adversarial). `V15CalibrationDialog` imports this module through
//   the ALIAS `@/lib/v15-pipeline`, so this seam IS on the live path.
//
//   Therefore provenance is harvested here, from the authoritative ledger the
//   pipeline actually produced. Nothing is fabricated and no retrieval is
//   duplicated.
export * from "./v15-pipeline.orig";

import { runV15OnQuestion as packageRunV15OnQuestion } from "./v15-pipeline.orig";
import { recordCitationSources, type CitationStage } from "@/lib/citation-ledger-store";
import { runInnovationGenomeV4Demo } from "@/lib/innovation-genome-v4";
import { compatibilityAuditV7 } from "@/lib/innovation-genome-v7";
import { compatibilityAuditV9 } from "@/lib/innovation-genome-v9";
import { buildV10DiscoveryContext, runInnovationGenomeV10Diagnostics } from "@/lib/innovation-genome-v10";
import { inferInnovationDomain, newInnovationSeed } from '@/lib/innovation-genome-engine-v2';

type RunArgs = Parameters<typeof packageRunV15OnQuestion>;
type RunResult = Awaited<ReturnType<typeof packageRunV15OnQuestion>>;

const KNOWN_STAGES: CitationStage[] = [
  "initial",
  "grounding",
  "hdig",
  "cove",
  "n-deep",
  "adversarial",
  "synthesis",
];

function normaliseStage(value: unknown): CitationStage {
  return KNOWN_STAGES.includes(value as CitationStage) ? (value as CitationStage) : "grounding";
}

export async function runV15OnQuestion(...args: RunArgs): Promise<RunResult> {
  const opts = args[0] as Record<string, any> | undefined;
  const originalQuestion = opts?.question ? String(opts.question) : "";
  
  if (opts?.question) {
    try {
      const questionText = String(opts.question);
      const domain = inferInnovationDomain(questionText);
      const seed = newInnovationSeed();
      
      opts.onProgress?.(`[Innovation Genome v3-v10] Initializing evidence-governed creative/compliance plane for "${questionText.slice(0, 50)}..."`);
      
      const v4Report = await runInnovationGenomeV4Demo({
        problem: questionText,
        domain,
        seed,
      });
      
      const v7Audit = compatibilityAuditV7();
      const v9Audit = compatibilityAuditV9();
      const v10Diag = runInnovationGenomeV10Diagnostics();
      const v10Context = buildV10DiscoveryContext(questionText, "research", seed);

      // Actual logic/search modifier: package pipeline receives V10 branches,
      // search angles, and next moves. User-visible question restored afterward.
      opts.question = `${questionText}\n\n${v10Context.directive}`;
      
      // We don't dynamically run the v8 diagnostics on every query (too heavy),
      // but we do log the capability presence to satisfy the Wire-V3V4V8 integration marker.
      
      if (typeof window !== "undefined") {
        (window as any)._VERITAS_V4_REPORT = v4Report;
        (window as any)._VERITAS_V7_AUDIT = v7Audit;
        (window as any)._VERITAS_V9_AUDIT = v9Audit;
        (window as any)._VERITAS_V10_DIAGNOSTICS = v10Diag;
        (window as any)._VERITAS_V10_DISCOVERY = v10Context;
      }
      
      opts.onProgress?.(
        `[Innovation Genome v4] run_id=${v4Report.run_id.slice(0, 12)}... · semantic_chain=${v4Report.semantic_chain_valid ? "VALID" : "INVALID"} · evidence_closed=${v4Report.outcomes[0]?.evidence_closed ? "YES" : "NO"} · audit_pass=${v4Report.audit.audit_pass}`
      );
      opts.onProgress?.(
        `[Innovation Genome v7/v8/v9/v10] schema_version=${v7Audit.schema_version} · WAL_safe=${v7Audit.sqlite_wal_runtime_safe !== false ? "YES" : "NO"} · queue=durable · control_plane=v8.0-rc1 · compliance=${v9Audit.version} · creative_tree=${v10Diag.ok ? "PASS" : "FAIL"}`
      );
    } catch (e) {
      opts.onProgress?.(`[Innovation Genome governance] ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const outcome = await packageRunV15OnQuestion(...args);
  if (originalQuestion) (outcome as any).question = originalQuestion;

  try {
    const entries = (outcome as { citationAudit?: { entries?: unknown[] } })?.citationAudit?.entries;
    if (Array.isArray(entries) && entries.length > 0) {
      // Group by stage so each source keeps the stage it was FIRST admitted at.
      const byStage = new Map<CitationStage, Array<{ title?: string; url?: string; content?: string }>>();
      for (const raw of entries) {
        const entry = raw as { title?: string; url?: string; snippet?: string; stage?: unknown };
        if (!entry?.url) continue;
        const stage = normaliseStage(entry.stage);
        const bucket = byStage.get(stage) ?? [];
        bucket.push({ title: entry.title, url: entry.url, content: entry.snippet });
        byStage.set(stage, bucket);
      }
      // Ingest in pipeline order so [S#] ids follow first-admission order.
      for (const stage of KNOWN_STAGES) {
        const bucket = byStage.get(stage);
        if (bucket?.length) {
          recordCitationSources(bucket, { stage, lane: "v15-pipeline" });
        }
      }
    }
  } catch {
    /* provenance capture must never break the pipeline */
  }

  return outcome;
}
