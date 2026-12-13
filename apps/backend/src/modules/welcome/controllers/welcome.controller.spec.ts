import { type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, expect, it } from "vitest";
import { Config } from "@/shared/config/config.service";
import { WelcomeController } from "./welcome.controller";

let app: INestApplication;

beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [WelcomeController],
    providers: [{ provide: Config, useValue: {} }],
  }).compile();
  app = module.createNestApplication();
  app.setGlobalPrefix("api");
  await app.listen(0, "127.0.0.1");
});

afterAll(async () => {
  await app?.close();
});

it("serves the public health endpoint", async () => {
  const response = await fetch(`${await app.getUrl()}/api/health`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
