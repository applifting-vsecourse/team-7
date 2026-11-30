import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { GoogleSignIn } from "@/features/auth/components/GoogleSignIn";
import { SignUpForm } from "@/features/auth/components/SignUpForm";
import { useRegistrationConsent } from "@/features/auth/hooks/useRegistrationConsent";
import { authClient } from "@/features/auth/lib/auth-client";

vi.mock("@/features/auth/lib/auth-client", () => ({
  authClient: { signIn: { social: vi.fn() } },
}));

function Registration({ onSubmit = vi.fn() }) {
  const consent = useRegistrationConsent();
  return (
    <>
      <SignUpForm isLoading={false} consent={consent} onSubmit={onSubmit} />
      <GoogleSignIn
        redirectTo="/overview"
        consent={consent}
        onError={vi.fn()}
      />
    </>
  );
}
const checkboxName = "I agree to the processing of personal data";

describe("registration consent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks email submission, focuses consent, preserves fields, and clears the alert when checked", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const view = render(<Registration onSubmit={onSubmit} />);
    const checkbox = screen.getByRole("checkbox", { name: checkboxName });
    expect(checkbox).not.toBeChecked();
    await user.type(screen.getByLabelText("Name"), "Handler");
    await user.type(screen.getByLabelText("Email"), "handler@example.com");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.type(screen.getByLabelText("Confirm password"), "password123");
    await user.click(screen.getByRole("button", { name: "Create account" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(checkbox).toHaveFocus();
    expect(checkbox).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Consent to personal data processing is missing",
    );
    expect(screen.getByLabelText("Email")).toHaveValue("handler@example.com");
    await user.click(checkbox);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce());
    view.unmount();
    render(<Registration />);
    expect(
      screen.getByRole("checkbox", { name: checkboxName }),
    ).not.toBeChecked();
  });

  it("uses the same consent for Google, including the error and focus", async () => {
    const user = userEvent.setup();
    vi.mocked(authClient.signIn.social).mockReturnValue(new Promise(() => {}));
    render(<Registration />);
    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    expect(authClient.signIn.social).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox", { name: checkboxName })).toHaveFocus();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: checkboxName }));
    await user.click(
      screen.getByRole("button", { name: "Continue with Google" }),
    );
    expect(authClient.signIn.social).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        additionalData: { consent: true },
      }),
    );
  });

  it("opens the dialog without toggling consent and closing never grants consent", async () => {
    const user = userEvent.setup();
    render(<Registration />);
    await user.click(
      screen.getByRole("link", { name: "processing of personal data" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Personal data processing" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "What data we process" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("checkbox", { name: checkboxName }),
    ).not.toBeChecked();
    const link = screen.getByRole("link", {
      name: "processing of personal data",
    });
    link.focus();
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("checkbox", { name: checkboxName }),
    ).not.toBeChecked();
  });

  it("blocks a direct form submit without consent", () => {
    const onSubmit = vi.fn();
    const view = render(<Registration onSubmit={onSubmit} />);
    fireEvent.submit(view.container.querySelector("form")!);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
