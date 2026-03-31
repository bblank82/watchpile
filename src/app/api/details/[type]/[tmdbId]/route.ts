import { NextRequest, NextResponse } from "next/server";
import { getMediaDetails } from "@/lib/tmdb";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ type: string; tmdbId: string }> }
) {
  const { type, tmdbId } = await params;
  if (type !== "movie" && type !== "tv") {
    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  }

  const details = await getMediaDetails(type, parseInt(tmdbId));
  return NextResponse.json(details);
}
