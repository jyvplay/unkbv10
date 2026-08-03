export * from "./structured-source-adapter.orig";

import { withStructuredSourceInterception } from "./structured-source-adapter.orig";
import type { ScheduleContext, RetrievalPolicy, CrawlPayload } from "./retrieval-control-plane";
import { buildAmpCacheUrl, salvageMetadata } from "./vanguard-titanium";

export { buildAmpCacheUrl };

export async function fetchViaAmpCache(
  targetUrl: string,
  opts?: { signal?: AbortSignal; maxBytes?: number }
): Promise<{ ok: boolean; text: string }> {
  const ampUrl = buildAmpCacheUrl(targetUrl);
  if (!ampUrl) return { ok: false, text: "" };
  try {
    const res = await fetch(ampUrl, {
      method: "GET",
      signal: opts?.signal,
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!res.ok) return { ok: false, text: "" };
    const text = (await res.text()).slice(0, opts?.maxBytes ?? 2_000_000);
    return { ok: true, text };
  } catch {
    return { ok: false, text: "" };
  }
}

export function wrappedStructuredChallengeReader<T>(
  reader: (url: string, ctx: ScheduleContext, policy: RetrievalPolicy) => Promise<CrawlPayload<T>>,
  opts?: { signal?: AbortSignal; openAlexApiKey?: string; onSpaRescue?: (url: string) => void }
): (url: string, ctx: ScheduleContext, policy: RetrievalPolicy) => Promise<CrawlPayload<T>> {
  const intercepted = withStructuredSourceInterception(reader, {
    signal: opts?.signal,
    openAlexApiKey: opts?.openAlexApiKey,
  });
  return async (url, ctx, policy) => {
    try {
      return await intercepted(url, ctx, policy);
    } catch (e) {
      const cause = (e as { cause?: unknown })?.cause;
      if (typeof cause === "string" && cause.length > 200) {
        opts?.onSpaRescue?.(url);
        const salvaged = salvageMetadata(cause);
        if (salvaged.title || salvaged.description) {
          return {
            value: salvaged as unknown as T,
            text: salvaged.rawText,
            markdown: salvaged.rawText,
            contentType: "text/markdown",
            canonicalUrl: url,
            bytesRead: cause.length,
          } as CrawlPayload<T>;
        }
      }
      throw e;
    }
  };
}
