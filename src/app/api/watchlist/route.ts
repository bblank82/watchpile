import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getMediaDetails } from "@/lib/tmdb";
import { getAuthUserId } from "@/lib/auth-utils";

export async function GET(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const sp = request.nextUrl.searchParams;
  const watched = sp.get("watched");
  const mediaType = sp.get("mediaType");
  const genreId = sp.get("genre");
  const personName = sp.get("person");
  const keyword = sp.get("keyword");
  const sort = sp.get("sort") || "addedAt";
  const order = sp.get("order") || "desc";

  const where: Record<string, unknown> = { userId };
  if (watched !== null) where.watched = watched === "true";
  if (mediaType) where.mediaType = mediaType;

  if (genreId) {
    where.genres = { some: { genreId: parseInt(genreId) } };
  }
  if (personName) {
    where.persons = {
      some: { personName: { contains: personName } },
    };
  }
  if (keyword) {
    where.keywords = {
      some: { keywordName: { contains: keyword } },
    };
  }

  const validSorts = ["addedAt", "title", "releaseDate", "runtime", "userRating", "voteAverage"];
  const sortField = validSorts.includes(sort) ? sort : "addedAt";

  const items = await prisma.watchlistItem.findMany({
    where,
    include: {
      genres: { include: { genre: true } },
      keywords: true,
      persons: true,
      seasons: { orderBy: { seasonNumber: "asc" } },
    },
    orderBy: { [sortField]: order === "asc" ? "asc" : "desc" },
  });

  return NextResponse.json(items);
}

export async function POST(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const body = await request.json();
  const { tmdbId, mediaType } = body;

  if (!tmdbId || !mediaType) {
    return NextResponse.json({ error: "tmdbId and mediaType required" }, { status: 400 });
  }

  // Check if already exists for this user
  const existing = await prisma.watchlistItem.findUnique({
    where: { tmdbId_mediaType_userId: { tmdbId, mediaType, userId } },
  });
  if (existing) {
    return NextResponse.json({ error: "Already in watchlist", item: existing }, { status: 409 });
  }

  // Fetch full details from TMDB
  const details = await getMediaDetails(mediaType, tmdbId);

  // Create watchlist item with all relations
  const item = await prisma.watchlistItem.create({
    data: {
      tmdbId,
      mediaType,
      userId,
      title: details.title,
      posterPath: details.posterPath,
      releaseDate: details.releaseDate,
      overview: details.overview,
      runtime: details.runtime,
      seasonCount: details.seasonCount,
      voteAverage: details.voteAverage,
      genres: {
        create: details.genres.map((g) => ({
          genreId: g.id,
        })),
      },
      keywords: {
        create: details.keywords.slice(0, 20).map((k) => ({
          keywordId: k.id,
          keywordName: k.name,
        })),
      },
      persons: {
        create: [
          ...details.cast.slice(0, 15).map((c) => ({
            personId: c.id,
            personName: c.name,
            role: "cast" as const,
            character: c.character,
          })),
          ...details.directors.map((d) => ({
            personId: d.id,
            personName: d.name,
            role: "director" as const,
            character: null,
          })),
          ...details.writers.slice(0, 10).map((w) => ({
            personId: w.id,
            personName: w.name,
            role: "writer" as const,
            character: null,
          })),
        ],
      },
      // Create season rows for TV shows
      ...(mediaType === "tv" && details.seasonCount
        ? {
            seasons: {
              create: Array.from({ length: details.seasonCount }, (_, i) => ({
                seasonNumber: i + 1,
              })),
            },
          }
        : {}),
    },
    include: {
      genres: { include: { genre: true } },
      keywords: true,
      persons: true,
      seasons: { orderBy: { seasonNumber: "asc" } },
    },
  });

  return NextResponse.json(item, { status: 201 });
}

// Bulk delete
export async function DELETE(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const body = await request.json();
  const { ids } = body as { ids: number[] };

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return NextResponse.json({ error: "ids array required" }, { status: 400 });
  }

  await prisma.watchlistItem.deleteMany({
    where: { id: { in: ids }, userId },
  });

  return NextResponse.json({ deleted: ids.length });
}
