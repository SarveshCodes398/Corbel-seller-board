import { orderTotal } from "./store";
import type { IntegrationStatus, MarketplaceOrder, PlatformId } from "./types";

const REQUIRED_ENV: Record<PlatformId, { name: string; vars: string[]; storeUrlVar: string }> = {
  amazon: {
    name: "Amazon India (SP-API)",
    vars: ["AMAZON_LWA_CLIENT_ID", "AMAZON_LWA_CLIENT_SECRET", "AMAZON_REFRESH_TOKEN"],
    storeUrlVar: "STORE_URL_AMAZON",
  },
  flipkart: {
    name: "Flipkart Seller Hub",
    vars: ["FLIPKART_APP_ID", "FLIPKART_APP_SECRET"],
    storeUrlVar: "STORE_URL_FLIPKART",
  },
  myntra: {
    name: "Myntra Partner (PPMP)",
    vars: ["MYNTRA_CLIENT_ID", "MYNTRA_CLIENT_SECRET", "MYNTRA_SELLER_ID"],
    storeUrlVar: "STORE_URL_MYNTRA",
  },
};

export function getIntegrationStatuses(): IntegrationStatus[] {
  return (["myntra", "amazon", "flipkart"] as PlatformId[]).map((platform) => {
    const cfg = REQUIRED_ENV[platform];
    const missingVars = cfg.vars.filter((key) => !process.env[key]?.trim());
    const configured = missingVars.length === 0;
    return {
      platform,
      name: cfg.name,
      configured,
      mode: configured ? "live" : "demo",
      missingVars,
      storeUrl: process.env[cfg.storeUrlVar]?.trim() ?? "",
      webhookPath: `/api/webhooks/${platform}`,
    };
  });
}

/**
 * Live Amazon SP-API order sync (requires AMAZON_LWA_CLIENT_ID, AMAZON_LWA_CLIENT_SECRET, AMAZON_REFRESH_TOKEN).
 * Exchanges LWA refresh token for an access token and queries /orders/v0/orders.
 */
export async function syncAmazonOrders(): Promise<{ ok: boolean; reason?: string; count: number }> {
  const clientId = process.env.AMAZON_LWA_CLIENT_ID?.trim();
  const clientSecret = process.env.AMAZON_LWA_CLIENT_SECRET?.trim();
  const refreshToken = process.env.AMAZON_REFRESH_TOKEN?.trim();
  const marketplaceId = process.env.AMAZON_MARKETPLACE_ID?.trim() || "A21TJRUUN4KGV";

  if (!clientId || !clientSecret || !refreshToken) {
    return { ok: false, reason: "Amazon SP-API env vars not configured", count: 0 };
  }

  try {
    const tokenRes = await fetch("https://api.amazon.com/auth/o2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "refresh_token",
        refresh_token: refreshToken,
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });
    if (!tokenRes.ok) {
      return { ok: false, reason: `LWA token error (${tokenRes.status})`, count: 0 };
    }
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const createdAfter = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const ordersRes = await fetch(
      `https://sellingpartnerapi-eu.amazon.com/orders/v0/orders?MarketplaceIds=${encodeURIComponent(marketplaceId)}&CreatedAfter=${encodeURIComponent(createdAfter)}`,
      {
        headers: {
          "x-amz-access-token": access_token,
          "Content-Type": "application/json",
        },
      },
    );
    if (!ordersRes.ok) {
      return { ok: false, reason: `SP-API orders error (${ordersRes.status})`, count: 0 };
    }
    const data = (await ordersRes.json()) as { payload?: { Orders?: unknown[] } };
    return { ok: true, count: data.payload?.Orders?.length ?? 0 };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "Network error", count: 0 };
  }
}

/**
 * Live Flipkart Seller API sync (requires FLIPKART_APP_ID and FLIPKART_APP_SECRET).
 */
export async function syncFlipkartOrders(): Promise<{ ok: boolean; reason?: string; count: number }> {
  const appId = process.env.FLIPKART_APP_ID?.trim();
  const appSecret = process.env.FLIPKART_APP_SECRET?.trim();
  const env = process.env.FLIPKART_ENV?.trim() === "sandbox" ? "sandbox-api" : "api";

  if (!appId || !appSecret) {
    return { ok: false, reason: "Flipkart Seller API env vars not configured", count: 0 };
  }

  try {
    const auth = Buffer.from(`${appId}:${appSecret}`).toString("base64");
    const tokenRes = await fetch(
      `https://${env}.flipkart.net/oauth-service/oauth/token?grant_type=client_credentials&scope=Seller_Api`,
      {
        method: "GET",
        headers: { Authorization: `Basic ${auth}` },
      },
    );
    if (!tokenRes.ok) {
      return { ok: false, reason: `Flipkart OAuth error (${tokenRes.status})`, count: 0 };
    }
    const { access_token } = (await tokenRes.json()) as { access_token: string };
    const searchRes = await fetch(`https://${env}.flipkart.net/sellers/v3/shipments/filter`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ filter: { states: ["APPROVED", "PACKED", "READY_TO_DISPATCH"] } }),
    });
    if (!searchRes.ok) {
      return { ok: false, reason: `Flipkart shipments error (${searchRes.status})`, count: 0 };
    }
    const data = (await searchRes.json()) as { shipments?: unknown[] };
    return { ok: true, count: data.shipments?.length ?? 0 };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : "Network error", count: 0 };
  }
}

/**
 * Sends an instant Telegram alert when a new order arrives (if TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID are set).
 */
export async function sendTelegramAlert(order: MarketplaceOrder): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return;

  const total = Math.round(orderTotal(order)).toLocaleString("en-IN");
  const itemSummary = order.lines.map((l) => `${l.qty}× ${l.name}`).join(", ");
  const text = [
    `🛍️ *New ${order.platform.toUpperCase()} Order* (${order.id})`,
    `Customer: ${order.customer} (${order.city})`,
    `Items: ${itemSummary}`,
    `Total: ₹${total} (${order.payment})`,
  ].join("\n");

  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
    });
  } catch {
    // Non-blocking alert
  }
}
