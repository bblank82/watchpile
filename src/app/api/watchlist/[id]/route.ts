import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthUserId } from "@/lib/auth-utils";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const { id } = await params;
  const itemId = parseInt(id);
  const body = await request.json();
  const data: Record<string, unknown> = {};

  // Verify ownership
  const owned = await prisma.watchlistItem.findFirst({
    where: { id: itemId, userId },
  });
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Handle season toggles: { seasons: { 1: true, 2: false } }
  if ("seasons" in body && body.seasons) {
    const seasonUpdates = body.seasons as Record<string, boolean>;

    for (const [seasonNumStr, watched] of Object.entries(seasonUpdates)) {
      const seasonNumber = parseInt(seasonNumStr);
      await prisma.watchlistSeason.upsert({
        where: {
          watchlistItemId_seasonNumber: { watchlistItemId: itemId, seasonNumber },
        },
        update: {
          watched,
          watchedAt: watched ? new Date() : null,
        },
        create: {
          watchlistItemId: itemId,
          seasonNumber,
          watched,
          watchedAt: watched ? new Date() : null,
        },
      });
    }

    // Recalculate parent watched status based on all seasons
    const allSeasons = await prisma.watchlistSeason.findMany({
      where: { watchlistItemId: itemId },
    });

    if (allSeasons.length > 0) {
      const allWatched = allSeasons.every((s) => s.watched);
      data.watched = allWatched;
      data.watchedAt = allWatched ? new Date() : null;
    }
  }

  // Handle direct watched toggle (for movies, or "mark all")
  if ("watched" in body && !("seasons" in body)) {
    data.watched = body.watched;
    data.watchedAt = body.watched ? new Date() : null;

    // If toggling a TV show's watched status directly, update all seasons too
    if (owned.mediaType === "tv") {
      await prisma.watchlistSeason.updateMany({
        where: { watchlistItemId: itemId },
        data: {
          watched: body.watched,
          watchedAt: body.watched ? new Date() : null,
        },
      });
    }
  }

  if ("userRating" in body) data.userRating = body.userRating;
  if ("userNotes" in body) data.userNotes = body.userNotes;

  const item = await prisma.watchlistItem.update({
    where: { id: itemId },
    data,
    include: {
      genres: { include: { genre: true } },
      keywords: true,
      persons: true,
      seasons: { orderBy: { seasonNumber: "asc" } },
    },
  });

  return NextResponse.json(item);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const { id } = await params;
  const itemId = parseInt(id);

  // Verify ownership before deleting
  const owned = await prisma.watchlistItem.findFirst({
    where: { id: itemId, userId },
  });
  if (!owned) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.watchlistItem.delete({ where: { id: itemId } });
  return NextResponse.json({ ok: true });
}
