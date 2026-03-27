import { describe, expect, it } from "vitest";
import { buildApp } from "../app";

describe("health endpoint", () => {
  it("returns service health", async () => {
    const app = buildApp();
    const response = await app.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.code).toBe(200);
    expect(body.data.status).toBe("ok");

    await app.close();
  });
});
