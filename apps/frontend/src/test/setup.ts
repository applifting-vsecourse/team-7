import * as matchers from "@testing-library/jest-dom/matchers";
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from "vitest";

import i18n from "@/i18n";
import { server } from "@/test/msw";

expect.extend(matchers);

const unhandledRequests: string[] = [];

server.events.on("request:unhandled", ({ request }) => {
  unhandledRequests.push(`${request.method} ${request.url}`);
});

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  // Query error handling can catch a rejected fetch before Vitest sees it.
  const requests = unhandledRequests.splice(0);
  expect(requests, "Unexpected network requests").toEqual([]);
});
afterAll(() => server.close());

beforeEach(async () => {
  await i18n.changeLanguage("en");
});

// jsdom has no layout engine or media-query implementation. Keep the real
// HeroUI/React Aria controls and supply only the missing browser primitives.
Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn((media: string) => ({
    matches: false,
    media,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

globalThis.ResizeObserver = class {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
};
Element.prototype.scrollIntoView = vi.fn();
window.scrollTo = vi.fn();
// The Tabs indicator waits for running animations (Web Animations API).
Element.prototype.getAnimations = () => [];
