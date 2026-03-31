import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { seedGenres } from "@/lib/tmdb";

export async function GET() {
  let genres = await prisma.genre.findMany({ orderBy: { name: "asc" } });

  // Auto-seed on first request if empty
  if (genres.length === 0) {
    await seedGenres();
    genres = await prisma.genre.findMany({ orderBy: { name: "asc" } });
  }

  return NextResponse.json(genres);
}
