import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { NotFound } from "@/components/Error/NotFound";
import { HeaderMenu } from "@/components/Header/HeaderMenu";
import { Route as RootRoute } from "@/routes/__root";

const state = vi.hoisted(() => ({
  user: null as { name: string; role?: string } | null,
  isPending: false,
  mutate: vi.fn(),
  startTour: vi.fn(),
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: state.user }),
}));
vi.mock("@/features/onboarding/hooks/useTour", () => ({
  useTour: () => ({ go: state.startTour }),
}));
vi.mock("@/features/auth/hooks/useSignOut", () => ({
  useSignOut: () => ({ isPending: state.isPending, mutate: state.mutate }),
}));

function renderNavigation(initialEntry = "/") {
  const root = createRootRoute({
    component: Outlet,
    validateSearch: RootRoute.options.validateSearch,
    search: RootRoute.options.search,
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <>
        <HeaderMenu />
        <NotFound />
      </>
    ),
  });
  const login = createRoute({
    getParentRoute: () => root,
    path: "/login",
    component: () => <p>Login destination</p>,
  });
  const settings = createRoute({
    getParentRoute: () => root,
    path: "/settings",
    component: () => <p>Settings destination</p>,
  });
  const subscription = createRoute({
    getParentRoute: () => root,
    path: "/subscription",
    component: () => <p>Subscription destination</p>,
  });
  const analytics = createRoute({
    getParentRoute: () => root,
    path: "/admin/analytics",
    component: () => <p>Analytics destination</p>,
  });
  const router = createRouter({
    routeTree: root.addChildren([
      home,
      login,
      settings,
      subscription,
      analytics,
    ]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  });
  render(<RouterProvider router={router} />);
  return router;
}

describe("user menu and navigation", () => {
  beforeEach(() => {
    state.user = { name: "Test Duck" };
    state.isPending = false;
    state.mutate.mockClear();
  });

  it("opens by keyboard, dismisses with Escape, returns focus, and signs out", async () => {
    const user = userEvent.setup();
    renderNavigation();
    const trigger = await screen.findByRole("button", { name: "User menu" });
    act(() => trigger.focus());
    await user.keyboard("{ArrowDown}");
    expect(
      await screen.findByRole("menuitem", { name: "Settings" }),
    ).toHaveFocus();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    await user.keyboard("{ArrowDown}{End}{Enter}");
    await waitFor(() => expect(state.mutate).toHaveBeenCalledOnce());
  });

  it("hides product analytics from users without the admin role", async () => {
    const user = userEvent.setup();
    renderNavigation();
    await user.click(await screen.findByRole("button", { name: "User menu" }));
    await screen.findByRole("menuitem", { name: "Settings" });
    expect(
      screen.queryByRole("menuitem", { name: "Analytics" }),
    ).not.toBeInTheDocument();
  });

  it("links admins to product analytics", async () => {
    state.user = { name: "Admin Duck", role: "admin" };
    const user = userEvent.setup();
    renderNavigation();
    await user.click(await screen.findByRole("button", { name: "User menu" }));
    const analytics = await screen.findByRole("menuitem", {
      name: "Analytics",
    });
    expect(analytics).toHaveAttribute("href", "/admin/analytics");
    await user.click(analytics);
    expect(
      await screen.findByText("Analytics destination"),
    ).toBeInTheDocument();
  });

  it("shows the account name in the user menu", async () => {
    renderNavigation();
    await userEvent.click(
      await screen.findByRole("button", { name: "User menu" }),
    );
    expect(await screen.findByText("Test Duck")).toBeInTheDocument();
  });

  it("starts the guide again from the user menu (O13)", async () => {
    renderNavigation();
    await userEvent.click(
      await screen.findByRole("button", { name: "User menu" }),
    );
    await userEvent.click(
      await screen.findByRole("menuitem", { name: "Start the guide" }),
    );
    expect(state.startTour).toHaveBeenCalledWith("welcome");
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("disables sign-out while the mutation is pending", async () => {
    state.isPending = true;
    renderNavigation();
    await userEvent.click(
      await screen.findByRole("button", { name: "User menu" }),
    );
    const item = await screen.findByRole("menuitem", { name: "Sign out" });
    expect(item).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(item);
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it("renders button-looking navigation as real anchors and navigates", async () => {
    state.user = null;
    renderNavigation();
    const signIn = await screen.findByRole("link", { name: "Sign in" });
    expect(signIn).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Go home" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
    await userEvent.click(signIn);
    expect(await screen.findByText("Login destination")).toBeInTheDocument();
  });

  it.each(["cs", "en"])(
    "opens settings as an anchor and retains %s without signing out",
    async (language) => {
      const router = renderNavigation(`/?lng=${language}`);
      await userEvent.click(
        await screen.findByRole("button", { name: "User menu" }),
      );
      const settings = await screen.findByRole("menuitem", {
        name: "Settings",
      });
      expect(
        screen.getByRole("menuitem", { name: "Subscription" }),
      ).toHaveAttribute("href", `/subscription?lng=${language}`);
      expect(settings.tagName).toBe("A");
      expect(settings).toHaveAttribute("href", `/settings?lng=${language}`);
      await userEvent.click(settings);
      expect(
        await screen.findByText("Settings destination"),
      ).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ lng: language });
      expect(state.mutate).not.toHaveBeenCalled();
    },
  );

  it.each(["cs", "en"])(
    "keeps the %s URL language preference through internal links",
    async (language) => {
      state.user = null;
      const router = renderNavigation(`/?lng=${language}`);
      const signIn = await screen.findByRole("link", { name: "Sign in" });
      expect(signIn).toHaveAttribute("href", `/login?lng=${language}`);
      expect(screen.getByRole("link", { name: "Go home" })).toHaveAttribute(
        "href",
        `/?lng=${language}`,
      );
      await userEvent.click(signIn);
      expect(await screen.findByText("Login destination")).toBeInTheDocument();
      expect(router.state.location.search).toEqual({ lng: language });
    },
  );
});
