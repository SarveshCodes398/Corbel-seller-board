import fs from "node:fs";
import path from "node:path";
import type {
  MarketplaceOrder,
  OrderEvent,
  OrderLine,
  OrderStatus,
  PlatformId,
  PlatformMetrics,
} from "./types";

export const FLOW: OrderStatus[] = ["pending", "paid", "packed", "shipped", "delivered"];

export const PLATFORM_LABELS: Record<PlatformId, string> = {
  amazon: "Amazon",
  flipkart: "Flipkart",
  myntra: "Myntra",
};

const PRODUCTS: Record<string, [number, number, string]> = {
  "Oversized Linen Shirt, Olive": [1499, 135, "COR-LS-OLV"],
  "Handloom Cotton Kurta, Ivory": [1899, 42, "COR-KT-IVR"],
  "Relaxed Chino Trousers, Sand": [1699, 36, "COR-CH-SND"],
  "Structured Tote Bag, Tan": [2199, 28, "COR-TB-TAN"],
  "Merino Crewneck Knit, Charcoal": [2499, 210, "COR-MK-CHR"],
  "Printed Silk Scarf, Terracotta": [899, 14, "COR-SS-TER"],
  "Selvedge Denim Jacket, Indigo": [3499, 222, "COR-DJ-IND"],
  "Artisan Leather Loafers, Espresso": [2999, 24, "COR-LL-ESP"],
  "Block-Print Cushion Set (2 pcs)": [1199, 185, "COR-CS-BLK"],
  "Ribbed Modal Tee, Sage": [799, 152, "COR-MT-SAG"],
};

const STAFF = ["Aarav Mehta", "Riya Kapoor"];

function line(name: string, qty: number): OrderLine {
  const [price, hue, sku] = PRODUCTS[name] ?? [1299, 200, "COR-GEN-01"];
  return { name, sku, qty, price, hue };
}

function seed(
  id: string,
  customer: string,
  city: string,
  hue: number,
  minutesAgo: number,
  platform: PlatformId,
  payment: string,
  status: OrderStatus,
  lines: OrderLine[],
  street: string,
): MarketplaceOrder {
  const reach = FLOW.indexOf(status);
  const placedAt = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  const history: OrderEvent[] = FLOW.slice(0, reach + 1).map((s, i) => ({
    status: s,
    ago: Math.max(1, Math.round(minutesAgo - i * (minutesAgo / (reach + 1.4)))),
    by: i === 0 ? `${PLATFORM_LABELS[platform]} Checkout` : i === 1 ? "Payment Verified" : STAFF[i % STAFF.length] ?? "Aarav Mehta",
  }));
  return {
    id,
    externalId: `${platform.slice(0, 3).toUpperCase()}-${id.replace("#", "")}`,
    customer,
    city,
    hue,
    platform,
    payment,
    status,
    placedAt,
    lines,
    address: `${street}, ${city}`,
    history,
  };
}

const INITIAL_ORDERS: MarketplaceOrder[] = [
  seed("#MYN-4821", "Ananya Sharma", "Bengaluru, KA", 335, 14, "myntra", "UPI · PhonePe", "pending", [line("Oversized Linen Shirt, Olive", 1), line("Printed Silk Scarf, Terracotta", 1)], "14th Main, Indiranagar"),
  seed("#AMZ-9043", "Rohan Kulkarni", "Pune, MH", 36, 42, "amazon", "Amazon Pay", "pending", [line("Selvedge Denim Jacket, Indigo", 1)], "22 Lane 6, Koregaon Park"),
  seed("#FLK-7719", "Priya Nair", "Mumbai, MH", 205, 88, "flipkart", "UPI · GPay", "paid", [line("Structured Tote Bag, Tan", 1), line("Ribbed Modal Tee, Sage", 2)], "402 Pali Hill, Bandra West"),
  seed("#MYN-4818", "Kabir Malhotra", "New Delhi, DL", 160, 150, "myntra", "Card", "paid", [line("Handloom Cotton Kurta, Ivory", 2)], "B-19 Greater Kailash II"),
  seed("#MYN-4815", "Meera Iyer", "Chennai, TN", 280, 240, "myntra", "UPI · Paytm", "packed", [line("Merino Crewneck Knit, Charcoal", 1), line("Relaxed Chino Trousers, Sand", 1)], "18 Boat Club Road"),
  seed("#AMZ-9039", "Vikramaditya Rao", "Hyderabad, TS", 195, 360, "amazon", "Card", "packed", [line("Artisan Leather Loafers, Espresso", 1)], "Plot 44, Jubilee Hills"),
  seed("#FLK-7712", "Sneha Chatterjee", "Kolkata, WB", 12, 510, "flipkart", "COD", "shipped", [line("Block-Print Cushion Set (2 pcs)", 2)], "88B Ballygunge Circular Rd"),
  seed("#MYN-4810", "Devansh Patel", "Ahmedabad, GJ", 45, 780, "myntra", "UPI · GPay", "shipped", [line("Selvedge Denim Jacket, Indigo", 1), line("Ribbed Modal Tee, Sage", 1)], "11 Sindhu Bhavan Marg"),
  seed("#AMZ-9031", "Nandini Verma", "Jaipur, RJ", 172, 1120, "amazon", "Amazon Pay", "delivered", [line("Handloom Cotton Kurta, Ivory", 1), line("Printed Silk Scarf, Terracotta", 1)], "C-52 Prithviraj Road"),
  seed("#FLK-7704", "Arjun Reddy", "Bengaluru, KA", 220, 1480, "flipkart", "Card", "delivered", [line("Merino Crewneck Knit, Charcoal", 1)], "901 Richmond Road"),
  seed("#MYN-4802", "Tara Sengupta", "Gurugram, HR", 345, 1950, "myntra", "UPI · PhonePe", "delivered", [line("Structured Tote Bag, Tan", 1), line("Oversized Linen Shirt, Olive", 1)], "DLF Phase IV, Ridgewood"),
  seed("#AMZ-9024", "Siddharth Joshi", "Surat, GJ", 110, 2600, "amazon", "UPI · GPay", "delivered", [line("Relaxed Chino Trousers, Sand", 2)], "31 Athwa Lines"),
];

const DATA_DIR = path.join(process.cwd(), ".data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

let memoryOrders: MarketplaceOrder[] | null = null;

function loadOrders(): MarketplaceOrder[] {
  if (memoryOrders) return memoryOrders;
  try {
    if (fs.existsSync(ORDERS_FILE)) {
      const raw = fs.readFileSync(ORDERS_FILE, "utf8");
      const parsed = JSON.parse(raw) as MarketplaceOrder[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryOrders = parsed;
        return memoryOrders;
      }
    }
  } catch {
    // Fall back to initial orders
  }
  memoryOrders = INITIAL_ORDERS.map((o) => ({ ...o }));
  saveOrders(memoryOrders);
  return memoryOrders;
}

function saveOrders(orders: MarketplaceOrder[]) {
  memoryOrders = orders;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), "utf8");
  } catch {
    // Read-only filesystem fallback: memoryOrders still holds the state
  }
}

export function getAllOrders(): MarketplaceOrder[] {
  return loadOrders()
    .slice()
    .sort((a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime());
}

export function orderSubtotal(o: MarketplaceOrder): number {
  return o.lines.reduce((s, l) => s + l.qty * l.price, 0);
}

export function orderShipping(o: MarketplaceOrder): number {
  return orderSubtotal(o) >= 1499 ? 0 : 99;
}

export function orderTotal(o: MarketplaceOrder): number {
  return orderSubtotal(o) + orderShipping(o);
}

export function isOpenOrder(o: MarketplaceOrder): boolean {
  return o.status === "pending" || o.status === "paid" || o.status === "packed";
}

export function addOrder(input: {
  platform: PlatformId;
  customer: string;
  city: string;
  address?: string;
  payment?: string;
  productName?: string;
  qty?: number;
  price?: number;
  externalId?: string;
}): MarketplaceOrder {
  const orders = loadOrders();
  const prefix = input.platform === "amazon" ? "AMZ" : input.platform === "flipkart" ? "FLK" : "MYN";
  const num = Math.floor(1000 + Math.random() * 8999);
  const id = `#${prefix}-${num}`;
  const productKeys = Object.keys(PRODUCTS);
  const pickedName = input.productName && input.productName.trim()
    ? input.productName.trim()
    : productKeys[Math.floor(Math.random() * productKeys.length)] ?? "Oversized Linen Shirt, Olive";
  const fallback = PRODUCTS[pickedName] ?? [1499, 180, "COR-NEW-01"];
  const unitPrice = typeof input.price === "number" && input.price > 0 ? input.price : fallback[0];
  const qty = typeof input.qty === "number" && input.qty > 0 ? input.qty : 1;

  const newOrder: MarketplaceOrder = {
    id,
    externalId: input.externalId ?? `${prefix}-${num}`,
    customer: input.customer.trim() || "Aarav Deshmukh",
    city: input.city.trim() || "Mumbai, MH",
    hue: Math.floor(Math.random() * 360),
    platform: input.platform,
    payment: input.payment ?? (input.platform === "amazon" ? "Amazon Pay" : "UPI · PhonePe"),
    status: "pending",
    placedAt: new Date().toISOString(),
    lines: [{ name: pickedName, sku: fallback[2], qty, price: unitPrice, hue: fallback[1] }],
    address: input.address?.trim() || `Sector 14, ${input.city.trim() || "Mumbai, MH"}`,
    history: [{ status: "pending", ago: 0, by: `${PLATFORM_LABELS[input.platform]} Webhook` }],
  };

  const next = [newOrder, ...orders];
  saveOrders(next);
  return newOrder;
}

export function advanceOrderStatus(id: string, by = "Aarav Mehta"): MarketplaceOrder | null {
  const orders = loadOrders();
  let updated: MarketplaceOrder | null = null;
  const next = orders.map((o) => {
    if (o.id !== id && o.externalId !== id) return o;
    const idx = FLOW.indexOf(o.status);
    const nextStatus = FLOW[idx + 1];
    if (!nextStatus) {
      updated = o;
      return o;
    }
    updated = {
      ...o,
      status: nextStatus,
      history: [...o.history, { status: nextStatus, ago: 0, by }],
    };
    return updated;
  });
  if (updated) saveOrders(next);
  return updated;
}

export function computePlatformMetrics(orders: MarketplaceOrder[]): {
  platforms: PlatformMetrics[];
  topPlatform: PlatformMetrics;
  totalRevenue: number;
} {
  const growthMap: Record<PlatformId, number> = {
    myntra: 0.214,
    amazon: 0.148,
    flipkart: 0.082,
  };
  const baseOrdersRev: Record<PlatformId, number> = {
    myntra: 0,
    amazon: 0,
    flipkart: 0,
  };
  const counts: Record<PlatformId, number> = { myntra: 0, amazon: 0, flipkart: 0 };
  const opens: Record<PlatformId, number> = { myntra: 0, amazon: 0, flipkart: 0 };
  const units: Record<PlatformId, number> = { myntra: 0, amazon: 0, flipkart: 0 };

  for (const o of orders) {
    baseOrdersRev[o.platform] += orderTotal(o);
    counts[o.platform] += 1;
    if (isOpenOrder(o)) opens[o.platform] += 1;
    units[o.platform] += o.lines.reduce((s, l) => s + l.qty, 0);
  }

  const totalRevenue = Math.max(1, baseOrdersRev.myntra + baseOrdersRev.amazon + baseOrdersRev.flipkart);
  const platforms: PlatformMetrics[] = (["myntra", "amazon", "flipkart"] as PlatformId[])
    .map((p) => ({
      platform: p,
      label: PLATFORM_LABELS[p],
      revenue: baseOrdersRev[p],
      orders: counts[p],
      openOrders: opens[p],
      units: units[p],
      share: baseOrdersRev[p] / totalRevenue,
      growth: growthMap[p],
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return {
    platforms,
    topPlatform: platforms[0]!,
    totalRevenue,
  };
}
