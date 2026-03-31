import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getMovieDetails, getTvDetails } from "@/lib/tmdb";
import { getAuthUserId } from "@/lib/auth-utils";

// POST /api/backfill?action=voteAverage|seasons
export async function POST(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const action = request.nextUrl.searchParams.get("action") || "all";

  const results: { title: string; status: string; detail?: string }[] = [];

  // Backfill voteAverage
  if (action === "all" || action === "voteAverage") {
    const items = await prisma.watchlistItem.findMany({
      where: { voteAverage: null, userId },
      select: { id: true, tmdbId: true, mediaType: true, title: true },
    });

    for (const item of items) {
      try {
        if (item.mediaType === "movie") {
          const details = await getMovieDetails(item.tmdbId);
          await prisma.watchlistItem.update({
            where: { id: item.id },
            data: { voteAverage: details.vote_average },
          });
        } else {
          const details = await getTvDetails(item.tmdbId);
          await prisma.watchlistItem.update({
            where: { id: item.id },
            data: { voteAverage: details.vote_average },
          });
        }
        results.push({ title: item.title, status: "voteAverage updated" });
      } catch {
        results.push({ title: item.title, status: "error" });
      }
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  // Backfill seasons for TV shows that don't have season rows yet
  if (action === "all" || action === "seasons") {
    const tvItems = await prisma.watchlistItem.findMany({
      where: { mediaType: "tv", userId },
      include: { seasons: true },
    });

    for (const item of tvItems) {
      if (item.seasons.length > 0) continue; // already has season rows
      if (!item.seasonCount || item.seasonCount === 0) {
        // Try to get season count from TMDB
        try {
          const details = await getTvDetails(item.tmdbId);
          const count = details.number_of_seasons;
          if (count > 0) {
            await prisma.watchlistItem.update({
              where: { id: item.id },
              data: { seasonCount: count },
            });
            // Create season rows — if the show is marked watched, mark all seasons watched
            await prisma.watchlistSeason.createMany({
              data: Array.from({ length: count }, (_, i) => ({
                watchlistItemId: item.id,
                seasonNumber: i + 1,
                watched: item.watched,
                watchedAt: item.watched ? item.watchedAt || new Date() : null,
              })),
            });
            results.push({ title: item.title, status: "seasons created", detail: `${count} seasons` });
          } else {
            results.push({ title: item.title, status: "skipped", detail: "no seasons" });
          }
        } catch {
          results.push({ title: item.title, status: "error" });
        }
        await new Promise((r) => setTimeout(r, 150));
      } else {
        // Has seasonCount but no season rows — create them
        await prisma.watchlistSeason.createMany({
          data: Array.from({ length: item.seasonCount }, (_, i) => ({
            watchlistItemId: item.id,
            seasonNumber: i + 1,
            watched: item.watched,
            watchedAt: item.watched ? item.watchedAt || new Date() : null,
          })),
        });
        results.push({ title: item.title, status: "seasons created", detail: `${item.seasonCount} seasons` });
      }
    }
  }

  return NextResponse.json({
    total: results.length,
    updated: results.filter((r) => r.status.includes("updated") || r.status.includes("created")).length,
    errors: results.filter((r) => r.status === "error").length,
    results,
  });
}
