import { NextResponse } from "next/server";
import { guardSkinImageBase64 } from "@/lib/upload";
import { tipForYouCamError } from "@/lib/youcam-errors";
import { analyzeSkin } from "@/lib/youcam/client";
import { skinAnalyzeBodySchema } from "@/lib/youcam/schemas";
import { YouCamError } from "@/lib/youcam/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const body = skinAnalyzeBodySchema.safeParse(json);
    if (!body.success) {
      return NextResponse.json(
        { error: body.error.issues[0]?.message ?? "Invalid request body" },
        { status: 400 },
      );
    }

    try {
      guardSkinImageBase64(body.data.imageBase64);
    } catch (dimErr) {
      return NextResponse.json(
        {
          error: tipForYouCamError(
            "IMAGE_TOO_SMALL",
            dimErr instanceof Error ? dimErr.message : "Image too small",
          ),
          code: "IMAGE_TOO_SMALL",
        },
        { status: 422 },
      );
    }

    const result = await analyzeSkin({
      imageBase64: body.data.imageBase64,
      mimeType: body.data.mimeType,
    });

    return NextResponse.json(result);
  } catch (err) {
    console.error("[api/skin/analyze]", err);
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
      { error: err instanceof Error ? err.message : "Skin analysis failed" },
      { status: 502 },
    );
  }
}
