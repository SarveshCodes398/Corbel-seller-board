import { NextRequest, NextResponse } from "next/server";
import { advanceOrderStatus } from "@/lib/marketplaces/store";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  let by = "Aarav Mehta";
  try {
    const body = (await req.json()) as { by?: string };
    if (body?.by) by = body.by;
  } catch {
    // Optional body
  }

  const updated = advanceOrderStatus(decodedId, by);
  if (!updated) {
    return NextResponse.json({ ok: false, error: "Order not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: updated });
}
