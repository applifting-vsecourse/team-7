import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";
import { endpoint } from "@/test/endpoint";
import { createPlusSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

import { useRestoreDog } from "./useRestoreDog";

vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

describe("useRestoreDog", () => {
  it("refreshes the dog limit when an archive toast restores the dog after unmount", async () => {
    server.use(
      http.post(endpoint("dogs/dog-1/restore"), () =>
        HttpResponse.json({ id: "dog-1", name: "Mája", archivedAt: null }),
      ),
    );
    const client = new QueryClient();
    const key = subscriptionQueryOptions("owner").queryKey;
    client.setQueryData(key, createPlusSubscription());
    const { result, unmount } = renderHook(() => useRestoreDog(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    const restore = result.current.mutateAsync;
    unmount();
    await restore({ id: "dog-1", name: "Mája" });
    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });
});
