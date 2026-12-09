import { NextRequest, NextResponse } from "next/server";
import { sendTelegramAlert } from "@/lib/marketplaces/connectors";
import { addOrder } from "@/lib/marketplaces/store";
import type { PlatformId } from "@/lib/marketplaces/types";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> },
) {
  const { platform: raw } = await context.params;
  const platform = raw.toLowerCase() as PlatformId;
  if (platform !== "amazon" && platform !== "flipkart" && platform !== "myntra") {
    return NextResponse.json(
      { ok: false, error: "Unsupported platform. Use amazon, flipkart, or myntra." },
      { status: 400 },
    );
  }

  const expectedSecret = process.env.WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const provided = req.headers.get("x-webhook-secret") || req.nextUrl.searchParams.get("secret");
    if (provided !== expectedSecret) {
      return NextResponse.json({ ok: false, error: "Unauthorized webhook" }, { status: 401 });
    }
  }

  try {
    const body = (await req.json()) as {
      externalId?: string;
      customer?: string;
      city?: string;
      address?: string;
      payment?: string;
      productName?: string;
      qty?: number;
      price?: number;
    };

    const order = addOrder({
      platform,
      externalId: body.externalId,
      customer: body.customer || "New Marketplace Buyer",
      city: body.city || "Mumbai, MH",
      address: body.address,
      payment: body.payment,
      productName: body.productName,
      qty: body.qty,
      price: body.price,
    });

    await sendTelegramAlert(order);
    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid webhook JSON" }, { status: 400 });
  }
}
