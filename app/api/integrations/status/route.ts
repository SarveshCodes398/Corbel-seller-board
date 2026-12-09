import { NextResponse } from "next/server";
import { getIntegrationStatuses } from "@/lib/marketplaces/connectors";

export async function GET() {
  return NextResponse.json({
    integrations: getIntegrationStatuses(),
  });
}
