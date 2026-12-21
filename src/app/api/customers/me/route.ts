import { NextRequest, NextResponse } from "next/server";
import { getCustomerSession } from "@/lib/session";
import { getCustomerByIdFromDb, stripPassword } from "@/lib/customers-store";

export const dynamic = "force-dynamic";

// GET /api/customers/me -> the signed-in customer's own profile (401 when not signed in, unless ?optional=1)
export async function GET(req: NextRequest) {
  const session = getCustomerSession(req);
  if (!session) {
    if (new URL(req.url).searchParams.get("optional") === "1") {
      return NextResponse.json({ success: false, customer: null });
    }
    return NextResponse.json({ success: false, error: "Not signed in." }, { status: 401 });
  }
  const customer = await getCustomerByIdFromDb(session.sub);
  if (!customer) {
    return NextResponse.json({ success: false, error: "Account not found." }, { status: 404 });
  }
  return NextResponse.json({ success: true, customer: stripPassword(customer) });
}
