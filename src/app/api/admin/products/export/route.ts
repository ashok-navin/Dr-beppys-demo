import ExcelJS from "exceljs";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session";
import { hasPermission } from "@/lib/permissions";
import { getProductsFromDb } from "@/lib/products-store";
import { readStoredImage } from "@/lib/file-storage";
import { log } from "@/lib/logger";

export const dynamic = "force-dynamic";

async function toExcelThumbnail(url?: string): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const raw = await readStoredImage(url);
    if (!raw) return null;
    return await sharp(raw)
      .rotate()
      .resize({ width: 120, height: 120, fit: "inside", withoutEnlargement: true })
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const admin = getAdminSession(req);
  if (!admin || !hasPermission(admin.adminRole, "catalog.manage")) {
    return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
  }

  try {
    const isTemplate = new URL(req.url).searchParams.get("template") === "1";
    const products = isTemplate
      ? [
          {
            id: "",
            name: "Sample Neem Wood Comb",
            displayName: "NEEM WOOD COMB",
            slug: "sample-neem-wood-comb",
            category: "Daily Essentials",
            categorySlug: "daily-essentials",
            price: 199,
            mrp: 249,
            stock: 25,
            weight: "Standard",
            status: "Published" as const,
            isFeatured: false,
            hsnCode: "9615",
            offerLabel: "",
            offerBadge: "",
            collectionTags: ["daily-eco-essentials"],
            description: "Handcrafted pure neem wood comb.",
            image: "/images/drbeepys/prod-dual-tooth-comb.jpg",
          },
        ]
      : await getProductsFromDb();

    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Products");

    ws.columns = [
      { header: "Image", key: "imageCell", width: 14 },
      { header: "ID", key: "id", width: 24 },
      { header: "Name", key: "name", width: 32 },
      { header: "Display Name", key: "displayName", width: 28 },
      { header: "Slug", key: "slug", width: 28 },
      { header: "Category", key: "category", width: 24 },
      { header: "Category Slug", key: "categorySlug", width: 24 },
      { header: "Price", key: "price", width: 12 },
      { header: "MRP", key: "mrp", width: 12 },
      { header: "Stock", key: "stock", width: 10 },
      { header: "Weight", key: "weight", width: 14 },
      { header: "Status", key: "status", width: 14 },
      { header: "Featured", key: "featured", width: 10 },
      { header: "HSN Code", key: "hsnCode", width: 14 },
      { header: "Offer Label", key: "offerLabel", width: 18 },
      { header: "Offer Badge", key: "offerBadge", width: 18 },
      { header: "Collection Tags", key: "collectionTags", width: 24 },
      { header: "Description", key: "description", width: 42 },
    ];

    ws.getRow(1).font = { bold: true };
    ws.getRow(1).height = 24;

    for (let i = 0; i < products.length; i++) {
      const p = products[i];
      const row = ws.addRow({
        imageCell: "",
        id: p.id || "",
        name: p.name || "",
        displayName: p.displayName || "",
        slug: p.slug || "",
        category: p.category || "",
        categorySlug: p.categorySlug || "",
        price: p.price ?? 0,
        mrp: p.mrp || "",
        stock: p.stock ?? 0,
        weight: p.weight || "",
        status: p.status || "Published",
        featured: p.isFeatured ? "Yes" : "No",
        hsnCode: p.hsnCode || "",
        offerLabel: p.offerLabel || "",
        offerBadge: p.offerBadge || "",
        collectionTags: Array.isArray(p.collectionTags) ? p.collectionTags.join(", ") : "",
        description: p.description || "",
      });

      const thumb = await toExcelThumbnail(p.image);
      if (thumb) {
        row.height = 64;
        const imgId = wb.addImage({
          buffer: thumb as any,
          extension: "png",
        });
        ws.addImage(imgId, {
          tl: { col: 0, row: i + 1 },
          ext: { width: 76, height: 76 },
          editAs: "oneCell",
        });
      }
    }

    const outBuffer = await wb.xlsx.writeBuffer();
    const filename = isTemplate
      ? "dr-beppys-products-template.xlsx"
      : `dr-beppys-products-${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(Buffer.from(outBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    log.error("api.admin.products.export", err, { message: "GET /api/admin/products/export error" });
    return NextResponse.json({ success: false, error: "Failed to export products." }, { status: 500 });
  }
}
