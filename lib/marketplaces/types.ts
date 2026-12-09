export type PlatformId = "amazon" | "flipkart" | "myntra";

export type OrderStatus = "pending" | "paid" | "packed" | "shipped" | "delivered";

export interface OrderLine {
  name: string;
  sku?: string;
  qty: number;
  price: number;
  hue: number;
}

export interface OrderEvent {
  status: OrderStatus;
  ago: number; // minutes ago relative to anchor or createdAt
  by: string;
}

export interface MarketplaceOrder {
  id: string;
  externalId?: string;
  customer: string;
  city: string;
  hue: number;
  platform: PlatformId;
  payment: string;
  status: OrderStatus;
  placedAt: string; // ISO timestamp
  lines: OrderLine[];
  address: string;
  history: OrderEvent[];
}

export interface PlatformMetrics {
  platform: PlatformId;
  label: string;
  revenue: number;
  orders: number;
  openOrders: number;
  units: number;
  share: number; // 0..1
  growth: number; // e.g. 0.184 = +18.4%
}

export interface IntegrationStatus {
  platform: PlatformId;
  name: string;
  configured: boolean;
  mode: "live" | "demo";
  missingVars: string[];
  storeUrl: string;
  webhookPath: string;
}
