import { Blob, File } from "node:buffer";
import { afterAll, beforeAll, vi } from "vitest";

/**
 * Keep upload bodies compatible with Node's fetch in jsdom test files.
 * Use this only in tests that inspect upload bodies because it replaces the file and form globals.
 */
export function installNativeMultipart() {
  beforeAll(async () => {
    // Node's native Response gives us its FormData constructor after jsdom
    // has replaced the global. Mixing the two can truncate multipart bodies.
    const form = await new Response("", {
      headers: { "content-type": "application/x-www-form-urlencoded" },
    }).formData();
    vi.stubGlobal("FormData", form.constructor);
    vi.stubGlobal("Blob", Blob);
    vi.stubGlobal("File", File);
  });
  afterAll(() => vi.unstubAllGlobals());
}
