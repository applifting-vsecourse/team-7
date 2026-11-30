import type {
  BetterAuthOptions,
  BetterAuthPlugin,
  OAuth2Tokens,
  OAuth2UserInfo,
} from "better-auth";
import {
  APIError,
  addOAuthServerContext,
  createAuthEndpoint,
  createAuthMiddleware,
  getOAuthState,
} from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { handleOAuthUserInfo } from "better-auth/oauth2";
import { createHash, randomBytes } from "node:crypto";
import { PrismaService } from "@/core/prisma/prisma.service";

export const CONSENT_VERSION = "2026-11-29";
const lifetime = 15 * 60;
type Pending = Parameters<typeof handleOAuthUserInfo>[1];
const identifier = (secret: string) =>
  `registration-consent:${createHash("sha256").update(secret).digest("hex")}`;

/** BetterAuth extension: defer provisioning, never create a provisional user. */
export function registrationConsent(prisma: PrismaService) {
  // The parsed state object is local to the callback request. Nothing survives
  // in memory after it ends, and concurrent OAuth flows cannot share tokens.
  const callbacks = new WeakMap<
    object,
    { tokens: OAuth2Tokens; userInfo: OAuth2UserInfo }
  >();
  const captureAccount = async (
    tokens: OAuth2Tokens,
    userInfo: OAuth2UserInfo,
  ) => {
    const state = await getOAuthState();
    if (state) callbacks.set(state, { tokens, userInfo });
    return {};
  };

  const databaseHooks: BetterAuthOptions["databaseHooks"] = {
    user: {
      create: {
        before: async (user, ctx) => {
          if (!ctx)
            throw new APIError("FORBIDDEN", {
              code: "CONSENT_REQUIRED",
              message: "Consent is required",
            });
          const state = await getOAuthState();
          const consent = state?.serverContext?.registrationConsent;
          const accepted =
            consent &&
            typeof consent === "object" &&
            "version" in consent &&
            consent.version === CONSENT_VERSION &&
            "at" in consent &&
            typeof consent.at === "string"
              ? new Date(consent.at)
              : (ctx.path === "/sign-up/email" ||
                    ctx.path === "/complete-consent") &&
                  ctx.body?.consent === true
                ? new Date()
                : null;
          if (accepted && Number.isFinite(accepted.getTime())) {
            return {
              data: {
                ...user,
                consentedAt: accepted,
                consentVersion: CONSENT_VERSION,
              },
            };
          }
          const callback = state ? callbacks.get(state) : undefined;
          if (callback && state && ctx.path.startsWith("/callback/")) {
            const { tokens, userInfo } = callback;
            const providerId = ctx.params?.id;
            if (typeof providerId !== "string") {
              throw new APIError("BAD_REQUEST", {
                message: "Missing OAuth provider",
              });
            }
            const pending: Pending = {
              userInfo: {
                id: String(userInfo.id),
                name: user.name,
                email: user.email,
                emailVerified: user.emailVerified,
                image: user.image,
              },
              account: {
                providerId,
                accountId: String(userInfo.id),
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
                idToken: tokens.idToken,
                accessTokenExpiresAt: tokens.accessTokenExpiresAt,
                refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
                scope: tokens.scopes?.join(" "),
              },
              callbackURL: state.callbackURL,
              source: { method: "oauth", oauth: { providerId } },
            };
            const cookie = ctx.context.createAuthCookie("pending_consent", {
              maxAge: lifetime,
            });
            const previous = await ctx.getSignedCookie(
              cookie.name,
              ctx.context.secret,
            );
            if (previous)
              await prisma.verification.deleteMany({
                where: { identifier: identifier(previous) },
              });
            const secret = randomBytes(32).toString("base64url");
            // Use the root Prisma client: this record must survive the aborted
            // provisioning transaction. Tokens are encrypted and never sent to JS.
            await prisma.verification.create({
              data: {
                id: randomBytes(16).toString("hex"),
                identifier: identifier(secret),
                value: await symmetricEncrypt({
                  key: ctx.context.secret,
                  data: JSON.stringify(pending),
                }),
                expiresAt: new Date(Date.now() + lifetime * 1000),
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            });
            await ctx.setSignedCookie(
              cookie.name,
              secret,
              ctx.context.secret,
              cookie.attributes,
            );
            const url = new URL("/signup", state.callbackURL);
            const language = new URL(state.callbackURL).searchParams.get("lng");
            if (language) url.searchParams.set("lng", language);
            url.searchParams.set("complete", "true");
            throw ctx.redirect(url.href);
          }
          throw new APIError("FORBIDDEN", {
            code: "CONSENT_REQUIRED",
            message: "Consent is required",
          });
        },
      },
    },
  };

  const plugin = {
    id: "registration-consent",
    hooks: {
      before: [
        {
          matcher: (ctx) => ctx.path === "/sign-in/social",
          handler: createAuthMiddleware(async (ctx) => {
            if (ctx.body?.additionalData?.consent === true) {
              await addOAuthServerContext({
                registrationConsent: {
                  version: CONSENT_VERSION,
                  at: new Date().toISOString(),
                },
              });
            }
          }),
        },
      ],
    },
    endpoints: {
      pendingConsent: createAuthEndpoint(
        "/pending-consent",
        { method: "GET" },
        async (ctx) => {
          ctx.setHeader("Cache-Control", "no-store");
          const cookie = ctx.context.createAuthCookie("pending_consent");
          const secret = await ctx.getSignedCookie(
            cookie.name,
            ctx.context.secret,
          );
          const record = secret
            ? await prisma.verification.findFirst({
                where: {
                  identifier: identifier(secret),
                  expiresAt: { gt: new Date() },
                },
              })
            : null;
          if (!record) return ctx.json(null);
          const pending = JSON.parse(
            await symmetricDecrypt({
              key: ctx.context.secret,
              data: record.value,
            }),
          ) as Pending;
          return ctx.json({
            email: pending.userInfo.email,
            provider: pending.account.providerId,
          });
        },
      ),
      cancelConsent: createAuthEndpoint(
        "/cancel-consent",
        { method: "POST" },
        async (ctx) => {
          const cookie = ctx.context.createAuthCookie("pending_consent");
          const secret = await ctx.getSignedCookie(
            cookie.name,
            ctx.context.secret,
          );
          if (secret)
            await prisma.verification.deleteMany({
              where: { identifier: identifier(secret) },
            });
          ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
          return ctx.json({ success: true });
        },
      ),
      completeConsent: createAuthEndpoint(
        "/complete-consent",
        { method: "POST" },
        async (ctx) => {
          if (ctx.body?.consent !== true)
            throw new APIError("FORBIDDEN", {
              code: "CONSENT_REQUIRED",
              message: "Consent is required",
            });
          const cookie = ctx.context.createAuthCookie("pending_consent");
          const secret = await ctx.getSignedCookie(
            cookie.name,
            ctx.context.secret,
          );
          const record = secret
            ? await prisma.verification.findFirst({
                where: {
                  identifier: identifier(secret),
                  expiresAt: { gt: new Date() },
                },
              })
            : null;
          if (!record)
            throw new APIError("UNAUTHORIZED", {
              code: "CONSENT_EXPIRED",
              message: "Registration expired",
            });
          // Claim once across concurrent requests and server instances.
          const claimed = await prisma.verification.deleteMany({
            where: { id: record.id },
          });
          if (!claimed.count)
            throw new APIError("UNAUTHORIZED", {
              code: "CONSENT_EXPIRED",
              message: "Registration expired",
            });
          const pending = JSON.parse(
            await symmetricDecrypt({
              key: ctx.context.secret,
              data: record.value,
            }),
          ) as Pending;
          for (const key of [
            "accessTokenExpiresAt",
            "refreshTokenExpiresAt",
          ] as const) {
            if (pending.account[key])
              pending.account[key] = new Date(pending.account[key]!);
          }
          const result = await handleOAuthUserInfo(ctx, pending);
          if (result.error || !result.data)
            throw new APIError("BAD_REQUEST", {
              code: "REGISTRATION_FAILED",
              message: "Registration failed",
            });
          await setSessionCookie(ctx, result.data);
          ctx.setCookie(cookie.name, "", { ...cookie.attributes, maxAge: 0 });
          return ctx.json({ callbackURL: pending.callbackURL });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
  return { plugin, databaseHooks, captureAccount };
}
