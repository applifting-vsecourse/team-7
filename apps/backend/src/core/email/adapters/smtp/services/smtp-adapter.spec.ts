import { afterEach, expect, it, vi } from "vitest";
import { SMTPAdapter } from "./smtp-adapter";

const { createTransport, sendMail } = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));
vi.mock("nodemailer", () => ({ createTransport }));

afterEach(() => {
  vi.resetAllMocks();
});

it("configures SMTP transport and sends from the configured address", async () => {
  createTransport.mockReturnValue({ sendMail });
  const adapter = new SMTPAdapter({
    host: "smtp.example.test",
    port: 465,
    secure: true,
    user: "from@example.test",
    pass: "test",
  });
  await adapter.sendEmail("to@example.test", "Subject", "Message");

  expect(createTransport).toHaveBeenCalledExactlyOnceWith({
    host: "smtp.example.test",
    port: 465,
    secure: true,
    auth: { user: "from@example.test", pass: "test" },
  });
  expect(sendMail).toHaveBeenCalledExactlyOnceWith({
    from: "from@example.test",
    to: "to@example.test",
    subject: "Subject",
    html: "Message",
  });
});
