import { type APIRequestContext, expect, request } from "@playwright/test";

// API-only tests: the backend runs on the same port locally and in CI.
export const api = "http://localhost:4050/api/";

export async function signIn(user: { email: string; password: string }) {
  const context = await request.newContext({
    baseURL: api,
    extraHTTPHeaders: { Origin: "http://localhost:3050" },
  });
  const response = await context.post("auth/sign-in/email", { data: user });
  expect(response.ok(), `Sign-in failed for ${user.email}`).toBeTruthy();
  return context;
}

export async function create(
  context: APIRequestContext,
  path: string,
  data: object,
) {
  const response = await context.post(path, { data });
  expect(response.ok(), `POST ${path} (${response.status()})`).toBeTruthy();
  return ((await response.json()) as { id: string }).id;
}
