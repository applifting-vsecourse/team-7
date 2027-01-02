import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";

import { paymentsQueryOptions } from "@/entities/subscription/api/paymentsQueryOptions";
import i18n from "@/i18n";
import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { PaymentHistory } from "./PaymentHistory";

const url = endpoint("users/me/subscription/payments");
const payment = {
  id: 1,
  date: "2027-01-03",
  from: "2027-01-01",
  through: "2027-01-31",
  amountCzk: 69,
  billingPeriod: "monthly",
  paid: true,
};

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const onPay = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <PaymentHistory userId="owner" onPay={onPay} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), onPay, client };
}

afterEach(() => {
  vi.restoreAllMocks();
});

it("shows twelve payments and reveals older ones on demand", async () => {
  const rows = Array.from({ length: 13 }, (_, index) => ({
    ...payment,
    id: 13 - index,
  }));
  server.use(http.get(url, () => HttpResponse.json(rows)));
  const { user } = setup();
  await screen.findByRole("button", { name: "Show older" });
  expect(screen.getAllByText("CZK 69")).toHaveLength(12);
  expect(screen.getAllByText("Jan 3, 2027")).toHaveLength(12);
  expect(screen.getAllByText(/Jan 1.*31, 2027/)).toHaveLength(12);
  await user.click(screen.getByRole("button", { name: "Show older" }));
  expect(screen.getAllByText("Paid")).toHaveLength(13);
  expect(
    screen.queryByRole("button", { name: "Show older" }),
  ).not.toBeInTheDocument();
});

it("keeps cached payments and pagination when a background refresh fails", async () => {
  const rows = Array.from({ length: 13 }, (_, index) => ({
    ...payment,
    id: index + 1,
  }));
  server.use(http.get(url, () => HttpResponse.json(rows)));
  const { client, user } = setup();
  await screen.findByRole("button", { name: "Show older" });
  server.use(http.get(url, () => HttpResponse.error()));
  await act(async () => {
    await client.refetchQueries();
  });
  expect(
    client.getQueryState(paymentsQueryOptions("owner").queryKey)?.status,
  ).toBe("error");
  await user.click(screen.getByRole("button", { name: "Show older" }));
  expect(screen.getAllByText("Paid")).toHaveLength(13);
});

it("rejects malformed rows and retries the payments request independently", async () => {
  server.use(
    http.get(url, () => HttpResponse.json([{ ...payment, amountCzk: "69" }])),
  );
  const { user } = setup();
  expect(await screen.findByText(/Could not load payments/)).toBeVisible();
  server.use(http.get(url, () => HttpResponse.json([])));
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(
    await screen.findByText(/Your Plus payments will appear here/),
  ).toBeVisible();
});

it("stacks Czech payment details on phones and only offers payment on the latest unpaid row", async () => {
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
    media: query,
    matches: query.includes("max-width"),
  }));
  await i18n.changeLanguage("cs");
  server.use(
    http.get(url, () =>
      HttpResponse.json([
        { ...payment, id: 2, paid: false },
        { ...payment, paid: false },
      ]),
    ),
  );
  const { user, onPay } = setup();
  const pay = await screen.findByRole("button", { name: "Zaplatit" });
  expect(screen.getAllByRole("columnheader")).toHaveLength(1);
  expect(screen.getAllByText("69 Kč")).toHaveLength(2);
  expect(screen.getAllByText(/Plus měsíčně ·/)).toHaveLength(2);
  expect(screen.getAllByText("Nezaplaceno")).toHaveLength(2);
  await user.click(pay);
  expect(onPay).toHaveBeenCalledOnce();
});
