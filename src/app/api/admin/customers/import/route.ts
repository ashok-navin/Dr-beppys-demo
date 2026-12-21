import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { hasPermission } from "@/lib/permissions";
import {
  addCustomerToDb,
  getCustomerByIdentifierFromDb,
  updateCustomerInDb,
} from "@/lib/customers-store";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";

function pick(row: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null && String(row[k]).trim() !== "") {
      return String(row[k]).trim();
    }
  }
  const lower = Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v])
  );
  for (const k of keys) {
    const val = lower[k.toLowerCase()];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const admin = getAdminSession(req);
  if (!admin || !hasPermission(admin.adminRole, "customers.manage")) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rows = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: "No rows found in the uploaded sheet." }, { status: 400 });
    }
    if (rows.length > 500) {
      return NextResponse.json({ success: false, error: "Maximum 500 rows can be imported at once." }, { status: 400 });
    }

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const row = (rows[idx] || {}) as Record<string, unknown>;
      const rowNum = idx + 2;
      const name = pick(row, ["name", "Name", "Customer Name"]);
      const email = pick(row, ["email", "Email"]).toLowerCase();
      const rawPhone = pick(row, ["phone", "Phone", "Mobile"]);
      const address = pick(row, ["address", "Address"]);
      const rawStatus = pick(row, ["status", "Status"]);
      const status =
        rawStatus === "Active" || rawStatus === "VIP" || rawStatus === "Inactive" || rawStatus === "New"
          ? rawStatus
          : "New";

      if (!name) {
        skipped++;
        errors.push(`Row ${rowNum}: Customer Name is required.`);
        continue;
      }
      if (!email || !EMAIL_RE.test(email)) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): Valid email address is required.`);
        continue;
      }

      let cleanPhone: string | undefined;
      if (rawPhone) {
        const digits = rawPhone.replace(/\D/g, "");
        if (/[a-zA-Z]/.test(rawPhone) || digits.length < 10 || digits.length > 15) {
          skipped++;
          errors.push(`Row ${rowNum} (${name}): Phone number must be 10–15 digits.`);
          continue;
        }
        cleanPhone = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
      }

      try {
        const existing = await getCustomerByIdentifierFromDb(email);
        if (existing) {
          await updateCustomerInDb(existing.id, {
            name,
            phone: cleanPhone || existing.phone,
            address: address || existing.address,
            status,
          });
          updated++;
        } else {
          const tempPw = crypto.randomBytes(12).toString("base64url");
          const created = await addCustomerToDb({
            name,
            email,
            phone: cleanPhone,
            password: tempPw,
            address: address || undefined,
          });
          if (!created.success) {
            skipped++;
            errors.push(`Row ${rowNum} (${name}): ${created.error || "Could not create customer."}`);
            continue;
          }
          if (created.customer && status !== "New") {
            await updateCustomerInDb(created.customer.id, { status });
          }
          imported++;
        }
      } catch (err: any) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): ${err?.message || "Import failed"}`);
      }
    }

    return NextResponse.json({ success: true, imported, updated, skipped, errors });
  } catch (err: any) {
    log.error("api.admin.customers.import", err, { message: "POST /api/admin/customers/import error" });
    return NextResponse.json({ success: false, error: "Failed to import customers." }, { status: 500 });
  }
}
