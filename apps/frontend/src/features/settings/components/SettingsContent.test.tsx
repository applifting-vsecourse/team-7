import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";

import { endpoint } from "@/test/endpoint";
import { server } from "@/test/msw";

import { userSettingsQueryOptions } from "@/features/settings/api/userSettingsQueryOptions";

import { SettingsContent } from "./SettingsContent";

const state = { enabled: true, loadError: false, saveError: false };
const settings = endpoint("users/me/settings");

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <SettingsContent userId="owner" />
    </QueryClientProvider>,
  );
  return { ...view, client, user: userEvent.setup() };
}

describe("email notification settings", () => {
  beforeEach(() => {
    state.enabled = true;
    state.loadError = false;
    state.saveError = false;

    server.use(
      http.get(settings, () =>
        state.loadError
          ? HttpResponse.error()
          : HttpResponse.json({ emailNotificationsEnabled: state.enabled }),
      ),
      http.patch<never, { emailNotificationsEnabled: boolean }>(
        settings,
        async ({ request }) => {
          if (state.saveError) return HttpResponse.error();
          const body = await request.json();
          state.enabled = body.emailNotificationsEnabled;
          return HttpResponse.json(body);
        },
      ),
    );
  });

  it("loads the saved preference, opts out, and can opt back in after revisiting", async () => {
    const first = setup();
    const checkbox = await screen.findByRole("checkbox", {
      name: "Receive email notifications",
    });
    expect(checkbox).toBeChecked();
    await first.user.click(checkbox);
    await waitFor(() => expect(checkbox).toBeEnabled());
    expect(checkbox).not.toBeChecked();
    first.unmount();

    const second = setup();
    const savedCheckbox = await screen.findByRole("checkbox", {
      name: "Receive email notifications",
    });
    expect(savedCheckbox).not.toBeChecked();
    await second.user.click(savedCheckbox);
    await waitFor(() => expect(savedCheckbox).toBeEnabled());
    expect(savedCheckbox).toBeChecked();
    second.unmount();

    setup();
    expect(
      await screen.findByRole("checkbox", {
        name: "Receive email notifications",
      }),
    ).toBeChecked();
  });

  it("keeps failed edits when a background refetch arrives", async () => {
    state.saveError = true;
    const { user, client } = setup();
    const checkbox = await screen.findByRole("checkbox", {
      name: "Receive email notifications",
    });
    await user.click(checkbox);
    await screen.findByRole("alert");
    await client.invalidateQueries({ queryKey: ["userSettings", "owner"] });
    expect(checkbox).not.toBeChecked();
    expect(state.enabled).toBe(true);
  });

  it("rejects a malformed preference before caching it", async () => {
    server.use(
      http.get(settings, () =>
        HttpResponse.json({ emailNotificationsEnabled: "yes" }),
      ),
    );
    const client = new QueryClient();
    const query = userSettingsQueryOptions("owner");
    await expect(client.fetchQuery(query)).rejects.toBeInstanceOf(ZodError);
    expect(client.getQueryData(query.queryKey)).toBeUndefined();
  });

  it("shows load failures and retries", async () => {
    state.loadError = true;
    const { user } = setup();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load settings.",
    );
    state.loadError = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("checkbox", {
        name: "Receive email notifications",
      }),
    ).toBeChecked();
  });

  it("keeps the edited value after a failed save and allows retry", async () => {
    state.saveError = true;
    const { user } = setup();
    const checkbox = await screen.findByRole("checkbox", {
      name: "Receive email notifications",
    });
    await user.click(checkbox);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not save settings.",
    );
    expect(checkbox).not.toBeChecked();
    expect(state.enabled).toBe(true);
    state.saveError = false;
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(state.enabled).toBe(false));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
  });
});
