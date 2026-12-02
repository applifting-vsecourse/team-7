import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createStore, Provider } from "jotai";
import { describe, expect, it, vi } from "vitest";

import { selectedDogIdsAtom } from "../atoms/selectedDogIdsAtom";
import { DogFilter } from "./DogFilter";

const media = vi.hoisted(() => ({ mobile: true }));
vi.mock("@heroui/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@heroui/react")>()),
  useMediaQuery: () => media.mobile,
}));
vi.mock("@/features/auth/hooks/useSession", () => ({
  useSession: () => ({ user: { id: "owner" } }),
}));
const dogs = vi.hoisted(() => ({
  list: [
    { id: "a", name: "Mája" },
    { id: "b", name: "Bára" },
    { id: "c", name: "Rex" },
  ],
}));
vi.mock("@/features/dogs/hooks/useDogs", () => ({
  useDogs: () => ({
    data: dogs.list,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

function renderFilter() {
  const store = createStore();
  render(
    <Provider store={store}>
      <DogFilter />
    </Provider>,
  );
  return store;
}

describe("dog filter on a phone (US-018)", () => {
  it("is one button that opens the choice in a drawer", async () => {
    const user = userEvent.setup();
    const store = renderFilter();
    await user.click(
      screen.getByRole("button", { name: "Dog filter: All dogs" }),
    );
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("checkbox", { name: "Rex" }));
    expect(store.get(selectedDogIdsAtom)).toEqual(["a", "b"]);
    await user.click(within(drawer).getByRole("button", { name: "Done" }));
    expect(
      screen.getByRole("button", { name: "Dog filter: Mája, Bára" }),
    ).toBeInTheDocument();
  });

  it("names a larger selection by its count", () => {
    dogs.list = [
      ...dogs.list,
      { id: "d", name: "Ťapka" },
      { id: "e", name: "Max" },
    ];
    const store = createStore();
    store.set(selectedDogIdsAtom, ["a", "b", "c"]);
    render(
      <Provider store={store}>
        <DogFilter />
      </Provider>,
    );
    expect(
      screen.getByRole("button", { name: "Dog filter: 3 dogs" }),
    ).toBeInTheDocument();
  });

  it("hides the filter for a single dog", () => {
    dogs.list = [{ id: "a", name: "Mája" }];
    renderFilter();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
