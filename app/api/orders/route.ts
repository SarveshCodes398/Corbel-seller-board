import { NextRequest, NextResponse } from "next/server";
import {
  getIntegrationStatuses,
  sendTelegramAlert,
  syncAmazonOrders,
  syncFlipkartOrders,
} from "@/lib/marketplaces/connectors";
import { addOrder, computePlatformMetrics, getAllOrders } from "@/lib/marketplaces/store";
import type { PlatformId } from "@/lib/marketplaces/types";

export async function GET(req: NextRequest) {
  const sync = req.nextUrl.searchParams.get("sync") === "1";
  let syncResults: Record<string, { ok: boolean; reason?: string; count: number }> | undefined;

  if (sync) {
    const [amazon, flipkart] = await Promise.all([syncAmazonOrders(), syncFlipkartOrders()]);
    syncResults = {
      amazon,
      flipkart,
      myntra: {
        ok: Boolean(process.env.MYNTRA_CLIENT_ID?.trim()),
        reason: process.env.MYNTRA_CLIENT_ID?.trim()
          ? undefined
          : "Myntra Partner API env vars not configured (webhook active)",
        count: 0,
      },
    };
  }

  const orders = getAllOrders();
  const metrics = computePlatformMetrics(orders);
  const integrations = getIntegrationStatuses();

  return NextResponse.json({
    orders,
    ...metrics,
    integrations,
    syncResults,
    syncedAt: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      platform?: PlatformId;
      customer?: string;
      city?: string;
      address?: string;
      payment?: string;
      productName?: string;
      qty?: number;
      price?: number;
    };

    const platform: PlatformId =
      body.platform === "amazon" || body.platform === "flipkart" || body.platform === "myntra"
        ? body.platform
        : "myntra";

    const order = addOrder({
      platform,
      customer: body.customer || "Kavya Krishnan",
      city: body.city || "Bengaluru, KA",
      address: body.address,
      payment: body.payment,
      productName: body.productName,
      qty: body.qty,
      price: body.price,
    });

    await sendTelegramAlert(order);

    return NextResponse.json({ ok: true, order }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid order payload" }, { status: 400 });
  }
}
