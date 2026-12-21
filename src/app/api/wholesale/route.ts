import { NextRequest, NextResponse } from "next/server";
import {
  getWholesaleEnquiriesFromDb,
  addWholesaleEnquiryToDb,
  updateWholesaleEnquiryStatusInDb,
} from "@/lib/wholesale-store";
import { getAdminSession } from "@/lib/session";
import { rateLimitAsync } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!getAdminSession(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const enquiries = await getWholesaleEnquiriesFromDb();
  return NextResponse.json({ success: true, enquiries });
}

export async function POST(req: NextRequest) {
  const limited = await rateLimitAsync(req, "wholesale-enquiry", 10, 15 * 60_000);
  if (limited) return limited;

  const body = await req.json();
  if (!body.name?.trim() || !body.email?.trim()) {
    return NextResponse.json(
      { success: false, error: "Name and email are required." },
      { status: 400 }
    );
  }
  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  if (rawPhone) {
    const hasLetters = /[a-zA-Z]/.test(rawPhone);
    const digits = rawPhone.replace(/\D/g, "");
    const isIndia = !body.country || String(body.country).trim().toLowerCase() === "india";
    const normalized = isIndia && digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
    if (hasLetters || (isIndia ? !/^\d{10}$/.test(normalized) : !/^\d{7,15}$/.test(digits))) {
      return NextResponse.json(
        { success: false, error: isIndia ? "Please enter a valid 10-digit mobile number." : "Please enter a valid phone number (7–15 digits)." },
        { status: 400 }
      );
    }
  }

  const enquiry = await addWholesaleEnquiryToDb({
    name: body.name,
    email: body.email,
    phone: body.phone,
    company: body.company,
    country: body.country,
    productsInterested: body.productsInterested,
    quantityRange: body.quantityRange,
    message: body.message,
  });

  return NextResponse.json({ success: true, enquiry }, { status: 201 });
}

export async function PUT(req: NextRequest) {
  if (!getAdminSession(req)) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.id || !body.status) {
    return NextResponse.json({ success: false, error: "ID and status required" }, { status: 400 });
  }
  const ok = await updateWholesaleEnquiryStatusInDb(body.id, body.status);
  return NextResponse.json({ success: ok });
}

