"use client";
/**
 * Corbel Seller Hub — Unified Sales & Orders Dashboard for Amazon, Flipkart & Myntra.
 * Built on the Corbel UI system with live .env-driven marketplace connectors & webhooks.
 */

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  AnimatePresence,
  MotionConfig,
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  ArrowRight,
  ArrowUp,
  Bell,
  ChartColumn,
  Check,
  ChevronDown,
  CircleHelp,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Info,
  Kanban,
  LayoutGrid,
  Lock,
  Mail,
  MessageSquare,
  MessageSquareHeart,
  Moon,
  MoreHorizontal,
  Package,
  Plug,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Store,
  Sun,
  TriangleAlert,
  Users,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type {
  IntegrationStatus,
  MarketplaceOrder,
  OrderStatus,
  PlatformId,
  PlatformMetrics,
} from "@/lib/marketplaces/types";

export type CorbelPalette = "mono" | "pastel" | "ocean" | "sage";
export type CorbelTheme = "light" | "dark";

export interface CorbelDashboardProps {
  /** Shop / Seller brand name in the top bar. */
  storeName?: string;
  /** The signed-in owner; initials are taken from it. */
  ownerName?: string;
  /** Starting colour palette: mono (default), pastel, ocean or sage. */
  palette?: CorbelPalette;
  /** Starting theme; the dock button and Settings switch it afterwards. */
  theme?: CorbelTheme;
  className?: string;
}

/* ── motion vocabulary ─────────────────────────────────────────────────── */
const EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];
const IN_OUT: [number, number, number, number] = [0.65, 0, 0.35, 1];
const BACK: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CALM: [number, number, number, number] = [0.22, 1, 0.36, 1];

/* ── formatters (INR) ──────────────────────────────────────────────────── */
const money = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const money2 = (n: number) =>
  `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const moneyK = (n: number) => {
  if (n >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  return `₹${(n / 1000).toFixed(1)}k`;
};
const num = (n: number) => Math.round(n).toLocaleString("en-IN");
const pct = (n: number, d = 0) => `${(n * 100).toFixed(d)}%`;
const initialsOf = (name: string) =>
  name
    .replace(/&/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");

function relTimeFromIso(iso: string) {
  const diffMin = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${Math.round(diffMin)} min ago`;
  if (diffMin < 1440) return `${Math.round(diffMin / 60)} h ago`;
  const d = Math.round(diffMin / 1440);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function relTimeMin(min: number) {
  if (min < 1) return "just now";
  if (min < 60) return `${Math.round(min)} min ago`;
  if (min < 1440) return `${Math.round(min / 60)} h ago`;
  const d = Math.round(min / 1440);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

/* ── marketplace scopes & analytics data ───────────────────────────────── */
type Scope = "all" | PlatformId;
const SCOPES: { id: Scope; label: string }[] = [
  { id: "all", label: "All Platforms" },
  { id: "myntra", label: "Myntra" },
  { id: "amazon", label: "Amazon" },
  { id: "flipkart", label: "Flipkart" },
];

const PLATFORM_META: Record<
  PlatformId,
  { label: string; short: string; badgeBg: string; badgeFg: string }
> = {
  myntra: {
    label: "Myntra",
    short: "MYN",
    badgeBg: "rgba(255, 63, 108, 0.14)",
    badgeFg: "#d92d5c",
  },
  amazon: {
    label: "Amazon",
    short: "AMZ",
    badgeBg: "rgba(255, 153, 0, 0.16)",
    badgeFg: "#b86b00",
  },
  flipkart: {
    label: "Flipkart",
    short: "FLK",
    badgeBg: "rgba(40, 116, 240, 0.14)",
    badgeFg: "#1d5ec9",
  },
};

const YEAR = 2026;
const MONTH = 11; // Dec (0-indexed)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Monthly revenue in ₹ thousands
const REV: Record<PlatformId, Record<"cur" | "prev", number[]>> = {
  myntra: {
    cur: [42, 48, 56, 51, 64, 78, 72, 69, 81, 94, 108, 124],
    prev: [31, 36, 41, 38, 46, 55, 52, 49, 58, 66, 76, 89],
  },
  amazon: {
    cur: [34, 38, 44, 42, 49, 58, 54, 53, 61, 68, 79, 92],
    prev: [28, 31, 35, 34, 39, 46, 44, 43, 49, 54, 62, 74],
  },
  flipkart: {
    cur: [22, 25, 29, 27, 31, 36, 34, 33, 38, 41, 46, 52],
    prev: [20, 22, 26, 25, 28, 32, 30, 29, 33, 36, 40, 45],
  },
};

function revenue(scope: Scope, year: "cur" | "prev"): number[] {
  if (scope !== "all") return REV[scope][year].slice();
  return REV.myntra[year].map(
    (v, i) => +(v + (REV.amazon[year][i] ?? 0) + (REV.flipkart[year][i] ?? 0)).toFixed(1),
  );
}

function axisMax(s: Scope) {
  const top = Math.max(...revenue(s, "cur"), ...revenue(s, "prev")) * 1.06;
  const step = [15, 25, 35, 50, 75, 100].find((st) => st * 4 >= top) ?? 75;
  return step * 4;
}

const AOV: Record<Scope, number> = { all: 1740, myntra: 1920, amazon: 1680, flipkart: 1460 };
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAYPARTS = ["12 AM – 8 AM", "8 AM – 12 PM", "12 PM – 4 PM", "4 PM – 12 AM"];
const DAYPART_SHORT = ["12–8a", "8a–12p", "12–4p", "4p–12a"];

const HEAT: Record<PlatformId, number[][]> = {
  myntra: [
    [900, 850, 920, 1050, 1200, 1600, 1550],
    [2400, 2200, 2600, 2500, 2300, 3400, 3800],
    [3100, 2950, 3250, 3600, 3400, 4600, 4900],
    [4500, 4100, 4800, 4600, 4200, 3900, 4700],
  ],
  amazon: [
    [1100, 1000, 1050, 1150, 1250, 1450, 1400],
    [2600, 2500, 2700, 2600, 2550, 3100, 3250],
    [2900, 2800, 3000, 3200, 3100, 3600, 3800],
    [3800, 3600, 4100, 3950, 3500, 3100, 3600],
  ],
  flipkart: [
    [600, 550, 580, 620, 700, 880, 820],
    [1650, 1500, 1750, 1680, 1600, 2200, 2350],
    [1950, 1850, 2050, 2200, 2100, 2700, 2800],
    [2500, 2300, 2750, 2600, 2350, 2100, 2450],
  ],
};

const heat = (s: Scope) =>
  s !== "all"
    ? HEAT[s]
    : HEAT.myntra.map((r, i) =>
        r.map((v, j) => v + (HEAT.amazon[i]?.[j] ?? 0) + (HEAT.flipkart[i]?.[j] ?? 0)),
      );

const KPI_BASE: Record<
  Scope,
  { conv: number; convD: number; score: number; scoreD: number; unitsBase: number; unitsD: number }
> = {
  all: { conv: 0.052, convD: 0.006, score: 89, scoreD: 5, unitsBase: 1480, unitsD: 0.148 },
  myntra: { conv: 0.064, convD: 0.011, score: 94, scoreD: 8, unitsBase: 642, unitsD: 0.214 },
  amazon: { conv: 0.049, convD: 0.004, score: 86, scoreD: 4, unitsBase: 518, unitsD: 0.132 },
  flipkart: { conv: 0.038, convD: -0.002, score: 75, scoreD: -1, unitsBase: 320, unitsD: 0.064 },
};
const UNIT_TARGET: Record<Scope, number> = { all: 1800, myntra: 750, amazon: 650, flipkart: 450 };
const EQ: Record<Scope, number[]> = {
  all: [0.46, 0.58, 0.52, 0.71, 0.64, 0.78, 0.62, 0.85, 0.74, 0.94],
  myntra: [0.5, 0.64, 0.58, 0.76, 0.72, 0.86, 0.7, 0.92, 0.84, 1.0],
  amazon: [0.42, 0.54, 0.49, 0.68, 0.62, 0.74, 0.58, 0.8, 0.72, 0.86],
  flipkart: [0.35, 0.44, 0.4, 0.55, 0.51, 0.62, 0.48, 0.68, 0.59, 0.72],
};
const fillY = (v: number, max: number) => (1 - Math.min(1, v / max)) * 100;

/* ── orders helpers ────────────────────────────────────────────────────── */
const FLOW: OrderStatus[] = ["pending", "paid", "packed", "shipped", "delivered"];
const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  paid: "Paid",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
};
const STATUS_DOT: Record<OrderStatus, string> = {
  pending: "var(--cb-warn)",
  paid: "var(--cb-primary)",
  packed: "var(--cb-sea)",
  shipped: "var(--cb-primary)",
  delivered: "var(--cb-up)",
};

const orderSubtotal = (o: MarketplaceOrder) => o.lines.reduce((s, l) => s + l.qty * l.price, 0);
const orderShipping = (o: MarketplaceOrder) => (orderSubtotal(o) >= 1499 ? 0 : 99);
const orderTotal = (o: MarketplaceOrder) => orderSubtotal(o) + orderShipping(o);
const itemsOf = (o: MarketplaceOrder) => o.lines.reduce((s, l) => s + l.qty, 0);
const isOpen = (o: MarketplaceOrder) =>
  o.status === "pending" || o.status === "paid" || o.status === "packed";

interface Member {
  initials: string;
  name: string;
  hue: number;
}

interface Notice {
  id: string;
  icon: LucideIcon;
  text: string;
  ago: number;
}
const INITIAL_NOTICES: Notice[] = [
  { id: "n1", icon: ShoppingCart, text: "New Myntra order #MYN-4821 from Ananya Sharma", ago: 14 },
  { id: "n2", icon: ShoppingBag, text: "New Amazon order #AMZ-9043 from Rohan Kulkarni", ago: 42 },
  { id: "n3", icon: Sparkles, text: "Myntra is #1 in revenue share this month (46%)", ago: 120 },
  { id: "n4", icon: Package, text: "Vikramaditya's Amazon order #AMZ-9039 is packed", ago: 360 },
];

/* =========================================================================
   Styles: tokens per palette and theme, the tiles, keyframes.
   ========================================================================= */
const STYLE = `
.cb{
  --cb-bg:#e6ecef;--cb-mesh-a:#bcd9f2;--cb-mesh-b:#bfe6d6;--cb-mesh-c:#f6cfc7;
  --cb-glass:rgba(255,255,255,.5);--cb-glass-2:rgba(255,255,255,.66);--cb-glass-3:rgba(255,255,255,.86);--cb-rim:rgba(255,255,255,.82);
  --cb-float:#fbfcfd;--cb-surface:#fbfcfd;--cb-surface-2:rgba(255,255,255,.55);
  --cb-well:rgba(20,32,42,.06);--cb-line:rgba(20,32,42,.09);--cb-line-2:rgba(20,32,42,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 24px 48px -30px rgba(28,60,82,.3);
  --cb-shadow-lift:0 1px 2px rgba(20,32,42,.05),0 14px 30px -16px rgba(28,60,82,.3);
  --cb-shadow-pop:0 24px 60px -18px rgba(20,40,56,.34),0 2px 6px rgba(20,40,56,.08);
  --cb-text:#14202a;--cb-muted:#4c5a65;--cb-faint:#5f6d78;
  --cb-primary:#2a6f9a;--cb-primary-2:#8ec3ea;--cb-primary-ink:#1d5578;--cb-primary-soft:#d6e8f5;
  --cb-pill:#14202a;--cb-on-pill:#f3f7f8;--cb-dock:#14202a;--cb-on-dock:#f3f7f8;
  --cb-sky:#a9d2f1;--cb-mint:#a7e1ca;--cb-coral:#f6b4a3;--cb-lemon:#f1e08f;
  --cb-ocean:#1f4d6a;--cb-oc-1:#a9d2f1;--cb-oc-2:#a7e1ca;--cb-oc-3:#f1e08f;--cb-sat:1;
  --cb-c1:#2a6f9a;--cb-c2:#8ec3ea;--cb-c3:#2f9a7e;--cb-c4:#df7659;--cb-c5:#cf9426;
  --cb-hatch:rgba(42,111,154,.22);--cb-hatch-bg:rgba(42,111,154,.05);
  --cb-heat-0:#e3ebef;--cb-heat-1:#cbe1f0;--cb-heat-2:#98c5e5;--cb-heat-3:#5a9bc8;--cb-heat-4:#2a6f9a;
  --cb-up:#22735c;--cb-up-soft:#d5eee4;--cb-down:#b1412a;--cb-down-soft:#f8e1da;
  --cb-warn:#85580a;--cb-warn-soft:#f5ead2;--cb-sea:#1b6e78;--cb-sea-soft:#d3ecee;
  --background:var(--cb-bg);--foreground:var(--cb-text);--muted-foreground:var(--cb-muted);--border:var(--cb-line);--card:var(--cb-float);
  color-scheme:light;color:var(--cb-text);background:var(--cb-bg);
  font-family:'Urbanist','Avenir Next','Avenir','Segoe UI Variable Display','Segoe UI','Helvetica Neue',ui-sans-serif,system-ui,-apple-system,sans-serif;
  font-size:14px;font-weight:500;line-height:1.45;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;
}
.cb[data-theme="dark"]{
  --cb-bg:#0c1216;--cb-mesh-a:rgba(70,140,200,.32);--cb-mesh-b:rgba(46,160,128,.24);--cb-mesh-c:rgba(230,120,95,.15);
  --cb-glass:rgba(255,255,255,.05);--cb-glass-2:rgba(255,255,255,.085);--cb-glass-3:#1d272e;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a242b;--cb-surface:#172129;--cb-surface-2:rgba(255,255,255,.06);
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.7);
  --cb-shadow-lift:0 1px 2px rgba(0,0,0,.3),0 14px 32px -16px rgba(0,0,0,.75);
  --cb-shadow-pop:0 24px 60px -18px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.08);
  --cb-text:#e8eef1;--cb-muted:#a7b3bb;--cb-faint:#8d9aa3;
  --cb-primary:#79b6e3;--cb-primary-2:#a9d2f1;--cb-primary-ink:#a9d2f1;--cb-primary-soft:rgba(121,182,227,.15);
  --cb-pill:#e8eef1;--cb-on-pill:#0f171c;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#e8eef1;--cb-ocean:#24597a;
  --cb-c1:#79b6e3;--cb-c2:#b8daf3;--cb-c3:#5fcaa8;--cb-c4:#f09a82;--cb-c5:#e7b552;
  --cb-hatch:rgba(140,195,235,.26);--cb-hatch-bg:rgba(140,195,235,.06);
  --cb-heat-0:#172128;--cb-heat-1:#1d3a50;--cb-heat-2:#27597b;--cb-heat-3:#3e83b4;--cb-heat-4:#8ec3ea;
  --cb-up:#6fd3b0;--cb-up-soft:rgba(111,211,176,.13);--cb-down:#f2937c;--cb-down-soft:rgba(242,147,124,.13);
  --cb-warn:#e8bd62;--cb-warn-soft:rgba(232,189,98,.13);--cb-sea:#6ccbd3;--cb-sea-soft:rgba(108,203,211,.13);
  color-scheme:dark;
}
.cb[data-palette="mono"]{
  --cb-bg:#efefed;--cb-mesh-a:#e1e1de;--cb-mesh-b:#f9f9f7;--cb-mesh-c:#e6e6e3;
  --cb-glass:rgba(255,255,255,.64);--cb-glass-2:rgba(255,255,255,.78);--cb-glass-3:rgba(255,255,255,.94);--cb-rim:rgba(255,255,255,.92);
  --cb-float:#fcfcfb;--cb-surface:#fcfcfb;
  --cb-well:rgba(17,17,17,.06);--cb-line:rgba(17,17,17,.09);--cb-line-2:rgba(17,17,17,.17);
  --cb-shadow:0 1px 0 rgba(255,255,255,.8) inset,0 22px 44px -30px rgba(0,0,0,.22);
  --cb-text:#121212;--cb-muted:#4f4f4c;--cb-faint:#636360;
  --cb-primary:#121212;--cb-primary-2:#a3a39e;--cb-primary-ink:#121212;--cb-primary-soft:#e4e4e1;
  --cb-pill:#121212;--cb-on-pill:#f6f6f4;--cb-dock:#121212;--cb-on-dock:#f6f6f4;
  --cb-sky:#121212;--cb-mint:#ffffff;--cb-lemon:#e2e2de;--cb-coral:#d2d2cd;
  --cb-ocean:#121212;--cb-oc-1:#ffffff;--cb-oc-2:#8e8e89;--cb-oc-3:#cfcfca;
  --cb-c1:#121212;--cb-c2:#b4b4af;--cb-c3:#6a6a66;--cb-c4:#8e8e89;--cb-c5:#c8c8c3;
  --cb-hatch:rgba(0,0,0,.16);--cb-hatch-bg:rgba(0,0,0,.035);
  --cb-heat-0:#e8e8e5;--cb-heat-1:#d0d0cc;--cb-heat-2:#a6a6a1;--cb-heat-3:#696965;--cb-heat-4:#121212;
  --cb-sea:#3f3f3c;--cb-sea-soft:#e4e4e1;--cb-sat:0;
}
.cb[data-palette="mono"][data-theme="dark"]{
  --cb-bg:#0b0b0b;--cb-mesh-a:rgba(255,255,255,.05);--cb-mesh-b:rgba(255,255,255,.025);--cb-mesh-c:rgba(255,255,255,.035);
  --cb-glass:rgba(255,255,255,.045);--cb-glass-2:rgba(255,255,255,.08);--cb-glass-3:#202020;--cb-rim:rgba(255,255,255,.075);
  --cb-float:#1a1a1a;--cb-surface:#161616;
  --cb-well:rgba(255,255,255,.065);--cb-line:rgba(255,255,255,.085);--cb-line-2:rgba(255,255,255,.16);
  --cb-shadow:0 1px 0 rgba(255,255,255,.05) inset,0 24px 48px -30px rgba(0,0,0,.8);
  --cb-text:#ededeb;--cb-muted:#a9a9a5;--cb-faint:#8e8e8a;
  --cb-primary:#ededeb;--cb-primary-2:#6c6c68;--cb-primary-ink:#ffffff;--cb-primary-soft:rgba(255,255,255,.1);
  --cb-pill:#ededeb;--cb-on-pill:#111111;--cb-dock:rgba(255,255,255,.08);--cb-on-dock:#ededeb;
  --cb-sky:#f0f0ee;--cb-mint:#d6d6d2;--cb-lemon:#c2c2bd;--cb-coral:#ababa6;--cb-ocean:#222222;
  --cb-c1:#ededeb;--cb-c2:#6c6c68;--cb-c3:#a9a9a5;--cb-c4:#8e8e8a;--cb-c5:#c4c4bf;
  --cb-hatch:rgba(255,255,255,.2);--cb-hatch-bg:rgba(255,255,255,.04);
  --cb-heat-0:#1a1a1a;--cb-heat-1:#2e2e2e;--cb-heat-2:#4c4c4a;--cb-heat-3:#8a8a86;--cb-heat-4:#ededeb;
  --cb-sea:#c4c4bf;--cb-sea-soft:rgba(255,255,255,.1);
}
.cb[data-palette="ocean"]{
  --cb-bg:#e4ebf0;--cb-mesh-a:#b4d3ef;--cb-mesh-b:#b6e2e6;--cb-mesh-c:#cfe0f3;
  --cb-sky:#9fcbef;--cb-mint:#9fdce0;--cb-lemon:#cfe3f5;--cb-coral:#8fc6d6;
  --cb-ocean:#173f5f;--cb-oc-1:#9fcbef;--cb-oc-2:#9fdce0;--cb-oc-3:#ffffff;
}
.cb[data-palette="ocean"][data-theme="dark"]{
  --cb-bg:#0a1118;--cb-mesh-a:rgba(60,130,200,.34);--cb-mesh-b:rgba(40,160,170,.24);--cb-mesh-c:rgba(90,140,210,.16);
  --cb-ocean:#1e4c70;
}
.cb[data-palette="sage"]{
  --cb-bg:#e9ebe4;--cb-mesh-a:#cfe3c8;--cb-mesh-b:#e6e2c6;--cb-mesh-c:#c9e2d6;
  --cb-primary:#2f6b4f;--cb-primary-2:#9ccdb2;--cb-primary-ink:#245640;--cb-primary-soft:#dcede3;
  --cb-sky:#bfe0c4;--cb-mint:#a9dcc6;--cb-lemon:#ece2a8;--cb-coral:#e9c9a7;
  --cb-ocean:#234a3a;--cb-oc-1:#bfe0c4;--cb-oc-2:#ece2a8;--cb-oc-3:#ffffff;
  --cb-c1:#2f6b4f;--cb-c2:#9ccdb2;--cb-c3:#5c9a3e;--cb-c4:#d0864f;--cb-c5:#c79a2a;
  --cb-hatch:rgba(47,107,79,.22);--cb-hatch-bg:rgba(47,107,79,.05);
  --cb-heat-0:#e5ebe3;--cb-heat-1:#cfe5d6;--cb-heat-2:#9fcbb0;--cb-heat-3:#5f9e7c;--cb-heat-4:#2f6b4f;
}
.cb[data-palette="sage"][data-theme="dark"]{
  --cb-bg:#0c120f;--cb-mesh-a:rgba(80,160,110,.28);--cb-mesh-b:rgba(200,180,90,.14);--cb-mesh-c:rgba(60,150,130,.2);
  --cb-primary:#8fd1ad;--cb-primary-2:#b9e3c8;--cb-primary-ink:#b9e3c8;--cb-primary-soft:rgba(143,209,173,.15);--cb-ocean:#2a5845;
  --cb-c1:#8fd1ad;--cb-c2:#c9e8d3;--cb-c3:#a6d36f;--cb-c4:#f0a576;--cb-c5:#e7c159;
  --cb-hatch:rgba(150,215,175,.26);--cb-hatch-bg:rgba(150,215,175,.06);
  --cb-heat-0:#151d18;--cb-heat-1:#1d3a2b;--cb-heat-2:#295c43;--cb-heat-3:#3f8d64;--cb-heat-4:#8fd1ad;
}
@layer components{
.cb *,.cb *::before,.cb *::after{box-sizing:border-box}
.cb button{cursor:pointer}
.cb :focus-visible{outline:2px solid var(--cb-text);outline-offset:2px}
.cb ::selection{background:var(--cb-sky);color:#14202a}
.cb-muted{color:var(--cb-muted)}.cb-faint{color:var(--cb-faint)}
.cb-pane{position:relative;min-width:0;border-radius:22px;background:var(--cb-glass);box-shadow:inset 0 0 0 1px var(--cb-rim),var(--cb-shadow)}
.cb-float{background:var(--cb-float);box-shadow:var(--cb-shadow-pop),inset 0 0 0 1px var(--cb-line)}
.cb-well{background:var(--cb-well)}
.cb-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 16px;border-radius:999px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);font-weight:600;font-size:13.5px;white-space:nowrap;transition:background-color .2s,color .2s}
.cb-btn:hover{background:var(--cb-glass-3)}
.cb-btn-ink{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:none}
.cb-btn-ink:hover{background:color-mix(in srgb,var(--cb-pill) 84%,var(--cb-primary))}
.cb-btn-ghost{background:transparent;box-shadow:none;color:var(--cb-muted)}
.cb-btn-ghost:hover{background:var(--cb-well);color:var(--cb-text)}
.cb-btn-sm{height:34px;padding:0 13px;font-size:12.5px}
.cb-input{width:100%;height:40px;padding:0 14px;border:0;border-radius:14px;background:var(--cb-glass-2);box-shadow:inset 0 0 0 1px var(--cb-line-2);color:var(--cb-text);font:inherit;transition:box-shadow .2s}
.cb-input::placeholder{color:var(--cb-faint)}
.cb-input:focus{outline:none;box-shadow:inset 0 0 0 1.5px var(--cb-text)}
.cb-av{display:inline-grid;place-items:center;flex:none;border-radius:50%;font-weight:700;letter-spacing:.02em;
  background:hsl(var(--h) calc(62% * var(--cb-sat)) 88%);color:hsl(var(--h) calc(45% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-av{background:hsl(var(--h) calc(32% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(80% * var(--cb-sat)) 88%)}
.cb-thumb{display:inline-grid;place-items:center;flex:none;font-weight:700;
  background:hsl(var(--h) calc(52% * var(--cb-sat)) 85%);color:hsl(var(--h) calc(42% * var(--cb-sat)) 24%)}
.cb[data-theme="dark"] .cb-thumb{background:hsl(var(--h) calc(30% * var(--cb-sat)) 28%);color:hsl(var(--h) calc(75% * var(--cb-sat)) 88%)}
.cb-delta{display:inline-flex;align-items:center;gap:2px;height:20px;padding:0 7px 0 5px;border-radius:999px;background:var(--cb-up-soft);color:var(--cb-up);font-size:11px;font-weight:700}
.cb-delta.is-down{background:var(--cb-down-soft);color:var(--cb-down)}
.cb-delta.is-down svg{transform:rotate(180deg)}
.cb-tile{
  --cb-text:#14202a;--cb-muted:rgba(20,32,42,.76);--cb-faint:rgba(20,32,42,.7);
  --cb-well:rgba(20,32,42,.08);--cb-line:rgba(20,32,42,.12);--cb-line-2:rgba(20,32,42,.2);
  --cb-surface:rgba(255,255,255,.7);--cb-up:#1b5e4a;--cb-up-soft:rgba(255,255,255,.55);--cb-down:#8f3220;--cb-down-soft:rgba(255,255,255,.55);
  --cb-primary:#14202a;--cb-primary-ink:#14202a;--cb-c1:#14202a;--cb-c2:rgba(20,32,42,.32);--cb-c3:#14202a;--cb-rim:rgba(255,255,255,.4);
  color:var(--cb-text);border-radius:22px;
}
.cb-sky{background:var(--cb-sky)}.cb-mint{background:var(--cb-mint)}.cb-lemon{background:var(--cb-lemon)}.cb-coral{background:var(--cb-coral)}
.cb-ocean,.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-sky{
  --cb-text:#f3f7f8;--cb-muted:rgba(243,247,248,.78);--cb-faint:rgba(243,247,248,.7);
  --cb-well:rgba(255,255,255,.12);--cb-line:rgba(255,255,255,.14);--cb-line-2:rgba(255,255,255,.24);
  --cb-surface:var(--cb-ocean);--cb-up:#8fe3c4;--cb-up-soft:rgba(143,227,196,.16);--cb-down:#ffb3a1;--cb-down-soft:rgba(255,179,161,.16);
  --cb-primary:#f3f7f8;--cb-primary-ink:#f3f7f8;--cb-c1:var(--cb-oc-1);--cb-c2:var(--cb-oc-2);--cb-c4:var(--cb-oc-3);--cb-rim:rgba(255,255,255,.1);
  color:var(--cb-text);
}
.cb-ocean{background:var(--cb-ocean);border-radius:22px}
.cb-hatch{background:repeating-linear-gradient(-45deg,var(--cb-hatch) 0 2px,transparent 2px 7px),var(--cb-hatch-bg)}
.cb-hatch-fc{border:1.5px dashed color-mix(in srgb,var(--cb-primary) 50%,transparent);background:repeating-linear-gradient(-45deg,color-mix(in srgb,var(--cb-hatch) 55%,transparent) 0 2px,transparent 2px 7px)}
.cb-lens{background:linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary) 40%,var(--cb-primary-ink));box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.cb-lens.is-fc{background:repeating-linear-gradient(-45deg,rgba(255,255,255,.28) 0 2px,transparent 2px 7px),linear-gradient(180deg,var(--cb-primary-2),var(--cb-primary))}
.cb-tip{background:var(--cb-pill);color:var(--cb-on-pill);box-shadow:var(--cb-shadow-pop)}
.cb-tip .is-up{color:#5ee6b4}.cb-tip .is-down{color:#ff9ea2}
.cb[data-theme="dark"] .cb-tip .is-up{color:#08775a}.cb[data-theme="dark"] .cb-tip .is-down{color:#c22d34}
.cb-mesh i{position:absolute;border-radius:50%;filter:blur(60px);opacity:.95}
.cb-mesh i:nth-child(1){width:62vmax;height:62vmax;left:-18vmax;top:-24vmax;background:radial-gradient(closest-side,var(--cb-mesh-a),transparent);animation:cb-drift-a 26s ease-in-out infinite alternate}
.cb-mesh i:nth-child(2){width:70vmax;height:70vmax;right:-24vmax;bottom:-30vmax;background:radial-gradient(closest-side,var(--cb-mesh-b),transparent);animation:cb-drift-b 32s ease-in-out infinite alternate}
.cb-mesh i:nth-child(3){width:46vmax;height:46vmax;right:8vmax;top:-16vmax;background:radial-gradient(closest-side,var(--cb-mesh-c),transparent);animation:cb-drift-c 22s ease-in-out infinite alternate}
@keyframes cb-drift-a{to{transform:translate3d(8vmax,6vmax,0) scale(1.08)}}
@keyframes cb-drift-b{to{transform:translate3d(-7vmax,-5vmax,0) scale(1.1)}}
@keyframes cb-drift-c{to{transform:translate3d(-6vmax,7vmax,0) scale(.92)}}
.cb-ping::after{content:'';position:absolute;inset:-4px;border-radius:50%;border:1.5px solid currentColor;opacity:0;animation:cb-ping 2.2s cubic-bezier(.2,.6,.3,1) infinite}
@keyframes cb-ping{0%{transform:scale(.4);opacity:.9}80%,100%{transform:scale(1.5);opacity:0}}
.cb-dock-btn{position:relative;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;opacity:.74;transition:opacity .2s,background-color .2s}
.cb-dock-btn:hover,.cb-dock-btn:focus-visible,.cb-dock-btn[aria-current="page"],.cb-dock-btn[aria-expanded="true"]{opacity:1;background:rgba(255,255,255,.13)}
.cb-dock-btn:focus-visible{outline-color:var(--cb-on-dock)}
.cb-dock-btn[aria-current="page"]::after{content:'';position:absolute;right:3px;top:50%;width:5px;height:5px;margin-top:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[aria-current="page"]::after{background:#fff}
.cb-tipr{position:absolute;left:calc(100% + 14px);top:50%;translate:0 -50%;padding:6px 10px;border-radius:10px;background:var(--cb-float);color:var(--cb-text);box-shadow:var(--cb-shadow-pop);font-size:12.5px;font-weight:600;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .18s}
.cb-dock-btn:hover .cb-tipr,.cb-dock-btn:focus-visible .cb-tipr{opacity:1}
@media (max-width:1023.98px){
  .cb-dock-btn[aria-current="page"]::after{right:auto;left:50%;top:auto;bottom:3px;margin:0 0 0 -2.5px}
  .cb-tipr{display:none}
}
.cb-scroll{scrollbar-width:thin;scrollbar-color:var(--cb-line-2) transparent}
.cb-noscroll{scrollbar-width:none}.cb-noscroll::-webkit-scrollbar{display:none}
.cb-row{transition:background-color .15s}
.cb-row:hover{background:var(--cb-surface-2)}
.cb-locked{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
@media (min-width:1280px){.cb-locked{grid-template-columns:minmax(320px,1fr) minmax(0,2fr);flex:1;min-height:560px;gap:18px}}
.cb-callout{color:#f3f7f8;background:radial-gradient(110% 130% at 100% 0%,color-mix(in srgb,var(--cb-primary-2) 34%,transparent),transparent 58%),linear-gradient(140deg,var(--cb-ocean),color-mix(in srgb,var(--cb-ocean) 58%,#000))}
.cb[data-palette="mono"][data-theme="dark"] .cb-callout{background:radial-gradient(110% 130% at 100% 0%,rgba(255,255,255,.12),transparent 58%),linear-gradient(140deg,#2a2a2a,#111)}
.cb-sk{--cb-glass-2:color-mix(in srgb,var(--cb-float) 88%,transparent)}
.cb-dock-btn[data-on="true"]{opacity:1;background:rgba(255,255,255,.13)}
.cb-dock-btn[data-on="true"]::after{content:'';position:absolute;left:50%;bottom:3px;width:5px;height:5px;margin-left:-2.5px;border-radius:50%;background:var(--cb-mint)}
.cb[data-palette="mono"]:not([data-theme="dark"]) .cb-dock-btn[data-on="true"]::after{background:#fff}
@media (prefers-reduced-motion:reduce){.cb-mesh i,.cb-ping::after{animation:none}}
}
::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal}
`;

/* =========================================================================
   Small pieces
   ========================================================================= */
function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 3.5h15v4.2h-4.6v4.4h-4.4v4.4H6.6v4h-2.1z" fill="currentColor" />
    </svg>
  );
}

function PlatformBadge({ platform }: { platform: PlatformId }) {
  const m = PLATFORM_META[platform];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold tracking-[0.01em]"
      style={{ background: m.badgeBg, color: m.badgeFg }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: m.badgeFg }} aria-hidden="true" />
      {m.label}
    </span>
  );
}

function Avatar({ m, size = 36, ring = false }: { m: Member; size?: number; ring?: boolean }) {
  return (
    <span
      className="cb-av"
      style={
        {
          ["--h" as string]: String(m.hue),
          width: size,
          height: size,
          fontSize: size <= 28 ? 11 : 12,
          boxShadow: ring ? "0 0 0 2px var(--cb-bg)" : undefined,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      {m.initials}
    </span>
  );
}

function Count({
  value,
  format,
  duration = 1.2,
  delay = 0,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(0);
  const text = useTransform(mv, (v) => format(v));
  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const c = animate(mv, value, { duration, delay, ease: [0.33, 1, 0.68, 1] });
    return () => c.stop();
  }, [value, duration, delay, reduce, mv]);
  return <motion.span className={className}>{text}</motion.span>;
}

function Delta({ v, points = false }: { v: number; points?: boolean }) {
  const down = v < 0;
  const txt = points ? `${Math.abs(v * 100).toFixed(1)} pt` : `${Math.abs(v * 100).toFixed(1)}%`;
  return (
    <span className={`cb-delta ${down ? "is-down" : ""}`}>
      <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">{down ? "down " : "up "}</span>
      {txt}
    </span>
  );
}

function InfoDot({ text }: { text: string }) {
  return (
    <span
      className="cb-faint inline-grid place-items-center rounded-full"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      <Info size={14} aria-hidden="true" />
    </span>
  );
}

function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
  counts,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
  counts?: Partial<Record<T, number>>;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n = (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll("button")[n];
    btn?.focus();
  };
  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKey}
      className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <motion.span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          initial={false}
          animate={{ x: `${i * 100}%` }}
          transition={{ duration: 0.5, ease: EXPO }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        const n = counts?.[it.id];
        return (
          <button
            key={it.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            tabIndex={tabs && !on ? -1 : 0}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {n !== undefined && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors ${on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"}`}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface PillItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  locked?: boolean;
  trail?: ReactNode;
  attrs?: ButtonHTMLAttributes<HTMLButtonElement>;
  current?: boolean;
  sr?: string;
}

function PillTabs<T extends string>({
  items,
  value,
  onSelect,
  label,
  variant,
}: {
  items: PillItem<T>[];
  value: T | null;
  onSelect: (v: T) => void;
  label: string;
  variant: "ink" | "glass";
}) {
  const track = useRef<HTMLDivElement>(null);
  const l = useMotionValue(0);
  const r = useMotionValue(0);
  const t = useMotionValue(0);
  const b = useMotionValue(0);
  const op = useMotionValue(0);
  const clip = useTransform([l, r, t, b], ([a, c, d, e]) => `inset(${d}px ${c}px ${e}px ${a}px round 999px)`);
  const prev = useRef<[number, number] | null>(null);
  const reduce = useReducedMotion();
  const place = useCallback(
    (animated: boolean) => {
      const box = track.current;
      if (!box) return;
      const el = value ? box.querySelector<HTMLElement>(`[data-tab="${value}"]`) : null;
      if (!el || !el.offsetWidth) {
        animate(op, 0, { duration: 0.2 });
        prev.current = null;
        return;
      }
      const W = box.scrollWidth,
        H = box.offsetHeight;
      const L0 = el.offsetLeft,
        R0 = W - (el.offsetLeft + el.offsetWidth);
      t.set(el.offsetTop);
      b.set(H - (el.offsetTop + el.offsetHeight));
      const p = prev.current;
      prev.current = [L0, R0];
      if (!animated || reduce || !p) {
        l.set(L0);
        r.set(R0);
        animate(op, 1, { duration: p || !animated ? 0 : 0.25 });
        return;
      }
      animate(op, 1, { duration: 0.2 });
      const right = L0 > p[0];
      animate(l, L0, { duration: right ? 0.55 : 0.36, ease: right ? IN_OUT : [0.22, 1, 0.36, 1] });
      animate(r, R0, { duration: right ? 0.36 : 0.55, ease: right ? [0.22, 1, 0.36, 1] : IN_OUT });
    },
    [value, reduce, l, r, t, b, op],
  );
  useLayoutEffect(() => {
    place(true);
  }, [place]);
  useEffect(() => {
    const box = track.current;
    if (!box) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(box);
    return () => ro.disconnect();
  }, [place]);
  const ink = variant === "ink";
  const labelRow = (copy: boolean) =>
    items.map((it) => {
      const on = it.id === value;
      const inner = (
        <>
          {it.label}
          {it.count ? (
            <span
              className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-bold leading-4 ${copy ? (ink ? "bg-white/20 [.cb[data-theme=dark]_&]:bg-black/15" : "cb-well") : "cb-well"}`}
            >
              {it.count}
            </span>
          ) : null}
          {it.locked ? <Lock size={12} strokeWidth={2.2} aria-hidden="true" className="-ml-0.5 flex-none opacity-55" /> : null}
          {it.trail}
          {!copy && it.locked ? <span className="sr-only">, full template page</span> : null}
          {!copy && it.sr ? <span className="sr-only">{it.sr}</span> : null}
        </>
      );
      const cls = `inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-semibold ${ink ? "px-4 py-2.5 text-[13.5px]" : "px-[15px] py-2 text-[13.5px]"}`;
      return copy ? (
        <span key={it.id} className={cls}>
          {inner}
        </span>
      ) : (
        <button
          key={it.id}
          type="button"
          data-tab={it.id}
          aria-current={(it.current ?? on) ? "page" : undefined}
          {...it.attrs}
          onClick={() => onSelect(it.id)}
          className={`${cls} relative z-[1] transition-colors ${ink ? (on ? "" : "hover:bg-[var(--cb-well)]") : on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
        >
          {inner}
        </button>
      );
    });
  return (
    <nav
      aria-label={label}
      className={`cb-noscroll min-w-0 max-w-full overflow-x-auto rounded-full ${ink ? "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim)]" : "bg-[var(--cb-glass)] shadow-[inset_0_0_0_1px_var(--cb-rim),var(--cb-shadow)] backdrop-blur-md"}`}
    >
      <div ref={track} className="relative flex w-max gap-0.5 p-1">
        {labelRow(false)}
        <motion.span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[2] flex gap-0.5 p-1 ${ink ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-glass-3)] [.cb[data-theme=dark]_&]:bg-white/15"}`}
          style={{ clipPath: clip, opacity: op }}
        >
          {labelRow(true)}
        </motion.span>
      </div>
    </nav>
  );
}

function RiseTitle({ text }: { text: string }) {
  const words = text.split(" ");
  let n = 0;
  return (
    <h1
      aria-label={text}
      className="whitespace-nowrap text-[28px] font-semibold leading-[1.04] tracking-[-0.025em] lg:text-[clamp(28px,2.4vw,38px)]"
    >
      {words.map((w, wi) => (
        <span key={`${text}-${wi}`} aria-hidden="true">
          <span className="inline-block overflow-hidden pb-[.08em] align-top -mb-[.08em]">
            {[...w].map((c, ci) => {
              const d = n++ * 0.02;
              return (
                <motion.span
                  key={ci}
                  className="inline-block"
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.8, ease: EXPO, delay: d }}
                >
                  {c}
                </motion.span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </h1>
  );
}

function Odometer({ value }: { value: number }) {
  const s = num(value);
  return (
    <span className="inline-flex h-[1.3em] overflow-hidden leading-[1.3]" aria-hidden="true">
      {[...s].map((ch, i) =>
        /\d/.test(ch) ? (
          <span key={s.length - i} className="inline-block h-[1.3em] w-[.6em] overflow-hidden text-center">
            <motion.span
              className="flex flex-col"
              initial={false}
              animate={{ y: `${-Number(ch) * 1.3}em` }}
              transition={{ duration: 0.9, ease: EXPO }}
            >
              {"0123456789".split("").map((d) => (
                <span key={d} className="h-[1.3em]">
                  {d}
                </span>
              ))}
            </motion.span>
          </span>
        ) : (
          <span key={`s${s.length - i}`}>{ch}</span>
        ),
      )}
    </span>
  );
}

function Land({
  i = 0,
  className = "",
  children,
  as = "section",
  label,
}: {
  i?: number;
  className?: string;
  children: ReactNode;
  as?: "section" | "div";
  label?: string;
}) {
  const Comp = as === "section" ? motion.section : motion.div;
  return (
    <Comp
      aria-label={label}
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.9, ease: EXPO, delay: 0.05 + i * 0.07 }}
    >
      {children}
    </Comp>
  );
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setSize({ w: e.contentRect.width, h: e.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/* =========================================================================
   Dashboard
   ========================================================================= */
function KpiTile({
  i,
  tone,
  label,
  tip,
  value,
  format,
  delta,
  points,
  more,
  onMore,
  children,
}: {
  i: number;
  tone: "sky" | "mint" | "lemon" | "coral";
  label: string;
  tip: string;
  value: number;
  format: (n: number) => string;
  delta: number;
  points?: boolean;
  more: string;
  onMore: () => void;
  children: ReactNode;
}) {
  return (
    <motion.article
      className={`cb-tile cb-${tone} grid min-w-0 gap-3 px-5 pb-4 pt-[18px] max-sm:gap-2 max-sm:p-3.5`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: CALM, delay: 0.27 + i * 0.08 }}
      whileHover={{ y: -3, transition: { duration: 0.45, ease: CALM } }}
    >
      <h2 className="cb-muted flex items-center gap-1.5 text-[12.5px] font-semibold">
        {label} <InfoDot text={tip} />
      </h2>
      <div className="flex items-end justify-between gap-3">
        <div className="grid min-w-0 gap-2">
          <p className="whitespace-nowrap text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
            <Count value={value} format={format} duration={1.3} delay={0.45} />
          </p>
          <p className="cb-faint flex flex-wrap items-center gap-1.5 text-[12.5px]">
            <Delta v={delta} points={points} />
            <span className="max-sm:hidden">vs last month</span>
          </p>
        </div>
        <div className="flex h-11 w-[84px] flex-none items-end justify-end max-sm:hidden" aria-hidden="true">
          {children}
        </div>
      </div>
      <button
        type="button"
        onClick={onMore}
        className="cb-muted inline-flex w-full items-center gap-1.5 border-t border-dashed border-[var(--cb-line-2)] pt-2.5 text-left text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current max-sm:text-xs"
      >
        {more}
      </button>
    </motion.article>
  );
}

function MiniBars({ values, delay }: { values: number[]; delay: number }) {
  const max = Math.max(...values, 1);
  return (
    <span className="flex h-[42px] items-stretch gap-[5px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[13px] overflow-hidden rounded-[5px]">
          <motion.span
            className="absolute inset-0 rounded-[5px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v * 0.92, max)}%` }}
            transition={{ duration: 1, ease: EXPO, delay: delay + i * 0.08 }}
          />
        </span>
      ))}
    </span>
  );
}

function Spark({ scope, delay }: { scope: Scope; delay: number }) {
  const id = useId().replace(/:/g, "");
  const r = revenue(scope, "cur");
  const pts = Array.from({ length: 8 }, (_, i) => r[(MONTH - 7 + i + 12) % 12] ?? 0);
  const lo = Math.min(...pts) * 0.9,
    hi = Math.max(...pts);
  const xy = pts.map((v, i) => [4 + i * (76 / 7), 34 - ((v - lo) / Math.max(1, hi - lo)) * 28] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const end = xy[xy.length - 1] ?? [80, 20];
  return (
    <svg viewBox="0 0 84 40" className="h-10 w-[84px] overflow-visible" key={scope}>
      <defs>
        <linearGradient id={`${id}g`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0.28 }} />
          <stop offset="1" style={{ stopColor: "var(--cb-c1)", stopOpacity: 0 }} />
        </linearGradient>
      </defs>
      <motion.path
        d={`${line} L80 40 L4 40 Z`}
        fill={`url(#${id}g)`}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.8, delay: delay + 0.6 }}
      />
      <motion.path
        d={line}
        fill="none"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.3, ease: IN_OUT, delay }}
      />
      <motion.circle
        cx={end[0]}
        cy={end[1]}
        r={3.2}
        fill="var(--cb-surface)"
        stroke="var(--cb-c1)"
        strokeWidth={2.2}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ duration: 0.5, ease: BACK, delay: delay + 1.15 }}
      />
    </svg>
  );
}

function MiniRing({ share, delay }: { share: number; delay: number }) {
  return (
    <span className="relative h-[46px] w-[46px]">
      <svg viewBox="0 0 44 44" className="h-full w-full -rotate-90">
        <circle cx="22" cy="22" r="17" fill="none" strokeWidth={5} stroke="var(--cb-well)" />
        <motion.circle
          cx="22"
          cy="22"
          r="17"
          fill="none"
          strokeWidth={5}
          stroke="var(--cb-c3)"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: share }}
          transition={{ duration: 1.4, ease: IN_OUT, delay }}
        />
      </svg>
      <b className="absolute inset-0 grid place-items-center text-[11px] font-semibold">
        <Count value={share * 100} format={(n) => `${Math.round(n)}%`} duration={1.4} delay={delay} />
      </b>
    </span>
  );
}

function Equaliser({ values, delay }: { values: number[]; delay: number }) {
  return (
    <span className="flex h-[42px] items-stretch gap-[3px]">
      {values.map((v, i) => (
        <span key={i} className="cb-well relative w-[5px] overflow-hidden rounded-[3px]">
          <motion.span
            className="absolute inset-0 rounded-[3px]"
            style={{ background: i === values.length - 1 ? "var(--cb-primary)" : "var(--cb-c2)" }}
            initial={{ y: "100%" }}
            animate={{ y: `${fillY(v, 1)}%` }}
            transition={{ duration: 0.9, ease: EXPO, delay: delay + i * 0.04 }}
          />
        </span>
      ))}
    </span>
  );
}

const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104,
    r2 = i % 5 === 0 ? 113 : 109;
  const round2 = (n: number) => Number(n.toFixed(2));
  return {
    x1: round2(120 + r1 * Math.cos(a)),
    y1: round2(125 - r1 * Math.sin(a)),
    x2: round2(120 + r2 * Math.cos(a)),
    y2: round2(125 - r2 * Math.sin(a)),
  };
});

function Gauge({ score, scoreD }: { score: number; scoreD: number }) {
  const id = useId().replace(/:/g, "");
  const reduce = useReducedMotion();
  const v = useMotionValue(0);
  const first = useRef(true);
  useEffect(() => {
    if (reduce) {
      v.set(score);
      return;
    }
    const c = animate(v, score, { duration: 1.7, delay: first.current ? 0.45 : 0, ease: IN_OUT });
    first.current = false;
    return () => c.stop();
  }, [score, reduce, v]);
  const len = useTransform(v, (x) => x / 100);
  const kx = useTransform(v, (x) => 120 + 90 * Math.cos(Math.PI - (x / 100) * Math.PI));
  const ky = useTransform(v, (x) => 125 - 90 * Math.sin(Math.PI - (x / 100) * Math.PI));
  const txt = useTransform(v, (x) => String(Math.round(x)));
  const [lit, setLit] = useState(-1);
  useMotionValueEvent(v, "change", (x) => {
    const n = x > 0.5 ? Math.round((x / 100) * (TICKS - 1)) : -1;
    setLit((p) => (p === n ? p : n));
  });
  return (
    <div className="relative mx-auto mt-0.5 w-full max-w-[290px]">
      <svg viewBox="0 0 240 136" className="block h-auto w-full overflow-visible" role="img" aria-label={`Sales score ${score} of 100`}>
        <defs>
          <linearGradient id={`${id}g`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: "var(--cb-c2)" }} />
            <stop offset=".55" style={{ stopColor: "var(--cb-c1)" }} />
            <stop offset="1" style={{ stopColor: "var(--cb-c4)" }} />
          </linearGradient>
        </defs>
        <g>
          {TICK_LINES.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke="var(--cb-primary)"
              strokeWidth={2}
              strokeLinecap="round"
              style={{ opacity: i <= lit ? 0.85 : 0.14, transition: "opacity .25s" }}
            />
          ))}
        </g>
        <path d={GAUGE_ARC} fill="none" stroke="var(--cb-well)" strokeWidth={16} strokeLinecap="round" />
        <motion.path d={GAUGE_ARC} fill="none" stroke={`url(#${id}g)`} strokeWidth={16} strokeLinecap="round" style={{ pathLength: len }} />
        <motion.circle r={10} cx={kx} cy={ky} fill="var(--cb-surface)" stroke="var(--cb-primary)" strokeWidth={3} />
        <motion.circle r={4} cx={kx} cy={ky} fill="var(--cb-primary)" />
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center gap-0.5">
        <p className="flex items-center gap-1.5">
          <motion.b className="text-[34px] font-semibold leading-none tracking-[-0.035em]">{txt}</motion.b>
          <span className={`cb-delta ${scoreD < 0 ? "is-down" : ""}`}>
            <ArrowUp size={12} strokeWidth={2.4} aria-hidden="true" />
            {scoreD >= 0 ? "+" : "−"}
            {Math.abs(scoreD)}
          </span>
        </p>
        <small className="cb-faint text-xs">of 100 points</small>
      </div>
    </div>
  );
}

function RevenueChart({ scope }: { scope: Scope }) {
  const [year, setYear] = useState<"cur" | "prev">("cur");
  const [pinned, setPinned] = useState(MONTH);
  const [shown, setShown] = useState(MONTH);
  const [capKey, setCapKey] = useState(0);
  const [entered, setEntered] = useState(false);
  const [plotRef, plot] = useSize<HTMLDivElement>();
  const colsRef = useRef<HTMLDivElement>(null);
  const btns = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion();
  useEffect(() => {
    const t = window.setTimeout(() => setEntered(true), reduce ? 0 : 1500);
    return () => window.clearTimeout(t);
  }, [reduce]);
  const data = revenue(scope, year),
    prev = revenue(scope, "prev"),
    cur = revenue(scope, "cur");
  const max = axisMax(scope);
  const isFc = (i: number) => year === "cur" && i > MONTH;
  const done = data.filter((_, i) => !isFc(i));
  const avg = done.reduce((a, b) => a + b, 0) / done.length;
  const total = done.reduce((a, b) => a + b, 0) * 1000;
  const yr = year === "cur" ? YEAR : YEAR - 1;
  const v = data[shown] ?? 0;
  const yoy = year === "cur" ? ((cur[shown] ?? 0) - (prev[shown] ?? 1)) / (prev[shown] ?? 1) : null;
  const H = plot.h || 238;
  const barTop = (H * fillY(v, max)) / 100;
  const tipY = Math.max(-10, barTop - 96 - 14);
  const nearest = (x: number) => {
    const box = colsRef.current?.getBoundingClientRect();
    if (!box || !box.width) return shown;
    return Math.max(0, Math.min(11, Math.floor(((x - box.left) / box.width) * 12)));
  };
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const n =
      e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? 11 : -1;
    if (n < 0 || n > 11) return;
    e.preventDefault();
    setPinned(n);
    setShown(n);
    btns.current[n]?.focus();
  };
  const glide = entered ? { duration: 0.55, ease: EXPO } : { duration: 0.7, ease: EXPO, delay: 1.5 };
  return (
    <>
      <header className="mb-3.5 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Revenue{" "}
          <InfoDot
            text={`Monthly revenue in INR across ${scope === "all" ? "Amazon, Flipkart & Myntra" : PLATFORM_META[scope].label}.`}
          />
        </h2>
        <span className="cb-faint text-[12.5px] max-sm:order-3 max-sm:w-full">
          {money(total)} {year === "cur" ? "so far this year" : `in ${YEAR - 1}`}
        </span>
        <div className="ml-auto">
          <Segmented
            small
            label="Year"
            items={[
              { id: "prev", label: String(YEAR - 1) },
              { id: "cur", label: String(YEAR) },
            ]}
            value={year}
            onChange={(y) => setYear(y as "cur" | "prev")}
          />
        </div>
      </header>
      <div className="relative pb-7">
        <div ref={plotRef} className="relative h-[238px] max-sm:h-[210px]">
          <div className="absolute inset-0 flex flex-col justify-between" aria-hidden="true">
            {Array.from({ length: 5 }, (_, i) => (
              <div key={i} className="relative h-0 pl-12 max-sm:pl-[40px]">
                <motion.i
                  className="block origin-left border-t border-dashed border-[var(--cb-line-2)]"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 1.1, ease: EXPO, delay: 0.55 + i * 0.06 }}
                />
                <span className="cb-faint absolute left-0 -top-2 w-10 text-right text-[11px] max-sm:w-8">
                  <Count value={max * (1 - i / 4)} format={(n) => (n < 0.5 ? "₹0" : `₹${Math.round(n)}k`)} duration={0.9} />
                </span>
              </div>
            ))}
          </div>
          <motion.div
            className="pointer-events-none absolute left-12 right-0 top-0 z-[2] h-0 border-t-[1.5px] border-dashed border-[var(--cb-c4)] max-sm:left-[40px]"
            initial={{ opacity: 0, y: H }}
            animate={{ opacity: 1, y: H * (1 - avg / max) }}
            transition={{ duration: 1, ease: EXPO, delay: entered ? 0.15 : 1.3 }}
            aria-hidden="true"
          >
            <span className="absolute -top-[21px] right-0 rounded-md bg-[var(--cb-sea-soft)] px-[7px] py-px text-[11px] font-semibold text-[var(--cb-sea)]">
              avg {moneyK(avg * 1000)}
            </span>
          </motion.div>
          <div
            ref={colsRef}
            role="group"
            aria-label={`Monthly revenue, ${yr}. Use the arrow keys to read each month.`}
            className="absolute inset-y-0 left-12 right-0 grid grid-cols-12 max-sm:left-[40px]"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const i = nearest(e.clientX);
                if (i !== shown) setShown(i);
              }
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "mouse") setShown(pinned);
            }}
            onClick={(e) => {
              const i = nearest(e.clientX);
              setPinned(i);
              setShown(i);
              setCapKey((k) => k + 1);
            }}
          >
            <motion.div
              className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex justify-center"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", opacity: 0 }}
              animate={{ x: `${shown * 100}%`, opacity: 1 }}
              transition={{ x: glide, opacity: { duration: 0.3, delay: entered ? 0 : 1.4 } }}
              aria-hidden="true"
            >
              <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                <motion.span
                  className={`cb-lens absolute inset-0 rounded-full ${isFc(shown) ? "is-fc" : ""}`}
                  initial={{ y: "100%" }}
                  animate={{ y: `${fillY(v, max)}%` }}
                  transition={entered ? { duration: 0.6, ease: EXPO } : { duration: 0.8, ease: EXPO, delay: 1.5 }}
                >
                  <motion.span
                    key={capKey}
                    className="absolute left-1/2 top-[7px] -ml-[5px] h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_0_4px_rgba(255,255,255,.3)]"
                    initial={{ scale: capKey ? 1.8 : 1 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.6, ease: BACK }}
                  />
                </motion.span>
              </span>
            </motion.div>
            {MONTHS.map((m, i) => (
              <button
                key={m}
                ref={(el) => {
                  btns.current[i] = el;
                }}
                type="button"
                tabIndex={i === pinned ? 0 : -1}
                aria-label={`${m} ${yr}: ${moneyK((data[i] ?? 0) * 1000)}${isFc(i) ? " forecast" : ""}`}
                onFocus={() => setShown(i)}
                onBlur={() => setShown(pinned)}
                onKeyDown={onKey(i)}
                className="group relative flex h-full justify-center rounded-[10px] focus-visible:outline-offset-[-2px]"
              >
                <span className="relative h-full w-[min(30px,66%)] overflow-hidden rounded-full">
                  <motion.span
                    className={`absolute inset-0 rounded-full ${isFc(i) ? "cb-hatch-fc" : "cb-hatch"}`}
                    initial={{ y: "100%" }}
                    animate={{ y: `${fillY(data[i] ?? 0, max)}%` }}
                    transition={{
                      duration: entered ? 0.77 : 1.1,
                      ease: EXPO,
                      delay: (entered ? 0.05 : 0.55) + i * (entered ? 0.03 : 0.045),
                    }}
                  />
                </span>
                <motion.span
                  className={`absolute -bottom-[25px] text-[11px] transition-colors ${i === shown ? "font-semibold" : "cb-faint"}`}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: 0.5 + i * 0.03 }}
                >
                  {m}
                </motion.span>
              </button>
            ))}
            <motion.div
              className="pointer-events-none absolute left-0 top-0 z-[3]"
              style={{ width: "calc(100% / 12)" }}
              initial={{ x: "0%", y: tipY, opacity: 0, scale: 0.9 }}
              animate={{ x: `${shown * 100}%`, y: tipY, opacity: 1, scale: 1 }}
              transition={{
                x: glide,
                y: glide,
                opacity: { duration: 0.4, delay: entered ? 0 : 1.95 },
                scale: { duration: 0.5, ease: BACK, delay: entered ? 0 : 1.95 },
              }}
              aria-hidden="true"
            >
              <motion.div
                className="cb-tip absolute left-1/2 top-0 min-w-[164px] rounded-xl px-3 py-2.5 text-xs"
                initial={false}
                animate={{ x: `-${10 + (shown / 11) * 80}%` }}
                transition={glide}
              >
                <p className="mb-[7px] flex items-center justify-between gap-2 font-semibold">
                  <span>
                    {MONTHS[shown]} {yr}
                  </span>
                  {isFc(shown) && (
                    <em className="rounded-[5px] bg-[rgba(142,195,234,.25)] px-1.5 py-px text-[11px] not-italic">
                      Forecast
                    </em>
                  )}
                </p>
                <dl className="m-0 grid gap-1">
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Revenue</dt>
                    <dd className="m-0 font-semibold">
                      <Count value={v * 1000} format={money} duration={0.6} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">Orders</dt>
                    <dd className="m-0 font-semibold">
                      <Count value={(v * 1000) / AOV[scope]} format={num} duration={0.6} />
                    </dd>
                  </div>
                  <div className="flex justify-between gap-[18px]">
                    <dt className="opacity-70">vs last year</dt>
                    <dd className={`m-0 font-semibold ${yoy === null ? "" : yoy >= 0 ? "is-up" : "is-down"}`}>
                      {yoy === null ? "—" : `${yoy >= 0 ? "+" : "−"}${Math.abs(yoy * 100).toFixed(1)}%`}
                    </dd>
                  </div>
                </dl>
              </motion.div>
            </motion.div>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {MONTHS[shown]} {yr}: {money(v * 1000)} revenue{isFc(shown) ? " (forecast)" : ""}.
        </p>
      </div>
    </>
  );
}

function Heatmap({ scope }: { scope: Scope }) {
  const h = heat(scope);
  const max = Math.max(...h.flat());
  const level = (v: number) => (v <= 0 ? 0 : Math.max(1, Math.ceil((v / max) * 4)));
  const [hot, setHot] = useState<{ r: number; c: number; x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    first.current = false;
  }, []);
  const busiest = h.flatMap((row, r) => row.map((v, c) => ({ v, r, c }))).sort((a, b) => b.v - a.v)[0];
  const show = (r: number, c: number, el: HTMLElement) => {
    const card = cardRef.current?.getBoundingClientRect();
    const rc = el.getBoundingClientRect();
    if (!card) return;
    setHot({ r, c, x: rc.left - card.left + rc.width / 2, y: rc.top - card.top });
  };
  return (
    <div ref={cardRef} className="relative">
      <header className="mb-3.5 flex min-h-8 items-center gap-2.5">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Order peak hours{" "}
          <InfoDot text="When buyers browse & place orders across your connected marketplaces." />
        </h2>
        <div className="cb-faint ml-auto flex items-center gap-1 text-[11px]" aria-hidden="true">
          <span className="mx-[3px]">0</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <i
              key={l}
              className={`h-3.5 w-3.5 rounded ${l >= 3 ? "max-sm:hidden" : ""}`}
              style={{ background: `var(--cb-heat-${l})` }}
            />
          ))}
          <span className="mx-[3px]">{max >= 1000 ? `${Math.round(max / 1000)}k+` : max}</span>
        </div>
      </header>
      <div
        className="grid grid-cols-[98px_repeat(7,minmax(0,1fr))] items-center gap-[7px] max-md:grid-cols-[50px_repeat(7,minmax(0,1fr))] max-md:gap-[5px]"
        role="img"
        aria-label={
          busiest ? `Busiest: ${DAYS[busiest.c]} ${DAYPARTS[busiest.r]} with ${num(busiest.v)} visits.` : "Order peak hours"
        }
        onPointerLeave={() => setHot(null)}
      >
        <span />
        {DAYS.map((d) => (
          <span key={d} className="cb-faint text-center text-[11px]">
            {d}
          </span>
        ))}
        {h.map((row, r) => (
          <div key={r} className="contents">
            <span className="cb-faint whitespace-nowrap text-[11px]">
              <span className="max-md:hidden">{DAYPARTS[r]}</span>
              <span className="md:hidden">{DAYPART_SHORT[r]}</span>
            </span>
            {row.map((v, c) => {
              const dist = Math.hypot(r - 1.5, c - 3);
              return (
                <span key={c} className="h-8 max-md:h-[26px]" onPointerEnter={(e) => show(r, c, e.currentTarget)}>
                  <motion.i
                    key={`${scope}`}
                    className="block h-full rounded-[10px] max-md:rounded-[7px]"
                    style={{
                      background: `var(--cb-heat-${level(v)})`,
                      boxShadow:
                        hot && hot.r === r && hot.c === c
                          ? "0 0 0 2px var(--cb-surface), 0 0 0 3.5px var(--cb-primary)"
                          : undefined,
                      transition: "background-color .35s, box-shadow .2s",
                    }}
                    initial={first.current ? { scale: 0.3, opacity: 0 } : { scale: 0.55, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={
                      first.current
                        ? { duration: 0.7, ease: BACK, delay: 0.6 + (r * 7 + c) * 0.027 }
                        : { duration: 0.6, ease: BACK, delay: 0.1 + dist * 0.06 }
                    }
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <AnimatePresence>
        {hot && (
          <motion.div
            className="cb-tip pointer-events-none absolute left-0 top-0 z-[3] grid gap-px whitespace-nowrap rounded-[10px] px-[11px] py-[7px] text-xs"
            initial={{ opacity: 0, scale: 0.94, x: hot.x, y: hot.y - 52 }}
            animate={{ opacity: 1, scale: 1, x: hot.x, y: hot.y - 52 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{
              x: { duration: 0.35, ease: CALM },
              y: { duration: 0.35, ease: CALM },
              default: { duration: 0.25, ease: BACK },
            }}
            style={{ translateX: "-50%" }}
            aria-hidden="true"
          >
            <b className="font-semibold">{num(h[hot.r]?.[hot.c] ?? 0)} buyer visits</b>
            <span className="opacity-70">
              {DAYS[hot.c]}, {DAYPARTS[hot.r]}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const GAP = 1.4;
function PlatformDonut({
  platforms,
  totalRevenue,
}: {
  platforms: PlatformMetrics[];
  totalRevenue: number;
}) {
  const [focus, setFocus] = useState(-1);
  const first = useRef(true);
  useEffect(() => {
    first.current = false;
  }, []);

  let acc = 0;
  const segs = platforms.map((p) => {
    const s = { start: acc, len: (p.revenue / Math.max(1, totalRevenue)) * 100 };
    acc += s.len;
    return s;
  });
  const big = platforms.reduce((b, p, j) => (p.revenue > (platforms[b]?.revenue ?? 0) ? j : b), 0);
  const k = focus < 0 ? big : focus;
  const p = platforms[k];

  return (
    <>
      <header className="mb-3.5 flex min-h-8 items-center">
        <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
          Revenue by site{" "}
          <InfoDot text="Which marketplace brings the most revenue right now so you know where to focus." />
        </h2>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_168px] items-center gap-[18px] max-sm:grid-cols-1">
        <div className="min-w-0">
          <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em]">
            <Count value={totalRevenue} format={money} duration={1.3} delay={first.current ? 0.8 : 0.1} />
          </p>
          <p className="cb-faint mt-1.5 flex items-center gap-1.5 text-[12.5px]">
            Top site: <strong className="text-[var(--cb-text)]">{platforms[0]?.label}</strong> <Delta v={platforms[0]?.growth ?? 0.18} />
          </p>
          <ul className="m-0 mt-3.5 grid list-none gap-0.5 p-0">
            {platforms.map((part, i) => (
              <li key={part.platform}>
                <button
                  type="button"
                  aria-pressed={focus === i}
                  aria-label={`${part.label}: ${money(part.revenue)} (${Math.round(part.share * 100)}%)`}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(-1)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(-1)}
                  onClick={() => setFocus((f) => (f === i ? -1 : i))}
                  className={`-ml-2 flex w-full items-center gap-[9px] rounded-[9px] px-2 py-1.5 transition-[background-color,opacity] duration-200 hover:bg-[var(--cb-well)] ${focus >= 0 && focus !== i ? "opacity-40" : ""}`}
                >
                  <i className="h-2.5 w-2.5 flex-none rounded-[3px]" style={{ background: `var(--cb-c${i + 1})` }} />
                  <span className="cb-muted flex-1 text-left text-[12.5px]">
                    {part.label} <small className="cb-faint">({part.orders})</small>
                  </span>
                  <b className="text-[12.5px] font-semibold">
                    <Count value={part.revenue} format={money} duration={1.1} delay={first.current ? 0.8 : 0.1} />
                  </b>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative aspect-square w-[168px] max-sm:row-start-1 max-sm:w-40 max-sm:justify-self-center">
          <svg viewBox="0 0 160 160" className="block h-full w-full overflow-visible" role="img" aria-label="Revenue by marketplace">
            <circle cx="80" cy="80" r="62" fill="none" stroke="var(--cb-well)" strokeWidth={20} />
            {segs.map((s, i) => (
              <motion.circle
                key={platforms[i]?.platform ?? i}
                cx="80"
                cy="80"
                r="62"
                fill="none"
                strokeWidth={20}
                stroke={`var(--cb-c${i + 1})`}
                className="cursor-pointer"
                onPointerEnter={() => setFocus(i)}
                onPointerLeave={() => setFocus(-1)}
                initial={{ pathLength: 0, rotate: -90 }}
                animate={{
                  pathLength: Math.max(0, s.len - GAP) / 100,
                  rotate: -90 + (s.start + GAP / 2) * 3.6,
                  opacity: focus < 0 || focus === i ? 1 : 0.32,
                  scale: focus === i ? 1.06 : 1,
                }}
                transition={{
                  pathLength: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 },
                  rotate: { duration: first.current ? 1.1 : 0.9, ease: IN_OUT, delay: first.current ? 0.7 + i * 0.18 : 0.1 },
                  default: { duration: 0.45, ease: CALM },
                }}
                style={{ originX: "50%", originY: "50%" }}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
            <b className="text-[26px] font-semibold leading-[1.1] tracking-[-0.03em]">
              <Count value={p ? p.share * 100 : 0} format={(n) => `${Math.round(n)}%`} duration={0.6} />
            </b>
            <small className="cb-faint text-xs">{p?.label}</small>
          </div>
        </div>
      </div>
    </>
  );
}

function DashboardView({
  storeName,
  orders,
  platforms,
  topPlatform,
  totalRevenue,
  onGo,
  onOpenOrder,
  onSimulateOrder,
  onSyncNow,
  syncing,
  toast,
}: {
  storeName: string;
  orders: MarketplaceOrder[];
  platforms: PlatformMetrics[];
  topPlatform: PlatformMetrics;
  totalRevenue: number;
  onGo: (v: View) => void;
  onOpenOrder: (id: string) => void;
  onSimulateOrder: (platform: PlatformId) => void;
  onSyncNow: () => void;
  syncing: boolean;
  toast: (t: string) => void;
}) {
  const [scope, setScope] = useState<Scope>("all");
  const [exported, setExported] = useState(false);
  const [simMenu, setSimMenu] = useState(false);

  const scopedOrders = useMemo(
    () => (scope === "all" ? orders : orders.filter((o) => o.platform === scope)),
    [orders, scope],
  );
  const activeSales = useMemo(
    () => scopedOrders.filter(isOpen).reduce((s, o) => s + orderTotal(o), 0),
    [scopedOrders],
  );
  const orderRevTotal = useMemo(
    () => scopedOrders.reduce((s, o) => s + orderTotal(o), 0),
    [scopedOrders],
  );
  const unitsFromOrders = useMemo(
    () => scopedOrders.reduce((s, o) => s + itemsOf(o), 0),
    [scopedOrders],
  );

  const k = KPI_BASE[scope];
  const r = revenue(scope, "cur");
  const rev = (r[MONTH] ?? 0) * 1000 + orderRevTotal;
  const prevRev = (r[MONTH - 1] ?? 1) * 1000;
  const last3 = [r[MONTH - 2] ?? 0, r[MONTH - 1] ?? 0, (r[MONTH] ?? 0) + orderRevTotal / 1000];

  const focusNote: [string, string] =
    scope === "all"
      ? [
          `${topPlatform.label} leads with ${Math.round(topPlatform.share * 100)}% of revenue`,
          `${topPlatform.label} brought ${money(topPlatform.revenue)} across ${topPlatform.orders} recent orders. Prioritise stock & ads here.`,
        ]
      : scope === "myntra"
        ? ["Myntra is your fastest-growing channel", "Fashion & apparel margins are highest on Myntra with +21.4% MoM lift."]
        : scope === "amazon"
          ? ["Amazon steady on Prime & repeat buyers", "Auto-sync keeps FBA & Easy Ship dispatches ahead of SLA."]
          : ["Flipkart volume steady, watch COD returns", "Prepaid UPI orders convert 2.1x faster on Flipkart than COD."];

  const doExport = () => {
    const label = scope === "all" ? "all-platforms" : scope;
    const rows: (string | number)[][] = [
      [storeName, `Marketplace export (${label})`],
      [],
      ["Order ID", "Platform", "Customer", "City", "Status", "Total (INR)"],
      ...scopedOrders.map((o) => [o.id, PLATFORM_META[o.platform].label, o.customer, o.city, o.status, orderTotal(o)]),
    ];
    const csv = rows
      .map((row) =>
        row
          .map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c)))
          .join(","),
      )
      .join("\n");
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `corbel-${label}-${YEAR}.csv`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      /* sandboxed preview fallback */
    }
    setExported(true);
    window.setTimeout(() => setExported(false), 1600);
    toast(`Exported corbel-${label}-${YEAR}.csv`);
  };

  return (
    <div className="flex flex-col gap-4">
      <motion.div
        className="flex flex-wrap items-center justify-between gap-2.5"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.15 }}
      >
        <div className="cb-noscroll max-w-full overflow-x-auto max-sm:flex-1 max-sm:[&>div]:w-full">
          <Segmented tabs label="Marketplace channel" items={SCOPES} value={scope} onChange={setScope} />
        </div>
        <p className="cb-faint flex items-center gap-1.5 text-[12.5px] max-xl:hidden">
          <Clock size={15} aria-hidden="true" />
          Live sync · Amazon, Flipkart & Myntra
        </p>
        <div className="relative flex flex-wrap gap-2 max-sm:w-full">
          <button type="button" className="cb-btn max-sm:flex-1" onClick={onSyncNow}>
            <RefreshCw size={15} className={syncing ? "animate-spin" : ""} aria-hidden="true" />
            Sync APIs
          </button>
          <div className="relative">
            <button
              type="button"
              className="cb-btn"
              onClick={() => setSimMenu((s) => !s)}
              aria-expanded={simMenu}
            >
              <Plus size={15} aria-hidden="true" />
              Simulate Order
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            <AnimatePresence>
              {simMenu && (
                <motion.div
                  className="cb-float absolute right-0 top-[calc(100%+8px)] z-40 grid w-52 gap-1 rounded-[18px] p-1.5"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.97 }}
                  transition={{ duration: 0.25, ease: BACK }}
                >
                  {(["myntra", "amazon", "flipkart"] as PlatformId[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setSimMenu(false);
                        onSimulateOrder(p);
                      }}
                      className="flex items-center justify-between rounded-[12px] px-3 py-2 text-left text-[13px] font-semibold transition-colors hover:bg-[var(--cb-well)]"
                    >
                      <span>New {PLATFORM_META[p].label} order</span>
                      <Plus size={14} className="cb-muted" />
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <button type="button" className="cb-btn cb-btn-ink max-sm:flex-1" onClick={doExport}>
            <motion.span
              key={String(exported)}
              initial={{ scale: 0.72 }}
              animate={{ scale: 1 }}
              transition={{ duration: 0.55, ease: BACK }}
              className="inline-flex"
            >
              {exported ? <Check size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
            </motion.span>
            Export
          </button>
        </div>
      </motion.div>

      <div className="@container" role="tabpanel" aria-label={SCOPES.find((s) => s.id === scope)?.label}>
        <div className="grid grid-cols-12 gap-4 max-sm:gap-3">
          <section aria-label="Key figures" className="col-span-12 grid grid-cols-2 gap-4 max-sm:gap-2.5 @[760px]:grid-cols-4">
            <KpiTile
              i={0}
              tone="sky"
              label="Active orders value"
              tip="Value of open orders (pending, paid, packed) waiting to ship."
              value={activeSales}
              format={money}
              delta={0.142}
              more={`See ${scopedOrders.filter(isOpen).length} open orders`}
              onMore={() => onGo("orders")}
            >
              <MiniBars values={last3} delay={0.45} />
            </KpiTile>
            <KpiTile
              i={1}
              tone="mint"
              label="Total revenue"
              tip="Combined INR revenue across selected marketplaces this month."
              value={rev}
              format={money}
              delta={(rev - prevRev) / prevRev}
              more="View order breakdown"
              onMore={() => onGo("orders")}
            >
              <Spark scope={scope} delay={0.45} />
            </KpiTile>
            <KpiTile
              i={2}
              tone="lemon"
              label="Units sold"
              tip="Total items sold across selected channels against monthly goal."
              value={k.unitsBase + unitsFromOrders}
              format={num}
              delta={k.unitsD}
              more="Check stock & workspace"
              onMore={() => onGo("workspace")}
            >
              <MiniRing share={Math.min(1, (k.unitsBase + unitsFromOrders) / UNIT_TARGET[scope])} delay={0.45} />
            </KpiTile>
            <KpiTile
              i={3}
              tone="coral"
              label="Conversion rate"
              tip="Share of product views that turn into confirmed orders."
              value={k.conv}
              format={(n) => pct(n, 1)}
              delta={k.convD}
              points
              more="See live orders"
              onMore={() => onGo("orders")}
            >
              <Equaliser values={EQ[scope]} delay={0.45} />
            </KpiTile>
          </section>

          <Land
            i={1}
            className="cb-ocean col-span-12 flex flex-col p-5 max-sm:p-4 @[700px]:grid @[700px]:grid-cols-2 @[700px]:items-center @[700px]:gap-x-6 @[1100px]:col-span-4 @[1100px]:flex"
            label="Platform Focus"
          >
            <header className="mb-3.5 flex min-h-8 items-center @[700px]:col-span-2">
              <h2 className="flex items-center gap-1.5 text-[15px] font-semibold">
                Platform focus{" "}
                <InfoDot text="Highlights which site is driving the highest revenue and growth right now." />
              </h2>
            </header>
            <Gauge score={k.score} scoreD={k.scoreD} />
            <div className="flex flex-col @[1100px]:contents">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={focusNote[0]}
                  className="mt-4 grid gap-1"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}
                  transition={{ duration: 0.5, ease: CALM }}
                >
                  <h3 className="text-sm font-semibold">{focusNote[0]}</h3>
                  <p className="cb-muted text-[12.5px]">{focusNote[1]}</p>
                </motion.div>
              </AnimatePresence>
              <button
                type="button"
                onClick={() => onGo("orders")}
                className="mt-auto inline-flex items-center gap-1.5 self-start pt-3.5 text-[12.5px] font-semibold underline decoration-[var(--cb-line-2)] underline-offset-[3px] hover:decoration-current"
              >
                Manage {topPlatform.label} orders <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </Land>

          <Land i={2} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-8" label="Revenue">
            <RevenueChart scope={scope} />
          </Land>

          <Land i={3} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-7" label="Order peak hours">
            <Heatmap scope={scope} />
          </Land>

          <Land i={4} className="cb-pane col-span-12 p-5 max-sm:p-4 @[1100px]:col-span-5" label="Revenue by site">
            <PlatformDonut platforms={platforms} totalRevenue={totalRevenue} />
          </Land>

          {/* Latest Unified Orders Strip */}
          <Land i={5} className="cb-pane col-span-12 overflow-hidden" label="Latest incoming orders">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--cb-line)] px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                <span className="cb-ping relative h-2 w-2 rounded-full bg-[var(--cb-up)]" aria-hidden="true" />
                Live unified order stream
              </h2>
              <button
                type="button"
                onClick={() => onGo("orders")}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline"
              >
                All {orders.length} orders <ArrowRight size={14} />
              </button>
            </div>
            <div className="cb-scroll overflow-x-auto">
              <table className="w-full border-collapse text-[13.5px]">
                <tbody>
                  {scopedOrders.slice(0, 5).map((o) => (
                    <tr
                      key={o.id}
                      onClick={() => onOpenOrder(o.id)}
                      className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0"
                    >
                      <td className="whitespace-nowrap py-3 pl-5 pr-3 font-semibold">{o.id}</td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <PlatformBadge platform={o.platform} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <b className="font-semibold">{o.customer}</b>{" "}
                        <span className="cb-faint text-xs">· {o.city}</span>
                      </td>
                      <td className="cb-muted max-w-[260px] truncate px-3 py-3 max-md:hidden">
                        {o.lines.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                      </td>
                      <td className="cb-muted whitespace-nowrap px-3 py-3 max-sm:hidden">
                        {relTimeFromIso(o.placedAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right font-semibold">
                        {money(orderTotal(o))}
                      </td>
                      <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                        <StatusDot s={o.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Land>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   Orders
   ========================================================================= */
type OrderTab = "all" | OrderStatus;
const ORDER_TABS: { id: OrderTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "paid", label: "Paid" },
  { id: "packed", label: "Packed" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
];

function StatusDot({ s }: { s: OrderStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12.5px] font-medium">
      <span className="h-2 w-2 rounded-full" style={{ background: STATUS_DOT[s] }} aria-hidden="true" />
      {STATUS_LABEL[s]}
    </span>
  );
}

function OrdersView({
  orders,
  onOpen,
  onSimulateOrder,
}: {
  orders: MarketplaceOrder[];
  onOpen: (id: string) => void;
  onSimulateOrder: (platform: PlatformId) => void;
}) {
  const [tab, setTab] = useState<OrderTab>("all");
  const [ch, setCh] = useState<"all" | PlatformId>("all");
  const [q, setQ] = useState("");
  const counts = useMemo(() => {
    const c: Partial<Record<OrderTab, number>> = { all: orders.length };
    FLOW.forEach((s) => {
      c[s] = orders.filter((o) => o.status === s).length;
    });
    return c;
  }, [orders]);

  const shown = orders.filter(
    (o) =>
      (tab === "all" || o.status === tab) &&
      (ch === "all" || o.platform === ch) &&
      (!q.trim() ||
        `${o.id} ${o.customer} ${o.city} ${o.platform} ${o.lines.map((l) => l.name).join(" ")}`
          .toLowerCase()
          .includes(q.trim().toLowerCase().replace(/^#/, ""))),
  );
  const open = orders.filter(isOpen);
  const totalRev = orders.reduce((s, o) => s + orderTotal(o), 0);
  const stats = [
    {
      label: "Open orders",
      value: open.length,
      f: num,
      meta: `${money(open.reduce((s, o) => s + orderTotal(o), 0))} waiting to ship`,
    },
    {
      label: "Ready to ship",
      value: orders.filter((o) => o.status === "packed").length,
      f: num,
      meta: "Packed & labelled",
    },
    { label: "Total order value", value: totalRev, f: money, meta: `${orders.length} synced orders` },
    {
      label: "Average order",
      value: totalRev / Math.max(1, orders.length),
      f: money2,
      meta: "Amazon, Flipkart & Myntra",
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Order figures" className="grid grid-cols-2 gap-4 max-sm:gap-2.5 xl:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            className={`${i === 0 ? "cb-tile cb-sky" : "cb-pane"} grid min-w-0 content-start gap-1.5 rounded-[22px] px-5 py-[18px] max-sm:p-4`}
            initial={{ opacity: 0, y: 26, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.9, ease: EXPO, delay: 0.1 + i * 0.07 }}
          >
            <p className="cb-muted text-[12.5px] font-semibold">{s.label}</p>
            <p className="text-[26px] font-semibold leading-[1.1] tracking-[-0.025em] max-sm:text-[22px]">
              <Count value={s.value} format={s.f} duration={1.1} delay={0.3} />
            </p>
            <p className="cb-faint truncate text-[12.5px]">{s.meta}</p>
          </motion.div>
        ))}
      </section>

      <motion.div
        className="grid gap-3"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, delay: 0.3 }}
      >
        <div className="cb-noscroll -m-[3px] overflow-x-auto p-[3px]">
          <div className="min-w-max">
            <Segmented tabs label="Order status" items={ORDER_TABS} value={tab} onChange={setTab} counts={counts} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Marketplace">
            {(
              [
                ["all", "All sites"],
                ["myntra", "Myntra"],
                ["amazon", "Amazon"],
                ["flipkart", "Flipkart"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={ch === id}
                onClick={() => setCh(id)}
                className={`h-8 rounded-full px-[13px] text-[12.5px] font-semibold transition-colors ${ch === id ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "cb-muted bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line)] hover:text-[var(--cb-text)]"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {(["myntra", "amazon", "flipkart"] as PlatformId[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onSimulateOrder(p)}
                className="cb-btn cb-btn-sm"
                title={`Simulate incoming ${PLATFORM_META[p].label} order`}
              >
                <Plus size={13} />
                {PLATFORM_META[p].short}
              </button>
            ))}
          </div>
          <label className="relative ml-auto min-w-0 flex-[1_1_220px] sm:max-w-[320px]">
            <span className="sr-only">Search orders</span>
            <Search size={16} className="cb-faint pointer-events-none absolute left-[13px] top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              className="cb-input rounded-full pl-9 max-md:text-base"
              placeholder="Order, buyer, city or product"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        </div>
      </motion.div>

      <Land i={4} className="cb-pane overflow-hidden" label="Orders">
        <div className="cb-scroll overflow-x-auto">
          <table className="w-full border-collapse text-[13.5px]">
            <thead>
              <tr className="cb-muted bg-[var(--cb-surface-2)] text-left text-xs">
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-5 pr-3.5 font-semibold max-sm:pl-4">
                  Order
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                  Site
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold">
                  Customer
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 font-semibold max-md:hidden">
                  Placed
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold max-md:hidden">
                  Items
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] px-3.5 py-2.5 text-right font-semibold">
                  Total
                </th>
                <th scope="col" className="whitespace-nowrap border-b border-[var(--cb-line)] py-2.5 pl-3.5 pr-5 font-semibold max-sm:hidden">
                  Status
                </th>
              </tr>
            </thead>
            <tbody key={`${tab}-${ch}`}>
              {shown.map((o, i) => (
                <motion.tr
                  key={o.id}
                  tabIndex={0}
                  aria-label={`Order ${o.id}, ${o.customer}, ${STATUS_LABEL[o.status]}`}
                  onClick={() => onOpen(o.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpen(o.id);
                    }
                  }}
                  className="cb-row cursor-pointer border-b border-[var(--cb-line)] last:border-b-0 focus-visible:outline-offset-[-2px]"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: CALM, delay: Math.min(i, 10) * 0.035 + 0.1 }}
                >
                  <td className="h-[52px] whitespace-nowrap py-1.5 pl-5 pr-3.5 font-semibold tracking-[.01em] max-sm:pl-4">
                    {o.id}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5">
                    <PlatformBadge platform={o.platform} />
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5">
                    <span className="flex items-center gap-2.5 leading-[1.3]">
                      <Avatar m={{ initials: initialsOf(o.customer), name: o.customer, hue: o.hue }} size={28} />
                      <span className="min-w-0">
                        <b className="block font-semibold">{o.customer}</b>
                        <small className="cb-faint block text-xs">{o.city}</small>
                      </span>
                    </span>
                  </td>
                  <td className="cb-muted whitespace-nowrap px-3.5 py-1.5 max-md:hidden">
                    {relTimeFromIso(o.placedAt)}
                  </td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right max-md:hidden">{itemsOf(o)}</td>
                  <td className="whitespace-nowrap px-3.5 py-1.5 text-right font-semibold">
                    {money2(orderTotal(o))}
                    <span className="block text-left sm:hidden">
                      <StatusDot s={o.status} />
                    </span>
                  </td>
                  <td className="whitespace-nowrap py-1.5 pl-3.5 pr-5 max-sm:hidden">
                    <StatusDot s={o.status} />
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
          {!shown.length && (
            <div className="cb-muted grid place-items-center gap-1.5 px-4 py-14 text-center">
              <b className="font-semibold text-[var(--cb-text)]">No orders here</b>
              <span>Try another status, marketplace, or clear the search.</span>
            </div>
          )}
        </div>
      </Land>
    </div>
  );
}

function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!open) return;
    back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const t = window.setTimeout(() => closeRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      back.current?.focus();
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
          <motion.div
            className="absolute inset-0 bg-[rgba(14,24,32,.28)] backdrop-blur-[6px] [.cb[data-theme=dark]_&]:bg-black/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={typeof title === "string" ? title : "Details"}
            className="cb-float absolute bottom-3 right-3 top-3 flex w-[min(460px,calc(100vw-24px))] flex-col overflow-hidden rounded-[28px] max-sm:inset-0 max-sm:w-full max-sm:rounded-none"
            initial={{ x: "105%" }}
            animate={{ x: 0 }}
            exit={{ x: "105%" }}
            transition={{ duration: 0.55, ease: EXPO }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--cb-line)] px-[22px] py-5">
              <h2 className="text-[22px] font-bold tracking-[-0.02em]">{title}</h2>
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="cb-muted ml-auto grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[var(--cb-well)] hover:text-[var(--cb-text)]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <div className="cb-scroll grid flex-1 content-start gap-[18px] overflow-y-auto p-[22px]">{children}</div>
            {footer && (
              <div className="flex items-center justify-end gap-2 border-t border-[var(--cb-line)] px-[22px] py-3.5 max-sm:pb-[max(14px,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

function OrderSheet({
  order,
  onClose,
  onAdvance,
}: {
  order: MarketplaceOrder | null;
  onClose: () => void;
  onAdvance: (id: string) => void;
}) {
  const [held, setHeld] = useState<MarketplaceOrder | null>(order);
  useEffect(() => {
    if (order) setHeld(order);
  }, [order]);
  const o = order ?? held;
  const reach = o ? FLOW.indexOf(o.status) : 0;
  const next = o ? FLOW[reach + 1] : undefined;
  return (
    <Sheet
      open={!!order}
      onClose={onClose}
      title={o ? `Order ${o.id}` : "Order"}
      footer={
        o &&
        (next ? (
          <button type="button" className="cb-btn cb-btn-ink" onClick={() => onAdvance(o.id)}>
            Mark as {STATUS_LABEL[next].toLowerCase()}
          </button>
        ) : (
          <button type="button" className="cb-btn cb-btn-ink" onClick={onClose}>
            Done
          </button>
        ))
      }
    >
      {o && (
        <>
          <div className="cb-faint flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
            <PlatformBadge platform={o.platform} />
            <StatusDot s={o.status} />
            <span>Placed {relTimeFromIso(o.placedAt)}</span>
          </div>
          <ol className="relative m-0 grid list-none grid-cols-5 p-0" aria-label={`Fulfilment: ${STATUS_LABEL[o.status]}`}>
            <span className="cb-well absolute left-[10%] right-[10%] top-[13px] h-[3px] rounded-full" aria-hidden="true">
              <motion.span
                className="block h-full origin-left rounded-full bg-[var(--cb-primary)]"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: reach / 4 }}
                transition={{ duration: 0.8, ease: EXPO, delay: 0.25 }}
              />
            </span>
            {FLOW.map((s, i) => {
              const done = i <= reach;
              return (
                <li
                  key={s}
                  className="relative grid justify-items-center gap-1.5 text-center"
                  aria-current={i === reach ? "step" : undefined}
                >
                  <motion.span
                    className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-bold ${done ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "bg-[var(--cb-surface)] shadow-[inset_0_0_0_1.5px_var(--cb-line-2)] cb-faint"}`}
                    initial={false}
                    animate={{ scale: i === reach ? [0.7, 1.12, 1] : 1 }}
                    transition={{ duration: 0.6, ease: BACK, delay: 0.25 + i * 0.08 }}
                  >
                    {done ? <Check size={14} strokeWidth={2.6} aria-hidden="true" /> : i + 1}
                  </motion.span>
                  <span className={`text-[11px] ${i === reach ? "font-semibold" : "cb-faint"}`}>{STATUS_LABEL[s]}</span>
                </li>
              );
            })}
          </ol>
          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Items">
            <h3 className="text-[15px] font-semibold">Items</h3>
            <ul className="m-0 grid list-none gap-3 p-0">
              {o.lines.map((l) => (
                <li key={l.name} className="flex items-center gap-3">
                  <span
                    className="cb-thumb h-10 w-10 rounded-xl text-[13px]"
                    style={{ ["--h" as string]: String(l.hue) } as CSSProperties}
                    aria-hidden="true"
                  >
                    {initialsOf(l.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{l.name}</b>
                    <small className="cb-faint text-xs">
                      {l.qty} × {money2(l.price)}
                      {l.sku ? ` · ${l.sku}` : ""}
                    </small>
                  </span>
                  <b className="font-semibold">{money2(l.qty * l.price)}</b>
                </li>
              ))}
            </ul>
            <dl className="m-0 grid gap-1.5 text-[13.5px]">
              <div className="cb-muted flex justify-between">
                <dt>Subtotal</dt>
                <dd className="m-0">{money2(orderSubtotal(o))}</dd>
              </div>
              <div className="cb-muted flex justify-between">
                <dt>Shipping</dt>
                <dd className="m-0">{orderShipping(o) ? money2(orderShipping(o)) : "Free"}</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-[var(--cb-line-2)] pt-2 text-[15px] font-semibold">
                <dt>Total</dt>
                <dd className="m-0">{money2(orderTotal(o))}</dd>
              </div>
            </dl>
          </section>
          <section className="grid grid-cols-2 gap-3" aria-label="Delivery and payment">
            <div className="cb-well rounded-[14px] p-3.5">
              <h3 className="cb-faint mb-1 text-xs font-semibold">Ship to</h3>
              <p className="text-[13px]">
                {o.customer}
                <br />
                {o.address}
              </p>
            </div>
            <div className="cb-well rounded-[14px] p-3.5">
              <h3 className="cb-faint mb-1 text-xs font-semibold">Payment</h3>
              <p className="text-[13px]">
                {o.payment}
                <br />
                <span className="cb-muted">{o.status === "pending" ? "Awaiting dispatch" : "Settled"}</span>
              </p>
            </div>
          </section>
          <section className="grid gap-3 border-t border-[var(--cb-line)] pt-[18px]" aria-label="Activity">
            <h3 className="text-[15px] font-semibold">Activity</h3>
            <ol className="m-0 grid list-none gap-3 p-0">
              <AnimatePresence initial={false}>
                {[...o.history].reverse().map((h) => (
                  <motion.li
                    key={`${h.status}-${h.ago}`}
                    layout
                    className="flex gap-3"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.45, ease: CALM }}
                  >
                    <span
                      className="mt-1.5 h-2 w-2 flex-none rounded-full"
                      style={{ background: STATUS_DOT[h.status] }}
                      aria-hidden="true"
                    />
                    <span className="grid">
                      <b className="text-[13.5px] font-semibold">
                        {h.status === "pending" ? "Order placed" : `Marked as ${STATUS_LABEL[h.status].toLowerCase()}`}
                      </b>
                      <small className="cb-faint text-xs">
                        {relTimeMin(h.ago)} · {h.by}
                      </small>
                    </span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </section>
        </>
      )}
    </Sheet>
  );
}

/* =========================================================================
   Settings (Profile, Appearance, Marketplaces & .env, Notifications, Team)
   ========================================================================= */
type SetTab = "profile" | "store" | "notifications" | "team";
const SET_TABS: { id: SetTab; label: string }[] = [
  { id: "profile", label: "Profile" },
  { id: "store", label: "Marketplaces & .env" },
  { id: "notifications", label: "Notifications" },
  { id: "team", label: "Team" },
];
type NotifyKey = "orders" | "stock" | "messages" | "weekly" | "marketing";
const NOTIFY: { id: NotifyKey; label: string; desc: string }[] = [
  { id: "orders", label: "New orders", desc: "Instant ping for every Amazon, Flipkart, or Myntra order." },
  { id: "stock", label: "Low stock", desc: "When a SKU drops below 5 units across warehouses." },
  { id: "messages", label: "Buyer questions", desc: "Marketplace returns & buyer messages." },
  { id: "weekly", label: "Weekly platform report", desc: "Which marketplace gave the most revenue every Monday." },
  { id: "marketing", label: "Product news", desc: "New Corbel Seller Hub connectors and tips." },
];
const ROLES = ["Admin", "Store manager", "Marketing", "Fulfilment", "Support", "Viewer"];
const PALETTE_OPTS: { id: CorbelPalette; label: string; sw: string[] }[] = [
  { id: "mono", label: "Mono", sw: ["#121212", "#ffffff", "#e2e2de", "#a6a6a1"] },
  { id: "pastel", label: "Pastel", sw: ["#a9d2f1", "#a7e1ca", "#f1e08f", "#f6b4a3"] },
  { id: "ocean", label: "Ocean", sw: ["#173f5f", "#9fcbef", "#9fdce0", "#8fc6d6"] },
  { id: "sage", label: "Sage", sw: ["#234a3a", "#bfe0c4", "#ece2a8", "#e9c9a7"] },
];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface SetDraft {
  name: string;
  email: string;
  store: string;
  notify: Record<NotifyKey, boolean>;
}
interface Mate {
  name: string;
  email: string;
  role: string;
  hue: number;
  pending?: boolean;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full p-[3px] transition-colors duration-300 ${on ? "bg-[var(--cb-pill)]" : "bg-[var(--cb-line-2)]"}`}
    >
      <motion.span
        aria-hidden="true"
        className={`block h-[22px] w-[22px] rounded-full shadow-[0_1px_3px_rgba(0,0,0,.2)] ${on ? "bg-[var(--cb-on-pill)]" : "bg-white"}`}
        initial={false}
        animate={{ x: on ? 20 : 0 }}
        transition={{ duration: 0.4, ease: CALM }}
      />
    </button>
  );
}

function Field({
  label,
  children,
  hint,
  err,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  err?: string | null;
  wide?: boolean;
}) {
  return (
    <label className={`grid min-w-0 gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <span className="cb-muted text-[12.5px] font-semibold">{label}</span>
      {children}
      {err ? (
        <span className="text-[12px] font-semibold text-[var(--cb-down)]">{err}</span>
      ) : hint ? (
        <span className="cb-faint text-[12px]">{hint}</span>
      ) : null}
    </label>
  );
}

function SetCard({
  i,
  title,
  sub,
  children,
  action,
}: {
  i: number;
  title: string;
  sub: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <motion.section
      aria-label={title}
      className="cb-pane grid gap-[18px] p-4 sm:px-[22px] sm:py-5"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: CALM, delay: 0.05 + i * 0.07 }}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
          <p className="cb-faint mt-0.5 text-[13px]">{sub}</p>
        </div>
        {action}
      </header>
      {children}
    </motion.section>
  );
}

function Row({ title, desc, children, id }: { title: string; desc: string; children: ReactNode; id?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <span className="grid min-w-0 flex-1 basis-[220px] gap-px">
        <b id={id} className="font-semibold">
          {title}
        </b>
        <small className="cb-faint text-[12.5px]">{desc}</small>
      </span>
      {children}
    </div>
  );
}

function PalettePicker({ value, onChange }: { value: CorbelPalette; onChange: (p: CorbelPalette) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (i: number) => (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (i + d + PALETTE_OPTS.length) % PALETTE_OPTS.length;
    const opt = PALETTE_OPTS[n];
    if (!opt) return;
    onChange(opt.id);
    refs.current[n]?.focus();
  };
  return (
    <div role="radiogroup" aria-labelledby="cb-set-pal" className="grid w-full grid-cols-2 gap-2 sm:w-auto sm:grid-cols-4">
      {PALETTE_OPTS.map((p, i) => {
        const on = p.id === value;
        return (
          <button
            key={p.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(p.id)}
            onKeyDown={onKey(i)}
            className={`relative flex items-center gap-2.5 rounded-[14px] p-2 pr-3.5 text-[13px] font-semibold transition-[background-color,box-shadow] duration-300 ${on ? "bg-[var(--cb-glass-3)] shadow-[inset_0_0_0_1.5px_var(--cb-text)]" : "bg-[var(--cb-glass-2)] shadow-[inset_0_0_0_1px_var(--cb-line-2)] hover:bg-[var(--cb-glass-3)]"}`}
          >
            <span
              aria-hidden="true"
              className="grid h-8 w-8 flex-none grid-cols-2 overflow-hidden rounded-[10px] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]"
            >
              {p.sw.map((c) => (
                <i key={c} style={{ background: c }} />
              ))}
            </span>
            {p.label}
            <AnimatePresence initial={false}>
              {on && (
                <motion.span
                  aria-hidden="true"
                  className="ml-auto grid h-[18px] w-[18px] place-items-center rounded-full bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7 }}
                  transition={{ duration: 0.35, ease: CALM }}
                >
                  <Check size={11} strokeWidth={3} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        );
      })}
    </div>
  );
}

const INPUT = "cb-input";

function SettingsView({
  theme,
  palette,
  onTheme,
  onPalette,
  owner,
  store,
  onSave,
  toast,
  team,
  integrations,
}: {
  theme: CorbelTheme;
  palette: CorbelPalette;
  onTheme: (t: CorbelTheme, el?: HTMLElement | null) => void;
  onPalette: (p: CorbelPalette) => void;
  owner: string;
  store: string;
  onSave: (v: { name: string; store: string }) => void;
  toast: (t: string) => void;
  team: Member[];
  integrations: IntegrationStatus[];
}) {
  const [tab, setTab] = useState<SetTab>("store");
  const seed = useCallback(
    (): SetDraft => ({
      name: owner,
      email: "seller@corbelhub.in",
      store,
      notify: { orders: true, stock: true, messages: true, weekly: true, marketing: false },
    }),
    [owner, store],
  );
  const [saved, setSaved] = useState<SetDraft>(seed);
  const [draft, setDraft] = useState<SetDraft>(seed);
  const [errs, setErrs] = useState<{ email?: string; store?: string }>({});
  useEffect(() => {
    setSaved((s) => ({ ...s, name: owner, store }));
    setDraft((d) => ({ ...d, name: owner, store }));
  }, [owner, store]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <K extends keyof SetDraft>(k: K, v: SetDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  const save = () => {
    const e: { email?: string; store?: string } = {};
    if (!EMAIL_RE.test(draft.email.trim())) e.email = "Enter an email like name@shop.in";
    if (!draft.store.trim()) e.store = "Your store needs a name";
    setErrs(e);
    if (e.email || e.store) {
      const go = e.email ? "profile" : "store";
      setTab(go);
      toast("Check the highlighted field");
      return;
    }
    const next = { ...draft, name: draft.name.trim() || saved.name, email: draft.email.trim(), store: draft.store.trim() };
    setSaved(next);
    setDraft(next);
    onSave({ name: next.name, store: next.store });
    toast("Settings saved");
  };
  const discard = () => {
    setDraft(saved);
    setErrs({});
    toast("Changes discarded");
  };

  const [mates, setMates] = useState<Mate[]>(() => [
    { name: owner, email: "seller@corbelhub.in", role: "Owner", hue: 206 },
    ...team.slice(1).map((m, i) => ({
      name: m.name,
      email: `${m.name.split(" ")[0]?.toLowerCase() ?? "team"}@corbelhub.in`,
      role: ROLES[[1, 2, 3, 4][i] ?? 5] ?? "Viewer",
      hue: m.hue,
    })),
  ]);
  const [invite, setInvite] = useState({ email: "", role: "Fulfilment" });
  const [invErr, setInvErr] = useState<string | null>(null);
  const SEATS = 10;
  const sendInvite = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = invite.email.trim().toLowerCase();
    const msg = !EMAIL_RE.test(v)
      ? "Enter an email like name@shop.in"
      : mates.some((m) => m.email.toLowerCase() === v)
        ? "That person is already on the team"
        : mates.length >= SEATS
          ? `Your plan has ${SEATS} seats`
          : null;
    setInvErr(msg);
    if (msg) return;
    setMates((ms) => [...ms, { name: v, email: v, role: invite.role, hue: 40 + ms.length * 47, pending: true }]);
    setInvite({ email: "", role: "Fulfilment" });
    toast(`Invite sent to ${v}`);
  };

  const copyWebhook = (path: string) => {
    const full = typeof window !== "undefined" ? `${window.location.origin}${path}` : path;
    navigator.clipboard?.writeText(full).catch(() => {});
    toast(`Copied ${path}`);
  };

  return (
    <div className="grid gap-4 pb-2">
      <div className="cb-noscroll -mx-1 overflow-x-auto px-1 py-0.5">
        <Segmented<SetTab> items={SET_TABS} value={tab} onChange={setTab} label="Settings sections" tabs />
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={tab}
          role="tabpanel"
          aria-label={SET_TABS.find((t) => t.id === tab)?.label}
          className="grid gap-4"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.18 } }}
          transition={{ duration: 0.45, ease: CALM }}
        >
          {tab === "profile" && (
            <>
              <SetCard i={0} title="Your profile" sub="How you appear to your team and on dispatch notes.">
                <div className="flex items-center gap-3.5">
                  <Avatar m={{ initials: initialsOf(draft.name) || "AK", name: draft.name, hue: 206 }} size={56} />
                  <span className="grid min-w-0">
                    <b className="truncate text-[16px] font-semibold">{draft.name || " "}</b>
                    <small className="cb-faint text-[12.5px]">Owner · {saved.store}</small>
                  </span>
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Full name">
                    <input className={INPUT} value={draft.name} maxLength={60} onChange={(e) => set("name", e.target.value)} />
                  </Field>
                  <Field label="Email" err={errs.email}>
                    <input
                      id="cb-set-email"
                      className={INPUT}
                      type="email"
                      value={draft.email}
                      onChange={(e) => set("email", e.target.value)}
                    />
                  </Field>
                </div>
              </SetCard>
              <SetCard i={1} title="Appearance" sub="Applies straight away, on this device.">
                <Row title="Theme" desc="Dark is easier on the eyes in the evening.">
                  <Segmented<CorbelTheme>
                    items={[
                      { id: "light", label: "Light" },
                      { id: "dark", label: "Dark" },
                    ]}
                    value={theme}
                    label="Theme"
                    onChange={(t) => onTheme(t, document.activeElement instanceof HTMLElement ? document.activeElement : null)}
                  />
                </Row>
                <div className="border-t border-[var(--cb-line)] pt-4">
                  <Row id="cb-set-pal" title="Colour" desc="Four palettes built for long seller sessions.">
                    <PalettePicker value={palette} onChange={onPalette} />
                  </Row>
                </div>
              </SetCard>
            </>
          )}

          {tab === "store" && (
            <>
              <SetCard
                i={0}
                title="Connected marketplaces (.env.local)"
                sub="Add your friend's API keys in .env.local to switch any marketplace from Demo/Webhook mode to Live API sync."
              >
                <div className="grid gap-3 md:grid-cols-3">
                  {integrations.map((item) => (
                    <div
                      key={item.platform}
                      className="flex flex-col justify-between gap-3 rounded-[16px] bg-[var(--cb-glass-2)] p-4 shadow-[inset_0_0_0_1px_var(--cb-line)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <PlatformBadge platform={item.platform} />
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${item.configured ? "bg-[var(--cb-up-soft)] text-[var(--cb-up)]" : "bg-[var(--cb-warn-soft)] text-[var(--cb-warn)]"}`}
                        >
                          {item.configured ? "Live API" : "Webhook / Demo"}
                        </span>
                      </div>
                      <div>
                        <p className="text-[14px] font-semibold">{item.name}</p>
                        {item.configured ? (
                          <p className="cb-faint mt-1 text-xs">All required .env.local keys detected.</p>
                        ) : (
                          <p className="cb-faint mt-1 text-xs">
                            Needs: <code className="text-[11px]">{item.missingVars.join(", ")}</code>
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 border-t border-[var(--cb-line)] pt-2.5">
                        <button
                          type="button"
                          onClick={() => copyWebhook(item.webhookPath)}
                          className="cb-btn cb-btn-sm flex-1"
                        >
                          <Copy size={13} />
                          Copy webhook
                        </button>
                        {item.storeUrl && (
                          <a
                            href={item.storeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="cb-btn cb-btn-sm"
                            aria-label={`Open ${item.name}`}
                          >
                            <ExternalLink size={13} />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </SetCard>
              <SetCard i={1} title="Seller brand" sub="Shown on the top bar and CSV exports.">
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Field label="Store / Brand name" err={errs.store} wide>
                    <input
                      id="cb-set-store"
                      className={INPUT}
                      value={draft.store}
                      maxLength={40}
                      onChange={(e) => set("store", e.target.value)}
                    />
                  </Field>
                </div>
              </SetCard>
            </>
          )}

          {tab === "notifications" && (
            <SetCard i={0} title="Order & revenue alerts" sub="Stay updated without checking 3 seller apps.">
              <ul className="m-0 grid list-none p-0">
                {NOTIFY.map((n) => (
                  <li key={n.id} className="border-b border-[var(--cb-line)] py-3.5 first:pt-0 last:border-b-0 last:pb-0">
                    <Row title={n.label} desc={n.desc}>
                      <Switch
                        on={draft.notify[n.id]}
                        label={n.label}
                        onChange={(v) => set("notify", { ...draft.notify, [n.id]: v })}
                      />
                    </Row>
                  </li>
                ))}
              </ul>
            </SetCard>
          )}

          {tab === "team" && (
            <SetCard i={0} title="Team" sub={`${mates.length} of ${SEATS} seats used`}>
              <form onSubmit={sendInvite} noValidate className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,180px)_auto] sm:items-start">
                <Field label="Invite by email" err={invErr}>
                  <input
                    className={INPUT}
                    type="email"
                    placeholder="staff@corbelhub.in"
                    value={invite.email}
                    onChange={(e) => {
                      setInvite((x) => ({ ...x, email: e.target.value }));
                      if (invErr) setInvErr(null);
                    }}
                  />
                </Field>
                <Field label="Role">
                  <select className={INPUT} value={invite.role} onChange={(e) => setInvite((x) => ({ ...x, role: e.target.value }))}>
                    {ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </Field>
                <button type="submit" className="cb-btn cb-btn-ink sm:mt-[25px]">
                  <Plus size={16} aria-hidden="true" />
                  Invite
                </button>
              </form>
              <ul className="m-0 grid list-none gap-0 p-0">
                {mates.map((m, i) => (
                  <li key={m.email} className="flex flex-wrap items-center gap-3 border-b border-[var(--cb-line)] py-3 last:border-b-0">
                    {m.pending ? (
                      <span className="cb-well grid h-9 w-9 flex-none place-items-center rounded-full">
                        <Mail size={16} />
                      </span>
                    ) : (
                      <Avatar m={{ initials: initialsOf(m.name) || "AK", name: m.name, hue: m.hue }} size={36} />
                    )}
                    <span className="grid min-w-0 flex-1">
                      <b className="truncate font-semibold">{m.pending ? m.email : m.name}</b>
                      <small className="cb-faint truncate text-[12.5px]">{m.email}</small>
                    </span>
                    <span className="cb-muted text-[13px] font-semibold">{i === 0 ? "Owner" : m.role}</span>
                  </li>
                ))}
              </ul>
            </SetCard>
          )}
        </motion.div>
      </AnimatePresence>

      <AnimatePresence>
        {dirty && (
          <motion.div
            role="region"
            aria-label="Unsaved changes"
            className="cb-float sticky bottom-[96px] z-20 flex items-center gap-2 rounded-full p-1.5 pl-4 lg:bottom-3"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30, transition: { duration: 0.25 } }}
            transition={{ duration: 0.5, ease: CALM }}
          >
            <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">You have unsaved changes</span>
            <button type="button" className="cb-btn cb-btn-ghost cb-btn-sm" onClick={discard}>
              Discard
            </button>
            <button type="button" className="cb-btn cb-btn-ink cb-btn-sm" onClick={save}>
              Save
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* =========================================================================
   Nav & Full-Template Previews
   ========================================================================= */
type View =
  | "dashboard"
  | "orders"
  | "products"
  | "customers"
  | "feedback"
  | "messages"
  | "email"
  | "analytics"
  | "automations"
  | "integrations"
  | "workspace"
  | "settings"
  | "help";
type FullView = Exclude<View, "dashboard" | "orders" | "settings">;

interface NavItem {
  id: View;
  label: string;
  icon: LucideIcon;
  full?: boolean;
}
const PAGES: Record<View, NavItem> = {
  dashboard: { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
  orders: { id: "orders", label: "Orders", icon: ShoppingCart },
  products: { id: "products", label: "Products", icon: Package, full: true },
  customers: { id: "customers", label: "Customers", icon: Users, full: true },
  feedback: { id: "feedback", label: "Feedback", icon: MessageSquareHeart, full: true },
  messages: { id: "messages", label: "Messages", icon: MessageSquare, full: true },
  email: { id: "email", label: "Email", icon: Mail, full: true },
  analytics: { id: "analytics", label: "Analytics", icon: ChartColumn, full: true },
  automations: { id: "automations", label: "Automations", icon: Zap, full: true },
  integrations: { id: "integrations", label: "Integrations", icon: Plug, full: true },
  workspace: { id: "workspace", label: "Workspace", icon: Kanban, full: true },
  settings: { id: "settings", label: "Settings", icon: Settings },
  help: { id: "help", label: "Help center", icon: CircleHelp, full: true },
};
const isFull = (v: View): v is FullView => PAGES[v].full === true;
const TITLES: Record<View, string> = Object.fromEntries(
  Object.values(PAGES).map((p) => [p.id, p.label]),
) as Record<View, string>;

type TabId = "dashboard" | "orders" | "products" | "customers" | "messages" | "analytics" | "automations";
const TABS: TabId[] = ["dashboard", "orders", "products", "customers", "messages", "analytics", "automations"];
const SUBS: Partial<Record<TabId, { id: View; label: string }[]>> = {
  customers: [
    { id: "customers", label: "Customers" },
    { id: "feedback", label: "Feedback" },
  ],
  messages: [
    { id: "messages", label: "Inbox" },
    { id: "email", label: "Email" },
  ],
  automations: [
    { id: "automations", label: "Automations" },
    { id: "integrations", label: "Integrations" },
  ],
};
const GROUP_OF: Partial<Record<View, TabId>> = {
  feedback: "customers",
  email: "messages",
  integrations: "automations",
};
const tabOf = (v: View): TabId | null => GROUP_OF[v] ?? (TABS.includes(v as TabId) ? (v as TabId) : null);
const TABS_NARROW = 4;

const PHONE_MORE: { id: string; label: string; items: { id: View; sub?: boolean }[] }[] = [
  {
    id: "primary",
    label: "Pages",
    items: [
      { id: "products" },
      { id: "customers" },
      { id: "feedback", sub: true },
      { id: "messages" },
      { id: "email", sub: true },
      { id: "analytics" },
      { id: "automations" },
      { id: "integrations", sub: true },
    ],
  },
  { id: "tools", label: "Workspace and tools", items: [{ id: "workspace" }, { id: "settings" }, { id: "help" }] },
];

function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const sync = () => setOn(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [query]);
  return on;
}

const FULL_DESC: Record<FullView, string[]> = {
  products: [
    "Unified SKU inventory synced across Amazon, Flipkart & Myntra.",
    "Low-stock alerts before you run out on your top-selling platform.",
    "Margin & commission calculator per marketplace.",
  ],
  customers: [
    "Repeat buyer tracking across all three marketplaces.",
    "City-wise demand heatmap across India.",
    "Exportable buyer & GST invoice summaries.",
  ],
  feedback: [
    "Collect buyer ratings & return reasons in one view.",
    "Track product quality trends by marketplace.",
  ],
  messages: [
    "Reply to buyer inquiries without switching seller portals.",
    "Quick dispatch & tracking templates.",
  ],
  email: ["Automated dispatch & review-request emails.", "Campaign open & click metrics."],
  analytics: [
    "Deep-dive comparison: Amazon vs Flipkart vs Myntra.",
    "Return rate & net payout analytics after marketplace fees.",
  ],
  automations: [
    "Auto-notify Telegram/WhatsApp when any order lands.",
    "Auto-sync inventory counts when a unit sells on one site.",
  ],
  integrations: [
    "Amazon SP-API, Flipkart Seller Hub & Myntra PPMP connectors.",
    "Go to Settings -> Marketplaces & .env to check live status & webhooks.",
  ],
  workspace: [
    "Daily dispatch & packing Kanban board for your team.",
    "Track pending pickups by courier partner.",
  ],
  help: ["Step-by-step guide to generating Amazon, Flipkart & Myntra API keys."],
};

function LockedView({ id, onGo }: { id: FullView; onGo: (v: View) => void }) {
  const page = PAGES[id];
  const Icon = page.icon;
  return (
    <Land i={0} className="cb-pane grid gap-5 p-6" label={page.label}>
      <div className="cb-callout rounded-[18px] p-6">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-[12px] bg-white/15">
            <Icon size={22} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-[24px] font-semibold tracking-[-0.02em]">{page.label}</h2>
            <p className="text-sm text-white/80">Ready to extend with your marketplace data</p>
          </div>
        </div>
      </div>
      <ul className="m-0 grid list-none gap-3 p-0">
        {FULL_DESC[id].map((pt) => (
          <li key={pt} className="flex items-center gap-3 text-[15px] font-medium">
            <span className="h-2.5 w-2.5 flex-none rounded-full bg-[var(--cb-primary)]" aria-hidden="true" />
            {pt}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5 pt-2">
        <button type="button" className="cb-btn cb-btn-ink" onClick={() => onGo("dashboard")}>
          Back to Dashboard
        </button>
        <button type="button" className="cb-btn" onClick={() => onGo("settings")}>
          Configure .env & Webhooks
        </button>
      </div>
    </Land>
  );
}

function MoreMenu({
  items,
  view,
  onGo,
  onClose,
  triggerRef,
}: {
  items: TabId[];
  view: View;
  onGo: (v: View) => void;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const current = tabOf(view);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        triggerRef.current?.focus();
      }
    };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !triggerRef.current?.contains(t)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [onClose, triggerRef]);
  return (
    <motion.div
      ref={ref}
      id="cb-more-menu"
      className="cb-float absolute right-0 top-[calc(100%+10px)] z-50 w-[248px] rounded-[20px] p-1.5"
      initial={{ opacity: 0, y: -6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.14 } }}
      transition={{ duration: 0.3, ease: BACK }}
      style={{ transformOrigin: "top right" }}
    >
      <ul className="m-0 grid list-none gap-0.5 p-0">
        {items.map((id) => {
          const p = PAGES[id];
          const on = current === id;
          return (
            <li key={id}>
              <button
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => {
                  onGo(id);
                  onClose();
                }}
                className={`flex h-11 w-full items-center gap-3 rounded-[14px] px-3 text-left text-[14px] font-semibold transition-colors ${on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "hover:bg-[var(--cb-well)]"}`}
              >
                <p.icon size={18} aria-hidden="true" className={on ? "" : "cb-muted"} />
                {p.label}
              </button>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}

function MoreSheet({
  view,
  onGo,
  onClose,
  triggerRef,
}: {
  view: View;
  onGo: (v: View) => void;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    onClose();
    triggerRef.current?.focus();
  }, [onClose, triggerRef]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  return (
    <>
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Close more pages"
        onClick={close}
        className="fixed inset-0 z-[44] cursor-default bg-[rgba(10,16,20,.32)] backdrop-blur-[2px] lg:hidden"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />
      <motion.div
        ref={ref}
        id="cb-more-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="More pages"
        className="cb-float cb-scroll fixed inset-x-3 bottom-[calc(max(12px,env(safe-area-inset-bottom))+68px)] z-[45] mx-auto max-h-[calc(100dvh-110px)] max-w-[380px] overflow-y-auto rounded-[24px] p-2 text-[var(--cb-text)] lg:hidden"
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.98, transition: { duration: 0.16 } }}
        transition={{ duration: 0.35, ease: BACK }}
      >
        <div className="flex items-center justify-between px-2.5 pb-0.5 pt-1">
          <p className="text-[15px] font-bold">More</p>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="cb-muted grid h-9 w-9 place-items-center rounded-full hover:bg-[var(--cb-well)]"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {PHONE_MORE.map((g) => (
          <nav key={g.id} aria-labelledby={`cb-more-${g.id}`} className="mt-0.5">
            <p id={`cb-more-${g.id}`} className="cb-faint px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em]">
              {g.label}
            </p>
            <ul className="m-0 grid list-none gap-0.5 p-0">
              {g.items.map(({ id, sub }) => {
                const p = PAGES[id];
                const on = id === view;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      aria-current={on ? "page" : undefined}
                      onClick={() => {
                        onGo(id);
                        close();
                      }}
                      className={`flex h-11 w-full items-center gap-3 rounded-[14px] pr-3 text-left text-[14.5px] font-semibold transition-colors ${sub ? "pl-9" : "pl-3"} ${on ? "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]" : "hover:bg-[var(--cb-well)]"}`}
                    >
                      <p.icon size={sub ? 16 : 18} aria-hidden="true" className={on ? "" : "cb-muted"} />
                      {p.label}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        ))}
      </motion.div>
    </>
  );
}

/* =========================================================================
   Main Shell
   ========================================================================= */
export default function CorbelDashboard({
  storeName: storeProp = "Corbel Seller Hub",
  ownerName: ownerProp = "Aarav Mehta",
  palette: paletteProp = "pastel",
  theme: themeProp = "light",
  className = "",
}: CorbelDashboardProps) {
  const reduce = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState<CorbelTheme>(themeProp);
  useEffect(() => {
    setTheme(themeProp);
  }, [themeProp]);
  const [palette, setPalette] = useState<CorbelPalette>(paletteProp);
  useEffect(() => {
    setPalette(paletteProp);
  }, [paletteProp]);
  const [ownerName, setOwnerName] = useState(ownerProp);
  useEffect(() => {
    setOwnerName(ownerProp);
  }, [ownerProp]);
  const [storeName, setStoreName] = useState(storeProp);
  useEffect(() => {
    setStoreName(storeProp);
  }, [storeProp]);

  const [view, setView] = useState<View>("dashboard");
  const [orders, setOrders] = useState<MarketplaceOrder[]>([]);
  const [platforms, setPlatforms] = useState<PlatformMetrics[]>([
    { platform: "myntra", label: "Myntra", revenue: 11200, orders: 5, openOrders: 2, units: 8, share: 0.46, growth: 0.214 },
    { platform: "amazon", label: "Amazon", revenue: 8400, orders: 4, openOrders: 2, units: 5, share: 0.34, growth: 0.148 },
    { platform: "flipkart", label: "Flipkart", revenue: 4900, orders: 3, openOrders: 1, units: 4, share: 0.2, growth: 0.082 },
  ]);
  const [topPlatform, setTopPlatform] = useState<PlatformMetrics>(platforms[0]!);
  const [totalRevenue, setTotalRevenue] = useState(24500);
  const [integrations, setIntegrations] = useState<IntegrationStatus[]>([]);
  const [syncing, setSyncing] = useState(false);

  const [openOrder, setOpenOrder] = useState<string | null>(null);
  const [bell, setBell] = useState(false);
  const [notices, setNotices] = useState<Notice[]>(INITIAL_NOTICES);
  const [unread, setUnread] = useState<Set<string>>(() => new Set(["n1", "n2", "n3"]));
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);
  const [live, setLive] = useState(1284);
  const [moreMenu, setMoreMenu] = useState(false);
  const [moreSheet, setMoreSheet] = useState(false);
  const tabsWrap = useRef<HTMLDivElement>(null);
  const moreTabRef = useRef<HTMLElement | null>(null);
  const sheetBtnRef = useRef<HTMLButtonElement | null>(null);
  const wideTabs = useMedia("(min-width: 1440px)");
  const knownIds = useRef<Set<string>>(new Set());

  const closeMenu = useCallback(() => setMoreMenu(false), []);
  const closeSheet = useCallback(() => setMoreSheet(false), []);
  useEffect(() => {
    if (wideTabs) setMoreMenu(false);
  }, [wideTabs]);

  const toast = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);

  const fetchOrders = useCallback(
    async (withSync = false) => {
      if (withSync) setSyncing(true);
      try {
        const res = await fetch(`/api/orders${withSync ? "?sync=1" : ""}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          orders: MarketplaceOrder[];
          platforms: PlatformMetrics[];
          topPlatform: PlatformMetrics;
          totalRevenue: number;
          integrations: IntegrationStatus[];
        };
        if (knownIds.current.size > 0) {
          const fresh = data.orders.filter((o) => !knownIds.current.has(o.id));
          if (fresh.length > 0) {
            const first = fresh[0]!;
            const nid = `live-${first.id}-${Date.now()}`;
            setNotices((prev) => [
              {
                id: nid,
                icon: ShoppingCart,
                text: `New ${PLATFORM_META[first.platform].label} order ${first.id} from ${first.customer}`,
                ago: 0,
              },
              ...prev.slice(0, 6),
            ]);
            setUnread((u) => new Set([...u, nid]));
            toast(`New ${PLATFORM_META[first.platform].label} order ${first.id} (${money(orderTotal(first))})`);
          }
        }
        knownIds.current = new Set(data.orders.map((o) => o.id));
        setOrders(data.orders);
        setPlatforms(data.platforms);
        setTopPlatform(data.topPlatform);
        setTotalRevenue(data.totalRevenue);
        setIntegrations(data.integrations);
        if (withSync) toast("Synced Amazon, Flipkart & Myntra");
      } catch {
        // Ignore transient poll errors
      } finally {
        if (withSync) setSyncing(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    fetchOrders(false);
    const id = window.setInterval(() => fetchOrders(false), 8000);
    return () => window.clearInterval(id);
  }, [fetchOrders]);

  const simulateOrder = useCallback(
    async (platform: PlatformId) => {
      const buyers = [
        ["Diya Deshmukh", "Pune, MH"],
        ["Karan Malhotra", "New Delhi, DL"],
        ["Ishita Sen", "Kolkata, WB"],
        ["Aditya Verma", "Bengaluru, KA"],
        ["Neha Nair", "Kochi, KL"],
      ];
      const pick = buyers[Math.floor(Math.random() * buyers.length)] ?? ["Diya Deshmukh", "Pune, MH"];
      try {
        const res = await fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ platform, customer: pick[0], city: pick[1] }),
        });
        if (res.ok) {
          await fetchOrders(false);
        }
      } catch {
        toast("Could not create simulated order");
      }
    },
    [fetchOrders, toast],
  );

  const advance = async (id: string) => {
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ by: ownerName }),
      });
      if (res.ok) {
        const { order } = (await res.json()) as { order: MarketplaceOrder };
        toast(`Order ${id} marked as ${STATUS_LABEL[order.status].toLowerCase()}`);
        await fetchOrders(false);
      }
    } catch {
      toast("Failed to update order status");
    }
  };

  const team: Member[] = useMemo(
    () => [
      { initials: initialsOf(ownerName) || "AM", name: ownerName, hue: 206 },
      { initials: "RK", name: "Riya Kapoor", hue: 162 },
      { initials: "AP", name: "Ankit Patel", hue: 12 },
      { initials: "LT", name: "Leo Tanaka", hue: 181 },
    ],
    [ownerName],
  );

  useEffect(() => {
    let seed = 172;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const t = window.setInterval(
      () => setLive((n) => Math.max(1110, Math.min(1490, n + Math.round((rand() - 0.46) * 42)))),
      2600,
    );
    return () => window.clearInterval(t);
  }, []);

  const go = useCallback(
    (v: View) => {
      setView(v);
      setBell(false);
      setMoreMenu(false);
      mainRef.current?.scrollTo({ top: 0 });
    },
    [],
  );

  const toggleTheme = (btn: HTMLElement | null) => setThemeTo(theme === "dark" ? "light" : "dark", btn);
  const setThemeTo = (next: CorbelTheme, btn?: HTMLElement | null) => {
    if (next === theme) return;
    const flip = () => {
      if (rootRef.current) rootRef.current.dataset.theme = next;
      setTheme(next);
    };
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reduce || !btn) {
      flip();
      return;
    }
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    doc
      .startViewTransition(flip)
      .ready.then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
          { duration: 620, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!bell) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBell(false);
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("[data-cb-bell]")) setBell(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [bell]);

  const openOrders = orders.filter(isOpen).length;
  const me = team[0];
  const unreadN = unread.size;

  const curTab = tabOf(view);
  const shownTabs = wideTabs ? TABS : TABS.slice(0, TABS_NARROW);
  const overTabs = wideTabs ? [] : TABS.slice(TABS_NARROW);
  const curInMore = curTab !== null && overTabs.includes(curTab);
  const tabValue: TabId | "more" | null = curInMore ? "more" : curTab;
  const tabItems: PillItem<TabId | "more">[] = [
    ...shownTabs.map((id) => ({
      id,
      label: PAGES[id].label,
      count: id === "orders" ? openOrders : undefined,
    })),
    ...(overTabs.length
      ? [
          {
            id: "more" as const,
            label: "More",
            current: false,
            trail: (
              <ChevronDown
                size={14}
                strokeWidth={2.4}
                aria-hidden="true"
                className={`-ml-0.5 transition-transform ${moreMenu ? "rotate-180" : ""}`}
              />
            ),
            attrs: { "aria-expanded": moreMenu, "aria-controls": moreMenu ? "cb-more-menu" : undefined },
          },
        ]
      : []),
  ];
  const subs = curTab ? SUBS[curTab] : undefined;
  const inSheet = isFull(view) || view === "settings";
  const dockBtns: {
    id: string;
    label: string;
    icon: LucideIcon;
    onClick: (el: HTMLButtonElement) => void;
    current?: boolean;
    expanded?: boolean;
    bell?: boolean;
    className?: string;
  }[] = [
    { id: "workspace", label: "Workspace", icon: Kanban, onClick: () => go("workspace"), current: view === "workspace", className: "max-lg:hidden" },
    { id: "settings", label: "Settings & .env", icon: Settings, onClick: () => go("settings"), current: view === "settings", className: "max-lg:hidden" },
    { id: "help", label: "Help center", icon: CircleHelp, onClick: () => go("help"), current: view === "help", className: "max-lg:hidden" },
    {
      id: "more",
      label: "More pages",
      icon: MoreHorizontal,
      onClick: () => {
        setBell(false);
        setMoreSheet((o) => !o);
      },
      expanded: moreSheet,
      className: "lg:hidden",
    },
    { id: "bell", label: "Notifications", icon: Bell, onClick: () => setBell((b) => !b), expanded: bell, bell: true },
    {
      id: "theme",
      label: theme === "dark" ? "Switch to light theme" : "Switch to dark theme",
      icon: theme === "dark" ? Sun : Moon,
      onClick: (el) => toggleTheme(el),
    },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={rootRef}
        data-theme={theme}
        data-palette={palette}
        className={`cb relative isolate w-full min-w-0 overflow-x-clip lg:h-[100dvh] lg:overflow-hidden ${className}`}
      >
        <style>{STYLE}</style>
        <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden lg:absolute" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>

        <div className="relative mx-auto flex w-full max-w-[100rem] flex-col lg:h-full">
          <div className="fixed inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 flex justify-center lg:absolute lg:inset-x-auto lg:bottom-0 lg:left-5 lg:top-0 lg:items-center">
            <motion.nav
              aria-label="Workspace and tools"
              data-cb-bell=""
              className="relative flex gap-1 rounded-full bg-[var(--cb-dock)] p-1.5 text-[var(--cb-on-dock)] shadow-[0_20px_40px_-18px_rgba(10,20,30,.5)] lg:flex-col lg:p-2 [.cb[data-theme=dark]_&]:shadow-[inset_0_0_0_1px_var(--cb-line),0_20px_40px_-18px_rgba(0,0,0,.6)] [.cb[data-theme=dark]_&]:backdrop-blur-[18px]"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, ease: EXPO, delay: 0.1 }}
            >
              <button
                type="button"
                onClick={() => go("dashboard")}
                aria-current={view === "dashboard" ? "page" : undefined}
                aria-label="Dashboard"
                className="cb-dock-btn lg:hidden"
              >
                <Logo className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => go("orders")}
                aria-current={view === "orders" ? "page" : undefined}
                aria-label={`Orders, ${openOrders} open`}
                className="cb-dock-btn lg:hidden"
              >
                <ShoppingCart size={18} aria-hidden="true" />
                <span className="absolute right-px top-0.5 h-[18px] min-w-[18px] rounded-full bg-[var(--cb-coral)] px-[5px] text-center text-[11px] font-bold leading-[18px] text-[#14202a]">
                  {openOrders}
                </span>
              </button>
              <span className="mx-1 my-2.5 w-px bg-white/15 lg:hidden" aria-hidden="true" />
              {dockBtns.map((b) => (
                <div key={b.id} className="contents">
                  {b.id === "bell" && (
                    <span className="mx-1 my-2.5 w-px bg-white/15 lg:mx-2.5 lg:my-1 lg:h-px lg:w-auto" aria-hidden="true" />
                  )}
                  <button
                    type="button"
                    ref={b.id === "more" ? sheetBtnRef : undefined}
                    onClick={(e) => b.onClick(e.currentTarget)}
                    aria-label={b.label}
                    aria-current={b.current ? "page" : undefined}
                    aria-expanded={b.bell || b.id === "more" ? b.expanded : undefined}
                    data-on={b.id === "more" && inSheet ? "true" : undefined}
                    className={`cb-dock-btn ${b.className ?? ""}`}
                  >
                    <motion.span
                      key={b.id === "theme" ? theme : b.id}
                      className="inline-flex"
                      initial={b.id === "theme" ? { opacity: 0, scale: 0.8 } : false}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.45, ease: BACK }}
                    >
                      <b.icon size={18} aria-hidden="true" />
                    </motion.span>
                    {b.bell && unreadN > 0 && (
                      <span
                        className="absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-[var(--cb-down)] shadow-[0_0_0_2px_var(--cb-dock)]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="cb-tipr">{b.id === "theme" ? "Theme" : b.label}</span>
                  </button>
                </div>
              ))}

              <AnimatePresence>
                {bell && (
                  <div className="absolute bottom-[calc(100%+10px)] left-1/2 w-[min(360px,calc(100vw-24px))] -translate-x-1/2 lg:bottom-auto lg:left-[calc(100%+14px)] lg:top-1/2 lg:translate-x-0 lg:-translate-y-1/2">
                    <motion.div
                      role="dialog"
                      aria-label="Notifications"
                      className="cb-float overflow-hidden rounded-[22px] text-[var(--cb-text)]"
                      initial={{ opacity: 0, scale: 0.95, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, y: 4, transition: { duration: 0.15 } }}
                      transition={{ duration: 0.35, ease: BACK }}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--cb-line)] px-4 py-3.5">
                        <b className="text-sm font-bold">Notifications</b>
                        <button
                          type="button"
                          className="text-[12.5px] font-semibold text-[var(--cb-primary-ink)] hover:underline"
                          onClick={() => setUnread(new Set())}
                        >
                          Mark all read
                        </button>
                      </div>
                      <ul className="m-0 list-none p-0">
                        {notices.map((n, i) => {
                          const on = unread.has(n.id);
                          return (
                            <motion.li
                              key={n.id}
                              className={`flex gap-[11px] border-b border-[var(--cb-line)] px-4 py-3 transition-colors last:border-b-0 ${on ? "bg-[color-mix(in_srgb,var(--cb-primary-soft)_55%,transparent)]" : ""}`}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.05 + i * 0.04, duration: 0.4 }}
                            >
                              <span className="cb-well grid h-8 w-8 flex-none place-items-center rounded-full text-[var(--cb-primary)]">
                                <n.icon size={16} aria-hidden="true" />
                              </span>
                              <span className="min-w-0">
                                <p className="text-[13.5px]">{n.text}</p>
                                <small className="cb-faint text-xs">
                                  {relTimeMin(n.ago)}
                                  {on ? " · new" : ""}
                                </small>
                              </span>
                            </motion.li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.nav>
          </div>

          <motion.header
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 px-4 pb-3 pt-4 sm:px-6 lg:grid-cols-[auto_1fr_auto] lg:gap-5 lg:pb-5 lg:pl-[104px] lg:pr-7 lg:pt-[22px]"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EXPO }}
          >
            <button
              type="button"
              onClick={() => go("dashboard")}
              className="inline-flex min-w-0 items-center gap-2.5 rounded-[14px] text-left"
              aria-label={`${storeName}: dashboard`}
            >
              <span className="grid h-10 w-10 flex-none place-items-center rounded-[13px] bg-[var(--cb-pill)] text-[var(--cb-on-pill)]">
                <Logo className="h-5 w-5" />
              </span>
              <span className="grid min-w-0 leading-[1.2]">
                <b className="truncate text-[17px] font-bold tracking-[-0.02em] max-md:text-[15px]">{storeName}</b>
                <small className="cb-muted whitespace-nowrap text-xs max-xl:hidden">Amazon · Flipkart · Myntra</small>
              </span>
            </button>
            <div ref={tabsWrap} className="relative hidden min-w-0 justify-self-center lg:block">
              <PillTabs<TabId | "more">
                variant="ink"
                label="Primary"
                value={tabValue}
                onSelect={(v) => {
                  if (v !== "more") {
                    go(v);
                    return;
                  }
                  moreTabRef.current = tabsWrap.current?.querySelector<HTMLElement>('[data-tab="more"]') ?? null;
                  setMoreMenu((o) => !o);
                }}
                items={tabItems}
              />
              <AnimatePresence>
                {moreMenu && overTabs.length > 0 && (
                  <MoreMenu items={overTabs} view={view} onGo={go} onClose={closeMenu} triggerRef={moreTabRef} />
                )}
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-2.5 justify-self-end">
              <div className="flex px-1 max-xl:hidden" aria-label="Team online" role="img">
                {team.slice(0, 3).map((m, i) => (
                  <span key={m.initials} className="relative -ml-1.5 first:ml-0" style={{ zIndex: 4 - i }}>
                    <Avatar m={m} size={28} ring />
                  </span>
                ))}
              </div>
              {me && (
                <span
                  className="grid h-11 w-11 place-items-center rounded-full bg-[var(--cb-glass-2)] p-0.5 shadow-[inset_0_0_0_1px_var(--cb-rim)]"
                  title={me.name}
                >
                  <Avatar m={me} size={38} />
                  <span className="sr-only">Signed in as {me.name}</span>
                </span>
              )}
            </div>
          </motion.header>

          <main ref={mainRef} className="cb-scroll min-w-0 flex-1 px-4 pb-[120px] sm:px-6 lg:overflow-y-auto lg:pb-10 lg:pl-[104px] lg:pr-7">
            <div className="mb-5 flex min-h-12 flex-wrap items-center gap-x-[clamp(20px,2.4vw,36px)] gap-y-3 max-md:mb-4">
              <RiseTitle key={view} text={TITLES[view]} />
              {subs && (
                <motion.div
                  key={`sub-${curTab}`}
                  className="min-w-0 max-w-full max-md:order-3"
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.5, ease: EXPO }}
                >
                  <PillTabs<View>
                    variant="glass"
                    label="In this section"
                    value={view}
                    onSelect={go}
                    items={subs.map((x) => ({ id: x.id, label: x.label }))}
                  />
                </motion.div>
              )}
              <div
                className="ml-auto inline-flex h-[34px] items-center gap-[7px] rounded-full bg-[var(--cb-mint)] pl-3 pr-[13px] text-[13.5px] font-semibold text-[#14202a] [.cb[data-palette=mono][data-theme=dark]_&]:bg-[var(--cb-glass-2)] [.cb[data-palette=mono][data-theme=dark]_&]:text-[var(--cb-text)]"
                title="Live shoppers browsing your listings across Amazon, Flipkart & Myntra"
              >
                <span className="cb-ping relative h-[7px] w-[7px] rounded-full bg-current" aria-hidden="true" />
                <Odometer value={live} />
                <span className="font-medium max-md:hidden">live shoppers</span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} exit={{ opacity: 0, y: -8, transition: { duration: 0.2 } }}>
                {view === "dashboard" && (
                  <DashboardView
                    storeName={storeName}
                    orders={orders}
                    platforms={platforms}
                    topPlatform={topPlatform}
                    totalRevenue={totalRevenue}
                    onGo={go}
                    onOpenOrder={setOpenOrder}
                    onSimulateOrder={simulateOrder}
                    onSyncNow={() => fetchOrders(true)}
                    syncing={syncing}
                    toast={toast}
                  />
                )}
                {view === "orders" && (
                  <OrdersView orders={orders} onOpen={setOpenOrder} onSimulateOrder={simulateOrder} />
                )}
                {view === "settings" && (
                  <SettingsView
                    theme={theme}
                    palette={palette}
                    onTheme={setThemeTo}
                    onPalette={setPalette}
                    owner={ownerName}
                    store={storeName}
                    onSave={({ name, store }) => {
                      setOwnerName(name);
                      setStoreName(store);
                    }}
                    toast={toast}
                    team={team}
                    integrations={integrations}
                  />
                )}
                {isFull(view) && <LockedView id={view} onGo={go} />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <AnimatePresence>
          {moreSheet && <MoreSheet view={view} onGo={go} onClose={closeSheet} triggerRef={sheetBtnRef} />}
        </AnimatePresence>

        <OrderSheet order={orders.find((o) => o.id === openOrder) ?? null} onClose={() => setOpenOrder(null)} onAdvance={advance} />

        <div
          className="pointer-events-none fixed inset-x-3 bottom-[92px] z-[90] grid justify-items-center gap-2 lg:bottom-[18px]"
          role="status"
          aria-live="polite"
        >
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                className="pointer-events-auto flex max-w-[min(420px,calc(100vw-36px))] items-center gap-2.5 rounded-full bg-[var(--cb-pill)] py-2.5 pl-2.5 pr-4 text-[13.5px] font-semibold text-[var(--cb-on-pill)] shadow-[var(--cb-shadow-pop)]"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.2 } }}
                transition={{ duration: 0.45, ease: BACK }}
              >
                <span className="grid h-[26px] w-[26px] flex-none place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a] shadow-[inset_0_0_0_1px_rgba(0,0,0,.08)]">
                  <Check size={14} strokeWidth={2.4} aria-hidden="true" />
                </span>
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </MotionConfig>
  );
}
