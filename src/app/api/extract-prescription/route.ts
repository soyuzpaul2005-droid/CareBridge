import { currentAccount } from "@/lib/accounts";
import { canReadPhotos, extractPrescription, sampleExtraction, type ExtractionImageType } from "@/lib/extraction/extract";
import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import { CareBridgeError } from "@/lib/errors";
import { assertConsent } from "@/lib/geniffy";
import { respond } from "@/lib/http";
import type { HospitalId } from "@/lib/types";

/**
 * POST multipart/form-data { patientId, hospitalId, image }: read a photo of a
 * prescription or lab report into fields to review. Saves nothing. The photo
 * is the patient's data, so the asking hospital needs their consent.
 * Send sample=1 instead of an image for the built-in TEST DATA sample.
 */
export async function POST(request: Request) {
  return respond(async () => {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw new CareBridgeError("invalid_request", "Send the image as multipart/form-data.");
    }

    await assertConsent(String(form.get("patientId") ?? ""), {
      hospitalId: String(form.get("hospitalId") ?? "") as HospitalId,
    });

    // Sample values must never end up in a real person's record.
    if (!canReadPhotos() && (await currentAccount())) {
      throw new CareBridgeError("extraction_failed", "Photo reading is not switched on yet. Type in what the paper says.");
    }

    if (form.get("sample") === "1") return sampleExtraction();

    const image = form.get("image");
    if (!(image instanceof File)) throw new CareBridgeError("invalid_request", "Attach the photo in the image field.");
    if (!(EXTRACTION_IMAGE_TYPES as readonly string[]).includes(image.type)) {
      throw new CareBridgeError("invalid_request", "Use a JPEG, PNG, WebP or GIF image.");
    }
    if (image.size === 0 || image.size > EXTRACTION_MAX_BYTES) {
      throw new CareBridgeError("invalid_request", "The image must be under 5 MB.");
    }

    return extractPrescription(Buffer.from(await image.arrayBuffer()), image.type as ExtractionImageType);
  });
}
