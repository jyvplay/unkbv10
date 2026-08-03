/**
 * SIDECAR MOUNT (Compositional Overlay) — DURABLE WORKSPACE SEAM
 * --------------------------------------------------------------
 * The full VERITAS V15 / GBSE application lives in the `unkbv10` NPM package
 * and is imported directly out of `node_modules`. Nothing is extracted.
 *
 * Files inside `node_modules/**` reset to their pristine published
 * state between turns, so NEVER edit them. To change behaviour, wrap or
 * replace here, or in the matching re-export seam under `src/components/**`
 * or `src/lib/**` (the package resolves its own `@/...` imports THROUGH those
 * workspace seams — that is what makes overrides durable).
 *
 * See `flatten-guide.md` at the repo root for the full seam registry.
 */
import PackagedApp from "./App.orig";
import { ChatAugmentPanels } from "@/components/ChatAugmentPanels";
import { MainPipelineV10Bridge } from "@/components/MainPipelineV10Bridge";

export default function App() {
  return (
    <>
      <PackagedApp />
      <ChatAugmentPanels />
      <MainPipelineV10Bridge />
    </>
  );
}
