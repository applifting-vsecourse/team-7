import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LibraryItemDialog } from "./LibraryItemDialog";

afterEach(cleanup);

function setup() {
  const onOpenChange = vi.fn<(open: boolean) => void>();
  const user = userEvent.setup();
  render(
    <LibraryItemDialog
      isOpen
      withSteps
      onOpenChange={onOpenChange}
      title="Exercise"
      labels={{
        name: "Name",
        namePlaceholder: "Recall",
        text: "Description",
        textPlaceholder: "Practice recall",
      }}
      defaultValues={{ name: "Recall", text: "", steps: [] }}
      submitLabel="Save"
      isPending={false}
      onSubmit={async () => {}}
    />,
  );
  return { user, onOpenChange };
}

describe("library item dialog closing", () => {
  it("closes right away when nothing changed", async () => {
    const { user, onOpenChange } = setup();
    await user.keyboard("{Escape}");
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("asks before discarding a draft and keeps it when the user goes back", async () => {
    const { user, onOpenChange } = setup();
    await user.click(screen.getByRole("button", { name: "Add step" }));
    await user.type(
      screen.getByRole("textbox", { name: "Step 1" }),
      "Call once.",
    );

    // Escape from inside a step row is the accidental close the review hit.
    await user.keyboard("{Escape}");
    expect(
      await screen.findByRole("alertdialog", {
        name: "Discard unsaved changes?",
      }),
    ).toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Keep editing" }));
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("textbox", { name: "Step 1" })).toHaveValue(
      "Call once.",
    );

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });
});
