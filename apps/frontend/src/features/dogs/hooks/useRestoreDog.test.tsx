import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { subscriptionQueryOptions } from "@/entities/subscription/api/subscriptionQueryOptions";
import { api } from "@/lib/api-client";

import { useRestoreDog } from "./useRestoreDog";

vi.mock("@/lib/api-client", () => ({ api: { post: vi.fn(async () => ({})) } }));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));

describe("useRestoreDog", () => {
  it("refreshes the dog limit when an archive toast restores the dog after unmount", async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const { result, unmount } = renderHook(() => useRestoreDog(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    const restore = result.current.mutateAsync;
    unmount();
    await restore({ id: "dog-1", name: "Mája" });
    expect(api.post).toHaveBeenCalledWith("dogs/dog-1/restore");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: subscriptionQueryOptions("owner").queryKey,
    });
  });
});
