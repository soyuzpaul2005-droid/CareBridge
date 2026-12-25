import { NextResponse } from "next/server";
import { extractPrescription, type ExtractionImageType } from "@/lib/extraction/extract";
import { EXTRACTION_IMAGE_TYPES, EXTRACTION_MAX_BYTES } from "@/lib/extraction/schema";
import type { ExtractedPayload, MedicationEntry, MedicationTiming } from "@/lib/digilocker/types";

function inferTherapeuticClass(name: string): MedicationEntry["therapeuticClass"] {
  const n = name.toLowerCase();
  if (/aceclofenac|diclofenac|ibuprofen|naproxen|zerodol|combiflam|voveran/.test(n)) return "nsaid";
  if (/aspirin|ecosprin|clopidogrel|clopilet|ticagrelor|brilinta/.test(n)) return "antiplatelet";
  if (/warfarin|acitrom|rivaroxaban|apixaban|dabigatran/.test(n)) return "anticoagulant";
  if (/metformin|glycomet|glucophage/.test(n)) return "biguanide";
  if (/dapagliflozin|empagliflozin|canagliflozin|forxiga|jardiance/.test(n)) return "sglt2i";
  if (/telmisartan|telma|losartan|olmesartan|valsartan/.test(n)) return "arb";
  if (/atorvastatin|rosuvastatin|atorva|rosuvas/.test(n)) return "statin";
  if (/prednisolone|dexamethasone|methylprednisolone|defcort/.test(n)) return "steroid";
  if (/pantoprazole|pan |omeprazole|rabeprazole|esomeprazole/.test(n)) return "ppi";
  if (/azithromycin|azee|clarithromycin/.test(n)) return "macrolide";
  if (/levofloxacin|ciprofloxacin|ofloxacin/.test(n)) return "fluoroquinolone";
  if (/ondansetron|domperidone|domstal|emeset/.test(n)) return "antiemetic_qt";
  if (/escitalopram|sertraline|fluoxetine|paroxetine/.test(n)) return "ssri";
  if (/amitriptyline|nortriptyline/.test(n)) return "tca";
  return "other";
}

function inferTiming(frequency: string): MedicationTiming[] {
  const f = frequency.toLowerCase();
  const timing: MedicationTiming[] = [];
  if (/1-0-1|twice|bd|morning|od|once|1-0-0|1-1-1|three/.test(f)) timing.push("morning");
  if (/1-1-1|afternoon|three|tds|0-1-0/.test(f)) timing.push("afternoon");
  if (/1-0-1|0-0-1|night|bedtime|hs|twice|1-1-1|three/.test(f)) timing.push("night");
  if (timing.length === 0) timing.push("morning");
  if (/before food|before meal|empty stomach|ac/.test(f)) timing.push("before-food");
  else timing.push("after-food");
  return timing;
}

function parseNumeric(val: string | null): number | undefined {
  if (!val) return undefined;
  const m = val.match(/-?\d+(?:\.\d+)?/);
  return m ? Number.parseFloat(m[0]) : undefined;
}

function normalizeFlag(flag: string | null): "normal" | "high" | "low" | "critical" {
  const f = (flag ?? "").toLowerCase();
  if (/crit/.test(f)) return "critical";
  if (/high|^h$/.test(f)) return "high";
  if (/low|^l$/.test(f)) return "low";
  return "normal";
}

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

    const result = await extractPrescription(
      Buffer.from(await image.arrayBuffer()),
      image.type as ExtractionImageType,
    );
    const x = result.extraction;
    const today = new Date().toISOString().slice(0, 10);

    const payload: ExtractedPayload = {
      facility: x.hospitalOrClinic ?? "Clinic / Hospital",
      doctor: x.doctor ?? "Doctor",
      date: x.visitDate ?? today,
      diagnoses: x.diagnoses.map((d) => ({ condition: d.name })),
      medications: x.medicines.map((m) => ({
        genericName: m.name,
        brandName: m.name,
        dose: m.dose || "As directed",
        frequency: m.frequency || "Once daily",
        timing: inferTiming(m.frequency || ""),
        therapeuticClass: inferTherapeuticClass(m.name),
      })),
      labs: x.labTests
        .filter((l) => l.result !== null)
        .map((l) => ({
          name: l.name,
          value: l.result ?? "",
          numericValue: parseNumeric(l.result),
          unit: l.unit ?? "",
          referenceFlag: normalizeFlag(l.flag),
        })),
      allergies: x.allergies.map((a) => ({
        substance: a.substance,
        reaction: a.reaction ?? "Recorded reaction",
        severity: a.severity ?? "moderate",
      })),
    };

    return NextResponse.json({
      payload,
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
