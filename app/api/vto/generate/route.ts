import { NextResponse } from "next/server";
import { tipForYouCamError } from "@/lib/youcam-errors";
import { generateTryOn } from "@/lib/youcam/client";
import { vtoGenerateBodySchema } from "@/lib/youcam/schemas";
import { YouCamError } from "@/lib/youcam/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = vtoGenerateBodySchema.safeParse(json);
    if (!body.success) {
      return NextResponse.json(
        { error: body.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 },
      );
    }

    const result = await generateTryOn({
      personImageBase64: body.data.personImageBase64,
      garmentImageBase64: body.data.garmentImageBase64,
      garmentImageUrl: body.data.garmentImageUrl,
      mimeType: body.data.mimeType,
      garmentCategory: body.data.garmentCategory,
      signal: request.signal,
    });

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return new NextResponse(null, { status: 499 });
    }
    console.error("[api/vto/generate]", err);
    if (err instanceof YouCamError) {
      return NextResponse.json(
        { error: tipForYouCamError(err.code, err.message), code: err.code },
        { status: err.status },
      );
    }
    if (err instanceof Error && err.message.startsWith("Server misconfigured")) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Virtual try-on failed" },
      { status: 502 },
    );
  }
}
