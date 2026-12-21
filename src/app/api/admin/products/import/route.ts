import ExcelJS from "exceljs";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { hasPermission } from "@/lib/permissions";
import { invalidateCatalog } from "@/lib/catalog-cache";
import {
  addProductToDb,
  getProductByIdFromDb,
  getProductsFromDb,
  updateProductInDb,
} from "@/lib/products-store";
import { recordInitialStock } from "@/lib/inventory-store";
import { saveUpload, StorageNotConfiguredError } from "@/lib/file-storage";
import { randomUploadName } from "@/lib/image-upload";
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

function cellText(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if ("text" in val && typeof (val as any).text === "string") return (val as any).text;
    if ("result" in val && (val as any).result !== undefined) return String((val as any).result);
    if ("richText" in val && Array.isArray((val as any).richText)) {
      return (val as any).richText.map((r: any) => r.text || "").join("");
    }
  }
  return String(val);
}

async function parseXlsxWithEmbeddedImages(buffer: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws) return { rows: [] as Record<string, unknown>[], rowImages: new Map<number, Buffer>() };

  // Map 0-based nativeRow -> first embedded image buffer in that row
  const rowImages = new Map<number, Buffer>();
  for (const img of ws.getImages()) {
    const nativeRow = Math.floor(img.range.tl.nativeRow);
    if (rowImages.has(nativeRow)) continue;
    const media = wb.getImage(Number(img.imageId));
    if (media?.buffer) {
      rowImages.set(nativeRow, Buffer.from(media.buffer));
    }
  }

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = cellText(cell.value).trim();
  });

  const rows: Record<string, unknown>[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj: Record<string, unknown> = { __excelRowZeroBased: rowNumber - 1 };
    let hasData = false;
    for (let col = 1; col < headers.length; col++) {
      const h = headers[col];
      if (!h) continue;
      const text = cellText(row.getCell(col).value).trim();
      obj[h] = text;
      if (text !== "") hasData = true;
    }
    if (hasData || rowImages.has(rowNumber - 1)) {
      rows.push(obj);
    }
  });

  return { rows, rowImages };
}

export async function POST(req: NextRequest) {
  const admin = getAdminSession(req);
  if (!admin || !hasPermission(admin.adminRole, "catalog.manage")) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    let rows: Record<string, unknown>[] = [];
    let rowImages = new Map<number, Buffer>();

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const entry = form.get("file");
      if (!(entry instanceof File)) {
        return NextResponse.json({ success: false, error: "Excel file is required." }, { status: 400 });
      }
      const parsed = await parseXlsxWithEmbeddedImages(await entry.arrayBuffer());
      rows = parsed.rows;
      rowImages = parsed.rowImages;
    } else {
      const body = await req.json();
      rows = Array.isArray(body?.rows) ? body.rows : [];
    }

    if (rows.length === 0) {
      return NextResponse.json({ success: false, error: "No rows found in the uploaded sheet." }, { status: 400 });
    }
    if (rows.length > 500) {
      return NextResponse.json({ success: false, error: "Maximum 500 rows can be imported at once." }, { status: 400 });
    }

    const existingAll = await getProductsFromDb();
    const bySlug = new Map(existingAll.map((p) => [p.slug.toLowerCase(), p]));
    const actor = admin.email || admin.sub || "admin";

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const row = (rows[idx] || {}) as Record<string, unknown>;
      const excelRowZeroBased =
        typeof row.__excelRowZeroBased === "number" ? row.__excelRowZeroBased : idx + 1;
      const rowNum = excelRowZeroBased + 1;

      const id = pick(row, ["id", "ID"]);
      const name = pick(row, ["name", "Name", "Product Name"]);
      const displayName = pick(row, ["displayName", "Display Name"]);
      const rawSlug = pick(row, ["slug", "Slug"]);
      const category = pick(row, ["category", "Category"]) || "Daily Essentials";
      const categorySlug =
        pick(row, ["categorySlug", "Category Slug"]) ||
        category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const priceStr = pick(row, ["price", "Price", "Selling Price"]);
      const mrpStr = pick(row, ["mrp", "MRP"]);
      const stockStr = pick(row, ["stock", "Stock"]);
      const weight = pick(row, ["weight", "Weight", "Pack Size"]) || "Standard";
      const rawStatus = pick(row, ["status", "Status"]);
      const status =
        rawStatus === "Unpublished" || rawStatus === "Draft" ? rawStatus : "Published";
      const featuredRaw = pick(row, ["isFeatured", "Featured"]).toLowerCase();
      const isFeatured = featuredRaw === "true" || featuredRaw === "yes" || featuredRaw === "1";
      const description = pick(row, ["description", "Description"]);
      const hsnCode = pick(row, ["hsnCode", "HSN Code"]);
      const offerLabel = pick(row, ["offerLabel", "Offer Label"]);
      const offerBadge = pick(row, ["offerBadge", "Offer Badge"]);
      const tagsRaw = pick(row, ["collectionTags", "Collection Tags"]);
      const collectionTags = tagsRaw
        ? tagsRaw.split(",").map((t) => t.trim()).filter(Boolean)
        : undefined;

      if (!name) {
        skipped++;
        errors.push(`Row ${rowNum}: Product Name is required.`);
        continue;
      }

      const price = Number(priceStr);
      if (!Number.isFinite(price) || price <= 0) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): Valid selling price (> 0) is required.`);
        continue;
      }

      const mrp = mrpStr ? Number(mrpStr) : 0;
      if (mrpStr && (!Number.isFinite(mrp) || mrp < 0 || (mrp > 0 && mrp < price))) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): MRP cannot be lower than selling price.`);
        continue;
      }

      const stock = stockStr === "" ? 0 : Math.floor(Number(stockStr));
      if (!Number.isFinite(stock) || stock < 0) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): Stock must be 0 or more.`);
        continue;
      }

      // Extract embedded image for this row (if present) and save to storage
      let embeddedUrl = "";
      const rawEmbedded = rowImages.get(excelRowZeroBased);
      if (rawEmbedded) {
        try {
          const webp = await sharp(rawEmbedded)
            .rotate()
            .resize({ width: 1200, withoutEnlargement: true })
            .webp({ quality: 88 })
            .toBuffer();
          embeddedUrl = await saveUpload("", randomUploadName(".webp"), webp, "image/webp");
        } catch (imgErr) {
          if (imgErr instanceof StorageNotConfiguredError) {
            return NextResponse.json({ success: false, error: imgErr.message }, { status: 503 });
          }
          errors.push(`Row ${rowNum} (${name}): Embedded image could not be processed; kept fallback.`);
        }
      }

      const rawImage = embeddedUrl || pick(row, ["image", "Image", "Image URL"]);
      const rawGallery = pick(row, ["images", "Gallery Images", "Images"]);
      const galleryImages = rawGallery
        ? rawGallery.split(",").map((u) => u.trim()).filter(Boolean)
        : [];
      const image = rawImage || galleryImages[0] || "/images/drbeepys/product-placeholder.jpg";
      const images = embeddedUrl
        ? [embeddedUrl, ...galleryImages.filter((u) => u !== embeddedUrl)]
        : galleryImages.length > 0
        ? galleryImages
        : [image];

      const slug = rawSlug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      const existing = (id ? await getProductByIdFromDb(id) : null) || bySlug.get(slug.toLowerCase()) || null;

      try {
        if (existing) {
          await updateProductInDb(existing.id, {
            name,
            displayName: displayName || existing.displayName,
            category,
            categorySlug,
            price,
            mrp: mrp > 0 ? mrp : existing.mrp,
            stock,
            inStock: stock > 0,
            weight,
            status: existing.status === "Archived" ? existing.status : status,
            description: description || existing.description,
            hsnCode: hsnCode || existing.hsnCode,
            offerLabel: offerLabel || existing.offerLabel,
            offerBadge: offerBadge || existing.offerBadge,
            ...(rawImage ? { image } : {}),
            ...(embeddedUrl || galleryImages.length > 0 ? { images } : rawImage ? { images: [image] } : {}),
            ...(collectionTags ? { collectionTags } : {}),
          });
          updated++;
        } else {
          const saved = await addProductToDb({
            name,
            displayName: displayName || undefined,
            slug,
            category,
            categorySlug,
            price,
            mrp: mrp > 0 ? mrp : undefined,
            stock,
            inStock: stock > 0,
            weight,
            status,
            isFeatured,
            description,
            hsnCode: hsnCode || undefined,
            offerLabel: offerLabel || undefined,
            offerBadge: offerBadge || undefined,
            collectionTags,
            image,
            images,
            variants: [{ size: weight, price, mrp: mrp > 0 ? mrp : price }],
          });
          try {
            await recordInitialStock("product", saved.id, stock, actor);
          } catch {}
          bySlug.set(saved.slug.toLowerCase(), saved);
          imported++;
        }
      } catch (err: any) {
        skipped++;
        errors.push(`Row ${rowNum} (${name}): ${err?.message || "Save failed"}`);
      }
    }

    invalidateCatalog();
    return NextResponse.json({ success: true, imported, updated, skipped, errors });
  } catch (err: any) {
    log.error("api.admin.products.import", err, { message: "POST /api/admin/products/import error" });
    return NextResponse.json({ success: false, error: "Failed to import products." }, { status: 500 });
  }
}
