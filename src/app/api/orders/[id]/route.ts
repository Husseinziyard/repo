import { NextResponse } from "next/server";
import { withAuth } from "@/lib/auth/wrappers";
import { OrderService } from "@/lib/services/order";
import { updateStatusSchema } from "@/lib/validators/order";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withAuth(async (_req, auth, ctx: Ctx) => {
  const { id } = await ctx.params;
  const order = await OrderService.byId(id, auth.userId);
  if (!order) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json(order);
});

export async function PATCH_HANDLER(req: Request, auth: any, ctx: Ctx) {
  const { id } = await ctx.params;
  let body: any;
  try {
    body = await req.json();
    await updateStatusSchema.parseAsync(body);
  } catch (err) {
    console.error("orders/[id] PATCH validation error", { err, route: "PATCH /api/orders/:id", userId: auth?.userId, params: ctx });
    return NextResponse.json({ error: "validation error" }, { status: 400 });
  }

  try {
    const order = await OrderService.updateStatus(id, auth.userId, body.status);
    if (!order) {
      return NextResponse.json({ error: "not found" }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (e: any) {
    console.error("orders/[id] PATCH error", { err: e, route: "PATCH /api/orders/:id", userId: auth?.userId, params: ctx });
    if (e instanceof Error && /invalid status/.test(e.message)) {
      return NextResponse.json({ error: "invalid request" }, { status: 400 });
    }
    return NextResponse.json({ error: "internal error" }, { status: 500 });
  }
}

export const PATCH = withAuth(PATCH_HANDLER);

export const DELETE = withAuth(async (_req, auth, ctx: Ctx) => {
  const { id } = await ctx.params;
  const removed = await OrderService.remove(id, auth.userId);
  if (!removed) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
});
