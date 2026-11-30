import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { describe, expect, it, vi } from "vitest";
import { mock, mockDeep } from "vitest-mock-extended";
import { PrismaService } from "@/core/prisma/prisma.service";
import type { User, Verification } from "@/generated/prisma/client";
import { createUser } from "@/scripts/seed/seed/create-user";
import { betterAuthCoreConfig } from "@/shared/auth/config/better-auth.config";
import { CONSENT_VERSION, registrationConsent } from "./registration-consent";

const origin = "http://localhost:3000";
const baseURL = "http://localhost:4050";
const cookieHeader = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

const providerId = "google";

async function setup() {
  const prisma = mockDeep<PrismaService>();
  const pending = new Map<string, Verification>();
  prisma.verification.create.mockImplementation(({ data }) => {
    const record = data as Verification;
    pending.set(record.id, record);
    return Promise.resolve(record) as ReturnType<
      typeof prisma.verification.create
    >;
  });
  prisma.verification.findFirst.mockImplementation(
    ({ where } = {}) =>
      Promise.resolve(
        [...pending.values()].find(
          (value) =>
            value.identifier === where?.identifier &&
            value.expiresAt > new Date(),
        ) ?? null,
      ) as ReturnType<typeof prisma.verification.findFirst>,
  );
  prisma.verification.deleteMany.mockImplementation(({ where } = {}) => {
    let count = 0;
    for (const [id, value] of pending) {
      if (where?.id === id || where?.identifier === value.identifier) {
        pending.delete(id);
        count++;
      }
    }
    return Promise.resolve({ count }) as ReturnType<
      typeof prisma.verification.deleteMany
    >;
  });
  const consent = registrationConsent(prisma);
  const db: Record<string, Record<string, unknown>[]> = {
    user: [],
    account: [],
    session: [],
    verification: [],
  };
  const auth = betterAuth({
    ...betterAuthCoreConfig,
    baseURL,
    secret: "test-secret-with-at-least-thirty-two-characters",
    trustedOrigins: [origin],
    database: memoryAdapter(db),
    databaseHooks: consent.databaseHooks,
    plugins: [consent.plugin],
    socialProviders: {
      google: {
        clientId: "test-client",
        clientSecret: "test-secret",
        getAccountFields: consent.captureAccount,
      },
    },
    logger: { disabled: true },
  });
  const context = await auth.$context;
  const provider = context.socialProviders.find(
    (value) => value.id === providerId,
  )!;
  provider.validateAuthorizationCode = vi.fn().mockResolvedValue({
    accessToken: "private-provider-token",
    accessTokenExpiresAt: new Date(Date.now() + 3600000),
  });
  provider.getUserInfo = vi.fn().mockResolvedValue({
    user: {
      id: `${providerId}-id`,
      name: "Handler",
      email: "handler@example.com",
      emailVerified: true,
    },
    data: { sub: `${providerId}-id` },
  });
  const request = (path: string, body?: unknown, cookie?: string) =>
    auth.handler(
      new Request(`${baseURL}/api/auth${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          origin,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
    );
  const oauth = async (accepted = false) => {
    const start = await request("/sign-in/social", {
      provider: providerId,
      callbackURL: `${origin}/overview?lng=cs`,
      additionalData: { consent: accepted },
    });
    const { url } = (await start.json()) as { url: string };
    const state = new URL(url).searchParams.get("state");
    return request(
      `/callback/${providerId}?code=test-code&state=${state}`,
      undefined,
      cookieHeader(start),
    );
  };
  return { request, oauth, pending, db, auth, prisma };
}

describe("registration consent enforcement", () => {
  it("creates seeded accounts through the same enforced consent gate", async () => {
    const { auth, prisma, db } = await setup();
    const seeded = mock<User>({ id: "seeded-user" });
    prisma.user.findFirst.mockResolvedValue(seeded);
    prisma.user.update.mockResolvedValue(seeded);

    await createUser(prisma, auth, {
      name: "Seeded handler",
      email: "seeded@example.com",
      password: "password123",
      role: "admin",
    });

    expect(db.user).toHaveLength(1);
    expect(db.user![0]).toMatchObject({
      email: "seeded@example.com",
      consentVersion: CONSENT_VERSION,
      consentedAt: expect.any(Date),
    });
    expect(db.account).toHaveLength(1);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: seeded.id },
      data: { emailVerified: true, role: "admin" },
    });
  });

  it.each([undefined, false, "true", 1])(
    "rejects email signup with consent %s without creating any account",
    async (consent) => {
      const { request, db } = await setup();
      const response = await request("/sign-up/email", {
        name: "Handler",
        email: "handler@example.com",
        password: "password123",
        consent,
      });
      expect(response.status, await response.clone().text()).toBe(403);
      expect(await response.json()).toMatchObject({ code: "CONSENT_REQUIRED" });
      expect(db.user).toHaveLength(0);
      expect(db.account).toHaveLength(0);
      expect(db.session).toHaveLength(0);
    },
  );

  it("records server-owned consent and lets existing email users sign in without reconsenting", async () => {
    const { request, db } = await setup();
    const response = await request("/sign-up/email", {
      name: "Handler",
      email: "handler@example.com",
      password: "password123",
      consent: true,
    });
    expect(response.status, await response.clone().text()).toBe(200);
    expect(db.user![0]).toMatchObject({
      consentVersion: CONSENT_VERSION,
      consentedAt: expect.any(Date),
    });
    const login = await request("/sign-in/email", {
      email: "handler@example.com",
      password: "password123",
    });
    expect(login.status).toBe(200);
  });

  it("carries registration consent through Google OAuth and skips completion", async () => {
    const { oauth, db, pending } = await setup();
    const response = await oauth(true);
    expect(response.headers.get("location")).toBe(`${origin}/overview?lng=cs`);
    expect(db.user![0]).toMatchObject({
      consentVersion: CONSENT_VERSION,
      consentedAt: expect.any(Date),
    });
    expect(db.account).toHaveLength(1);
    expect(pending.size).toBe(0);
  });

  it("defers Google signup, survives refresh, enforces consent, and completes only once", async () => {
    const { oauth, request, db, pending } = await setup();
    const response = await oauth();
    expect(response.headers.get("location")).toBe(
      `${origin}/signup?lng=cs&complete=true`,
    );
    expect(db.user).toHaveLength(0);
    expect(db.account).toHaveLength(0);
    expect(db.session).toHaveLength(0);
    expect(pending.size).toBe(1);
    expect([...pending.values()][0]!.value).not.toContain(
      "private-provider-token",
    );
    const cookie = cookieHeader(response);
    for (let i = 0; i < 2; i++) {
      const info = await request("/pending-consent", undefined, cookie);
      expect(await info.json()).toEqual({
        email: "handler@example.com",
        provider: providerId,
      });
      expect(info.headers.get("cache-control")).toBe("no-store");
    }
    expect(
      (await request("/complete-consent", { consent: false }, cookie)).status,
    ).toBe(403);
    expect(db.user).toHaveLength(0);
    const completed = await request(
      "/complete-consent",
      { consent: true },
      cookie,
    );
    expect(completed.status).toBe(200);
    expect(await completed.json()).toEqual({
      callbackURL: `${origin}/overview?lng=cs`,
    });
    expect(db.user![0]).toMatchObject({
      consentVersion: CONSENT_VERSION,
      consentedAt: expect.any(Date),
    });
    expect(db.account![0]).toMatchObject({
      providerId,
      accountId: `${providerId}-id`,
    });
    expect(db.session).toHaveLength(1);
    expect(pending.size).toBe(0);
    expect(
      (await request("/complete-consent", { consent: true }, cookie)).status,
    ).toBe(401);
    const signIn = await oauth();
    expect(signIn.headers.get("location")).toBe(`${origin}/overview?lng=cs`);
    expect(pending.size).toBe(0);
    expect(db.user).toHaveLength(1);
  });

  it("cancels Google without leaving a user and rejects expired or forged pending credentials", async () => {
    const { oauth, request, pending, db } = await setup();
    const response = await oauth();
    const cookie = cookieHeader(response);
    expect((await request("/cancel-consent", {}, cookie)).status).toBe(200);
    expect(pending.size).toBe(0);
    expect(
      (await request("/complete-consent", { consent: true }, cookie)).status,
    ).toBe(401);
    const next = await oauth();
    for (const record of pending.values()) record.expiresAt = new Date(0);
    expect(
      (
        await request(
          "/complete-consent",
          { consent: true },
          cookieHeader(next),
        )
      ).status,
    ).toBe(401);
    expect(
      (
        await request(
          "/complete-consent",
          { consent: true },
          "better-auth.pending_consent=forged",
        )
      ).status,
    ).toBe(401);
    expect(db.user).toHaveLength(0);
    expect(db.account).toHaveLength(0);
  });
});
