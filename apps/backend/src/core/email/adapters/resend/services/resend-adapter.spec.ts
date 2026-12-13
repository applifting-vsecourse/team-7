import { Logger } from "@nestjs/common";
import { afterEach, expect, it, vi } from "vitest";
import { ResendAdapter } from "./resend-adapter";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const adapter = new ResendAdapter({
  apiKey: "test-key",
  from: "from@example.test",
});

it("sends the configured message through Resend", async () => {
  send.mockResolvedValue({ error: null });
  await adapter.sendEmail("to@example.test", "Subject", "<p>Message</p>");
  expect(send).toHaveBeenCalledExactlyOnceWith({
    from: "from@example.test",
    to: "to@example.test",
    subject: "Subject",
    html: "<p>Message</p>",
  });
});

it("surfaces provider delivery errors to the caller", async () => {
  vi.spyOn(Logger.prototype, "error").mockImplementation(() => {});
  send.mockResolvedValue({ error: { message: "provider outage" } });
  await expect(
    adapter.sendEmail("to@example.test", "Subject", "Message"),
  ).rejects.toThrow("provider outage");
});
