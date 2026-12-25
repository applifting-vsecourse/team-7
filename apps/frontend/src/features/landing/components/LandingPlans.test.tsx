import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  retainSearchParams,
  RouterProvider,
} from "@tanstack/react-router";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ROUTES } from "@/app/routes";

import { LandingPlans } from "./LandingPlans";

const renderPlans = async () => {
  const root = createRootRoute({
    validateSearch: (search: Record<string, unknown>): { lng?: string } =>
      typeof search.lng === "string" ? { lng: search.lng } : {},
    search: { middlewares: [retainSearchParams(["lng"])] },
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: ROUTES.home,
    component: LandingPlans,
  });
  const signup = createRoute({
    getParentRoute: () => root,
    path: ROUTES.signup,
  });
  const router = createRouter({
    routeTree: root.addChildren([home, signup]),
    history: createMemoryHistory({ initialEntries: ["/?lng=en"] }),
  });
  render(<RouterProvider router={router} />);
  const [free, plus] = await screen.findAllByRole("article");
  return { free: within(free!), plus: within(plus!) };
};

describe("LandingPlans", () => {
  it("shows the free plan with its limits and no time limit", async () => {
    const { free } = await renderPlans();

    expect(free.getByRole("heading", { name: "Free" })).toBeInTheDocument();
    expect(free.getByText("CZK 0")).toBeInTheDocument();
    expect(free.getByText("No time limit")).toBeInTheDocument();
    expect(free.getByText("1 dog")).toBeInTheDocument();
    expect(free.getByText("2 goals in progress")).toBeInTheDocument();
  });

  it("prices Plus monthly and yearly with the saving and the free trial", async () => {
    const { plus } = await renderPlans();

    expect(plus.getByRole("heading", { name: "Plus" })).toBeInTheDocument();
    expect(plus.getByText("14 days free")).toBeInTheDocument();
    expect(plus.getByText("CZK 69")).toBeInTheDocument();
    expect(plus.getByText("or CZK 490 / year")).toBeInTheDocument();
    expect(plus.getByText("Save CZK 338")).toBeInTheDocument();
    expect(
      plus.getByText("Up to 5 dogs and unlimited goals in progress"),
    ).toBeInTheDocument();
  });

  it("lists sharing a dog's progress only under Plus", async () => {
    const { free, plus } = await renderPlans();
    const sharing = "Share your dog's progress with a link";

    expect(plus.getByText(sharing)).toBeInTheDocument();
    expect(free.queryByText(sharing)).not.toBeInTheDocument();
  });

  it("sends the trial call to action to sign-up and keeps the language", async () => {
    const { free, plus } = await renderPlans();

    expect(
      plus.getByRole("link", { name: "Try 14 days free" }),
    ).toHaveAttribute("href", "/signup?lng=en");
    expect(free.queryByRole("link")).not.toBeInTheDocument();
  });
});
