import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  cleanup,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { LibraryItemValues } from "@/entities/discipline/schemas/libraryItemSchema";
import type { ExerciseStep } from "@/lib/exerciseSteps";

import { LibraryItemDialog } from "./LibraryItemDialog";

afterEach(cleanup);

function setup(steps: ExerciseStep[] = []) {
  const save = vi.fn<(values: LibraryItemValues) => Promise<void>>(
    async () => {},
  );
  const user = userEvent.setup();
  render(
    <LibraryItemDialog
      isOpen
      withSteps
      onOpenChange={() => {}}
      title="Exercise"
      labels={{
        name: "Name",
        namePlaceholder: "Recall",
        text: "Description",
        textPlaceholder: "Practice recall",
      }}
      defaultValues={{ name: "Recall", text: "Keep the description.", steps }}
      submitLabel="Save"
      isPending={false}
      onSubmit={save}
    />,
  );
  return { user, save };
}

const first = {
  id: "f383d1a2-c606-4a11-8af1-fb0e995b2341",
  text: "Call once.",
};
const second = { id: "f383d1a2-c606-4a11-8af1-fb0e995b2342", text: "Reward." };

describe("exercise step editor", () => {
  it("focuses added rows, adds on Enter, and drops blanks without changing the description", async () => {
    const { user, save } = setup();
    expect(
      screen.getByText(/Break the exercise into steps/),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Add step" }));
    const input = screen.getByRole("textbox", { name: "Step 1" });
    expect(input).toHaveFocus();
    await user.type(input, "Call once.{Enter}");
    expect(screen.getByRole("textbox", { name: "Step 2" })).toHaveFocus();
    expect(save).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    const id = save.mock.calls[0]![0].steps![0]!.id;
    expect(id).toMatch(/^[a-f0-9-]{36}$/);
    expect(save).toHaveBeenCalledWith({
      name: "Recall",
      text: "Keep the description.",
      steps: [{ id, text: "Call once." }],
    });
  });

  it("reorders and deletes through the menu while retaining stable IDs", async () => {
    const { user, save } = setup([first, second]);
    await user.click(screen.getByRole("button", { name: "Step 1 menu" }));
    expect(screen.getByRole("menuitem", { name: "Move up" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await user.click(screen.getByRole("menuitem", { name: "Move down" }));
    expect(screen.getByRole("textbox", { name: "Step 1" })).toHaveValue(
      "Reward.",
    );
    await user.click(screen.getByRole("button", { name: "Step 2 menu" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete step" }));
    await waitFor(() =>
      expect(screen.getByRole("textbox", { name: "Step 1" })).toHaveFocus(),
    );
    await user.click(screen.getByRole("button", { name: "Step 1 menu" }));
    await user.click(screen.getByRole("menuitem", { name: "Delete step" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Add step" })).toHaveFocus(),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(expect.objectContaining({ steps: [] })),
    );
  });

  it("rejects an oversized step on submit and focuses the invalid text area", async () => {
    const { user, save } = setup([first]);
    const input = screen.getByRole("textbox", { name: "Step 1" });
    fireEvent.change(input, { target: { value: "x".repeat(312) } });
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        "A step can have up to 300 characters. It currently has 312.",
      ),
    ).toBeInTheDocument();
    expect(input).toHaveFocus();
    expect(save).not.toHaveBeenCalled();
  });

  it("explains why more than 30 steps can't be saved", async () => {
    const { user, save } = setup(
      Array.from({ length: 31 }, () => ({
        id: crypto.randomUUID(),
        text: "Step",
      })),
    );
    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "An exercise can have up to 30 steps.",
    );
    expect(save).not.toHaveBeenCalled();
  });

  it("limits editing to 30 steps and enables adding again after removal", async () => {
    const { user } = setup(
      Array.from({ length: 30 }, () => ({
        id: crypto.randomUUID(),
        text: "Step",
      })),
    );
    expect(screen.getByRole("button", { name: "Add step" })).toBeDisabled();
    expect(
      screen.getByText("The exercise has the maximum of 30 steps"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Step 30 menu" }));
    await user.click(
      within(screen.getByRole("menu")).getByRole("menuitem", {
        name: "Delete step",
      }),
    );
    expect(screen.getByRole("button", { name: "Add step" })).toBeEnabled();
  });
});
