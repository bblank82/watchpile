import { NextRequest, NextResponse } from "next/server";
import { searchMulti } from "@/lib/tmdb";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q");
  const page = request.nextUrl.searchParams.get("page") || "1";

  if (!q) {
    return NextResponse.json({ results: [], total_pages: 0, total_results: 0 });
  }

  const data = await searchMulti(q, parseInt(page));
  return NextResponse.json(data);
}
