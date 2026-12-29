import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

import { dogProfileKey } from "@/entities/dog/api/dogProfileQueryOptions";
import { eventsKey } from "@/entities/event/api/eventsQueryOptions";
import {
  subscriptionQueryOptions,
  type Subscription,
  type SubscriptionAction,
} from "@/entities/subscription/api/subscriptionQueryOptions";
import i18n from "@/i18n";
import { endpoint } from "@/test/endpoint";
import { createFreeSubscription } from "@/test/fixtures/subscription";
import { server } from "@/test/msw";

import { SubscriptionSettings } from "./SubscriptionSettings";

const subscription = endpoint("users/me/subscription");
const state = {
  data: createFreeSubscription(),
  save: vi.fn(),
  loadError: false,
  saveError: false,
};

const nextStatus: Partial<Record<SubscriptionAction, Subscription["status"]>> =
  {
    trial: "trial",
    cancel: "cancelled",
    failPayment: "pastDue",
  };

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return {
    ...render(
      <QueryClientProvider client={client}>
        <SubscriptionSettings userId="owner" />
      </QueryClientProvider>,
    ),
    client,
    user: userEvent.setup(),
  };
}

describe("subscription settings", () => {
  beforeEach(() => {
    state.data = createFreeSubscription();
    state.save.mockReset();
    state.loadError = false;
    state.saveError = false;
    server.use(
      http.get(endpoint("users/me/subscription/payments"), () =>
        HttpResponse.json([]),
      ),
      http.get(subscription, () =>
        state.loadError ? HttpResponse.error() : HttpResponse.json(state.data),
      ),
      http.post<never, { action: SubscriptionAction }>(
        subscription,
        async ({ request }) => {
          const body = await request.json();
          state.save(body);
          if (state.saveError) return HttpResponse.error();
          state.data = {
            ...state.data,
            status: nextStatus[body.action] ?? "active",
            trialUsed: true,
            trialEndsAt: "2026-12-01T00:00:00.000Z",
            paidUntil:
              body.action === "trial" ? null : "2027-12-01T00:00:00.000Z",
            graceEndsAt:
              body.action === "failPayment" ? "2027-12-08T00:00:00.000Z" : null,
            retryAt:
              body.action === "failPayment" ? "2026-12-04T00:00:00.000Z" : null,
            cardLast4: body.action === "changeCard" ? "5556" : "4242",
          };
          return HttpResponse.json(state.data);
        },
      ),
    );
  });

  it("rejects a malformed subscription before caching it", async () => {
    server.use(
      http.get(subscription, () =>
        HttpResponse.json({ ...state.data, status: "unknown" }),
      ),
    );
    const client = new QueryClient();
    const query = subscriptionQueryOptions("owner");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("shows Free usage and both Plus prices before the trial starts", async () => {
    setup();
    expect(
      await screen.findByText("You’ve reached both Free plan limits."),
    ).toBeVisible();
    expect(screen.getByRole("progressbar", { name: "Dogs" })).toHaveAttribute(
      "aria-valuetext",
      "1 of 1",
    );
    expect(
      screen.getByRole("progressbar", { name: "Goals in progress" }),
    ).toHaveAttribute("aria-valuetext", "2 of 2");
    const offer = within(
      screen.getByRole("region", { name: "Upgrade to Plus" }),
    );
    expect(offer.getByText("14 days free")).toBeVisible();
    expect(offer.getByText("CZK 69")).toBeVisible();
    expect(offer.getByText("or CZK 490 / year")).toBeVisible();
    expect(offer.getByText("Save CZK 338")).toBeVisible();
    expect(
      offer.getByText("Up to 5 dogs and unlimited goals in progress"),
    ).toBeVisible();
    expect(offer.getByText("Dog profile photo")).toBeVisible();
    expect(
      offer.getByRole("button", { name: "Try 14 days free" }),
    ).toBeEnabled();
  });

  it("shows Czech prices and live usage below the Free limits", async () => {
    await i18n.changeLanguage("cs");
    state.data = createFreeSubscription({ goals: 1 });
    setup();
    const offer = within(
      await screen.findByRole("region", { name: "Přejděte na Plus" }),
    );
    expect(screen.getByText("1 z 2")).toBeVisible();
    expect(
      screen.queryByText("Limity verze Zdarma máte plně využité."),
    ).not.toBeInTheDocument();
    expect(offer.getByText("69 Kč")).toBeVisible();
    expect(offer.getByText("nebo 490 Kč / rok")).toBeVisible();
    expect(offer.getByText("Ušetříte 338 Kč")).toBeVisible();
    expect(
      offer.getByRole("button", { name: "Vyzkoušet 14 dní zdarma" }),
    ).toBeEnabled();
  });

  it("opens checkout without offering another trial and submits the selected monthly plan", async () => {
    state.data = createFreeSubscription({ trialUsed: true });
    const { user } = setup();
    const offer = within(
      await screen.findByRole("region", { name: "Upgrade to Plus" }),
    );
    expect(offer.queryByText(/14 days/)).not.toBeInTheDocument();
    await user.click(offer.getByRole("button", { name: "Pay for Plus" }));
    const checkout = within(await screen.findByRole("dialog"));
    expect(
      checkout.getByRole("radio", { name: "Yearly · CZK 490" }),
    ).toBeChecked();
    await user.click(checkout.getByRole("radio", { name: "Monthly · CZK 69" }));
    await user.click(
      checkout.getByRole("button", { name: "Confirm mock payment" }),
    );
    await waitFor(() =>
      expect(state.save).toHaveBeenCalledWith({
        action: "pay",
        billingPeriod: "monthly",
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("article")).not.toBeInTheDocument(),
    );
  });

  it("starts a trial and makes the mock nature of checkout explicit", async () => {
    server.use(
      http.get(endpoint("users/me/subscription/payments"), () =>
        HttpResponse.json(
          state.data.status === "active"
            ? [
                {
                  id: 1,
                  date: "2026-11-17",
                  from: "2026-12-01",
                  through: "2027-11-30",
                  billingPeriod: "yearly",
                  amountCzk: 490,
                  paid: true,
                },
              ]
            : [],
        ),
      ),
    );
    const { user } = setup();
    expect(
      await screen.findByText(/Your Plus payments will appear here/),
    ).toBeVisible();
    await user.click(
      await screen.findByRole("button", { name: "Try 14 days free" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Pay for Plus" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Mock payment only. No money will be charged."),
    ).toBeVisible();
    expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm mock payment" }),
    );
    expect(await screen.findByText("Visa •••• 4242")).toBeVisible();
    expect(await screen.findByText("CZK 490")).toBeVisible();
    expect(screen.getByText("Plus yearly")).toBeVisible();
    expect(state.save).toHaveBeenLastCalledWith({
      action: "pay",
      billingPeriod: "yearly",
    });
  });

  it("confirms cancellation, retains the paid period, and resumes without checkout", async () => {
    state.data = {
      ...state.data,
      status: "active",
      paidUntil: "2027-12-01T00:00:00.000Z",
    };
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", { name: "Cancel subscription" }),
    );
    let dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        "Nothing will be deleted. Renew Plus to unlock everything.",
      ),
    ).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Keep Plus" }));
    expect(state.save).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await user.click(
      screen.getByRole("button", { name: "Cancel subscription" }),
    );
    dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Cancel subscription" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Resume subscription" }),
    );
    expect(
      await screen.findByRole("button", { name: "Cancel subscription" }),
    ).toBeVisible();
    expect(state.save).toHaveBeenLastCalledWith({
      action: "resume",
    });
  });

  describe("cancellation reason", () => {
    const openCancel = async () => {
      state.data = {
        ...state.data,
        status: "active",
        paidUntil: "2027-12-01T00:00:00.000Z",
      };
      const { user } = setup();
      await user.click(
        await screen.findByRole("button", { name: "Cancel subscription" }),
      );
      const dialog = await screen.findByRole("dialog");
      const confirm = () =>
        user.click(
          within(dialog).getByRole("button", { name: "Cancel subscription" }),
        );
      return { user, dialog, confirm };
    };

    it("cancels without a reason", async () => {
      const { dialog, confirm } = await openCancel();

      expect(
        within(dialog).getByRole("radiogroup", {
          name: "Why are you cancelling Plus? (optional)",
        }),
      ).toBeVisible();
      await confirm();

      await waitFor(() =>
        expect(state.save).toHaveBeenLastCalledWith({ action: "cancel" }),
      );
    });

    it("sends the missing feature the handler typed", async () => {
      const { user, dialog, confirm } = await openCancel();

      await user.click(
        within(dialog).getByRole("radio", {
          name: "A feature I need is missing",
        }),
      );
      const feature = within(dialog).getByRole("textbox", {
        name: "Which feature is missing? (optional)",
      });
      await user.type(feature, "Trainer sharing{ArrowLeft}{ArrowRight}");
      // Arrow keys move the caret in the field, not the picked reason.
      expect(
        within(dialog).getByRole("radio", {
          name: "A feature I need is missing",
        }),
      ).toBeChecked();
      await confirm();

      await waitFor(() =>
        expect(state.save).toHaveBeenLastCalledWith({
          action: "cancel",
          cancelReason: "missing_feature",
          cancelDetail: "Trainer sharing",
        }),
      );
    });

    it("keeps the picked reason and the text when Escape closes the dialog", async () => {
      const { user, dialog } = await openCancel();

      await user.click(
        within(dialog).getByRole("radio", { name: "Another reason" }),
      );
      await user.type(
        within(dialog).getByRole("textbox", { name: "Tell us why (optional)" }),
        "abc{Escape}",
      );

      await waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
      expect(state.save).not.toHaveBeenCalled();

      await user.click(
        screen.getByRole("button", { name: "Cancel subscription" }),
      );
      const reopened = within(await screen.findByRole("dialog"));
      expect(
        reopened.getByRole("radio", { name: "Another reason" }),
      ).toBeChecked();
      expect(
        reopened.getByRole("textbox", { name: "Tell us why (optional)" }),
      ).toHaveValue("abc");
    });

    it("starts with an empty answer after a successful cancellation", async () => {
      const { user, dialog, confirm } = await openCancel();
      await user.click(
        within(dialog).getByRole("radio", { name: "Another reason" }),
      );
      await confirm();
      await user.click(
        await screen.findByRole("button", { name: "Resume subscription" }),
      );
      await user.click(
        await screen.findByRole("button", { name: "Cancel subscription" }),
      );

      const reopened = within(await screen.findByRole("dialog"));
      for (const radio of reopened.getAllByRole("radio")) {
        expect(radio).not.toBeChecked();
      }
    });

    it("clears the reason and the text, then cancels without them", async () => {
      const { user, dialog, confirm } = await openCancel();
      const clear = { name: "Clear answer" };
      expect(
        within(dialog).queryByRole("button", clear),
      ).not.toBeInTheDocument();

      await user.click(
        within(dialog).getByRole("radio", { name: "Another reason" }),
      );
      await user.type(
        within(dialog).getByRole("textbox", { name: "Tell us why (optional)" }),
        "abc",
      );
      await user.click(within(dialog).getByRole("button", clear));

      const radios = within(dialog).getAllByRole("radio");
      for (const radio of radios) expect(radio).not.toBeChecked();
      expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
      // The button is gone, so focus moves back to the question.
      expect(radios[0]).toHaveFocus();
      await confirm();

      await waitFor(() =>
        expect(state.save).toHaveBeenLastCalledWith({ action: "cancel" }),
      );
    });

    it("counts the characters of another reason and drops the text when the reason changes", async () => {
      const { user, dialog, confirm } = await openCancel();

      await user.click(
        within(dialog).getByRole("radio", { name: "Another reason" }),
      );
      await user.type(
        within(dialog).getByRole("textbox", { name: "Tell us why (optional)" }),
        "abc",
      );
      expect(within(dialog).getByText("3/300")).toBeVisible();
      await user.click(
        within(dialog).getByRole("radio", {
          name: "It's too expensive for me",
        }),
      );
      expect(within(dialog).queryByRole("textbox")).not.toBeInTheDocument();
      await confirm();

      await waitFor(() =>
        expect(state.save).toHaveBeenLastCalledWith({
          action: "cancel",
          cancelReason: "too_expensive",
        }),
      );
    });
  });

  it("refreshes every plan-gated query after starting Plus from Settings", async () => {
    const { user, client } = setup();
    const planKeys = [dogProfileKey("owner"), eventsKey("owner")];
    for (const key of planKeys) client.setQueryData(key, []);
    await user.click(
      await screen.findByRole("button", { name: "Try 14 days free" }),
    );
    await waitFor(() => {
      for (const key of planKeys) {
        expect(client.getQueryState(key)?.isInvalidated).toBe(true);
      }
    });
    expect(
      client.getQueryData(subscriptionQueryOptions("owner").queryKey),
    ).toMatchObject({ status: "trial" });
  });

  it("keeps the payment dialog open on a declined first payment and charges nothing", async () => {
    state.data = {
      ...state.data,
      status: "trial",
      isPlus: true,
      trialUsed: true,
      trialEndsAt: "2026-12-01T00:00:00.000Z",
    };
    const { user } = setup();
    await user.click(
      await screen.findByRole("button", { name: "Pay for Plus" }),
    );
    const dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("radio", { name: "Declined payment" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm mock payment" }),
    );
    expect(within(dialog).getByText("Payment declined")).toBeVisible();
    expect(dialog).toBeVisible();
    expect(state.save).not.toHaveBeenCalled();
  });

  it("shows a failed renewal and recovers by changing the test card", async () => {
    state.data = {
      ...state.data,
      status: "active",
      isPlus: true,
      trialUsed: true,
      paidUntil: "2027-12-01T00:00:00.000Z",
      dogLimit: 5,
      goalLimit: null,
    };
    const { user } = setup();
    expect(await screen.findByText("1 of 5")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Change card" }));
    let dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("radio", { name: "Declined payment" }),
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm mock payment" }),
    );
    expect(await screen.findByText("Payment failed")).toBeVisible();
    expect(
      screen.getByText("Pay by 12/8/2027 or your plan will switch to Free."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Change card" }));
    dialog = await screen.findByRole("dialog");
    await user.click(
      within(dialog).getByRole("button", { name: "Confirm mock payment" }),
    );
    expect(await screen.findByText("Visa •••• 5556")).toBeVisible();
  });

  it("lets users retry loading and preserves the dialog after a save error", async () => {
    state.loadError = true;
    const { user } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load your subscription.",
    );
    state.loadError = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    state.saveError = true;
    await user.click(
      await screen.findByRole("button", { name: "Try 14 days free" }),
    );
    expect(
      await screen.findByText(
        "Could not update your subscription. Please try again.",
      ),
    ).toBeVisible();
    state.saveError = false;
    await user.click(screen.getByRole("button", { name: "Try 14 days free" }));
    await user.click(
      await screen.findByRole("button", { name: "Pay for Plus" }),
    );
    state.saveError = true;
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: "Confirm mock payment",
      }),
    );
    expect(
      await screen.findByText(
        "Could not update your subscription. Please try again.",
      ),
    ).toBeVisible();
    expect(screen.getByRole("dialog")).toBeVisible();
  });
});
