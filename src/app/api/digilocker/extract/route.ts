import { NextResponse } from "next/server";
import { currentAccount } from "@/lib/accounts";
import { canReadPhotos, extractPrescription, type ExtractionImageType } from "@/lib/extraction/extract";
import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import { documentType, payloadFromExtraction } from "@/lib/digilocker/fromExtraction";

export async function POST(request: Request) {
  try {
    const form = await request.formData();
    const image = form.get("image");
    if (!(image instanceof File)) {
      return NextResponse.json({ error: "Attach an image file." }, { status: 400 });
    }
    if (!(EXTRACTION_IMAGE_TYPES as readonly string[]).includes(image.type)) {
      return NextResponse.json(
        { error: "Use a JPEG, PNG, WebP, or GIF image." },
        { status: 400 },
      );
    }
    if (image.size === 0 || image.size > EXTRACTION_MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 5 MB." },
        { status: 400 },
      );
    }

    // Sample values must never end up in a real person's vault.
    if (!canReadPhotos() && (await currentAccount())) {
      return NextResponse.json({ error: "Photo reading is not switched on yet. Type in what the paper says." }, { status: 503 });
    }

    const result = await extractPrescription(
      Buffer.from(await image.arrayBuffer()),
      image.type as ExtractionImageType,
    );
    const x = result.extraction;

    return NextResponse.json({
      payload: payloadFromExtraction(x),
      documentType: documentType(x),
      engine: result.engine,
      confidenceScore: result.engine === "claude" ? 0.92 : 0.85,
      uncertain: x.uncertain,
      notes: x.notes,
    });
  } catch (err) {
    console.error("[digilocker] extract failed:", err);
    return NextResponse.json(
      { error: "Prescription extraction failed. You can enter the record manually." },
      { status: 500 },
    );
  }
}
