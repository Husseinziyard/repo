import { describe, it, expect, vi, beforeEach } from "vitest";
import { PATCH_HANDLER } from "@/app/api/orders/[id]/route";

vi.mock("@/lib/services/order", () => ({
  OrderService: {
    updateStatus: vi.fn(),
  },
}));

import { OrderService } from "@/lib/services/order";

describe("orders/[id] PATCH handler - error sanitization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("returns 500 and sanitized body for unexpected errors", async () => {
    (OrderService.updateStatus as any).mockRejectedValueOnce(new Error("boom"));

    const req = { json: async () => ({ status: "ready" }), headers: new Headers() } as any;
    const auth = { userId: "user1" } as any;
    const ctx = { params: Promise.resolve({ id: "o1" }) } as any;

    const res = await PATCH_HANDLER(req, auth, ctx);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body).toEqual({ error: "internal error" });
  });

  it("maps service invalid-status error to 400 invalid request", async () => {
    (OrderService.updateStatus as any).mockRejectedValueOnce(new Error("invalid status: foo"));

    // use a syntactically valid status so validation passes and the service error is exercised
    const req = { json: async () => ({ status: "ready" }), headers: new Headers() } as any;
    const auth = { userId: "user1" } as any;
    const ctx = { params: Promise.resolve({ id: "o1" }) } as any;

    const res = await PATCH_HANDLER(req, auth, ctx);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({ error: "invalid request" });
  });

  it("returns 400 validation error for invalid request body", async () => {
    const req = { json: async () => ({}) , headers: new Headers() } as any;
    const auth = { userId: "user1" } as any;
    const ctx = { params: Promise.resolve({ id: "o1" }) } as any;

    const res = await PATCH_HANDLER(req, auth, ctx);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body).toEqual({ error: "validation error" });
  });
});
