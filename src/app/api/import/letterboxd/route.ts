import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { searchForImport, getMediaDetails } from "@/lib/tmdb";
import { getAuthUserId } from "@/lib/auth-utils";

export async function POST(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const body = await request.json();
  const { action } = body;

  // Action: match-and-import — match a batch and immediately import matches
  // Returns both imported items and unmatched items for manual resolution
  if (action === "match-and-import") {
    const entries: {
      title: string;
      year: string;
      rating?: string;
      watchedDate?: string;
      isWatched: boolean;
    }[] = body.entries;

    const imported: { title: string; year: string; status: string }[] = [];
    const unmatched: typeof entries = [];

    for (const entry of entries) {
      // Use smart search with proper year parameter
      const match = await searchForImport(entry.title, entry.year || undefined);

      if (!match) {
        unmatched.push(entry);
        continue;
      }

      const tmdbId = match.id;
      const mediaType = match.media_type;

      // Skip duplicates for this user
      const existing = await prisma.watchlistItem.findUnique({
        where: { tmdbId_mediaType_userId: { tmdbId, mediaType, userId } },
      });
      if (existing) {
        imported.push({ title: entry.title, year: entry.year, status: "duplicate" });
        continue;
      }

      try {
        const details = await getMediaDetails(mediaType as "movie" | "tv", tmdbId);
        await prisma.watchlistItem.create({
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
            watched: entry.isWatched,
            watchedAt: entry.watchedDate
              ? new Date(entry.watchedDate)
              : entry.isWatched
              ? new Date()
              : null,
            userRating: entry.rating ? parseFloat(entry.rating) : null,
            genres: {
              create: details.genres.map((g: { id: number }) => ({ genreId: g.id })),
            },
            keywords: {
              create: details.keywords.slice(0, 20).map((k: { id: number; name: string }) => ({
                keywordId: k.id,
                keywordName: k.name,
              })),
            },
            persons: {
              create: [
                ...details.cast.slice(0, 10).map((c: { id: number; name: string; character: string }) => ({
                  personId: c.id,
                  personName: c.name,
                  role: "cast",
                  character: c.character,
                })),
                ...details.directors.map((d: { id: number; name: string }) => ({
                  personId: d.id,
                  personName: d.name,
                  role: "director",
                  character: null,
                })),
              ],
            },
            ...(mediaType === "tv" && details.seasonCount
              ? {
                  seasons: {
                    create: Array.from({ length: details.seasonCount }, (_, i) => ({
                      seasonNumber: i + 1,
                      watched: entry.isWatched,
                      watchedAt: entry.isWatched ? (entry.watchedDate ? new Date(entry.watchedDate) : new Date()) : null,
                    })),
                  },
                }
              : {}),
          },
        });
        imported.push({ title: details.title, year: entry.year, status: "imported" });
      } catch {
        // If import fails, treat as unmatched so user can retry
        unmatched.push(entry);
      }

      await new Promise((r) => setTimeout(r, 150));
    }

    return NextResponse.json({ imported, unmatched });
  }

  // Action: manual-add — add a single item the user manually matched via search
  if (action === "manual-add") {
    const { tmdbId, mediaType, original } = body;

    const existing = await prisma.watchlistItem.findUnique({
      where: { tmdbId_mediaType_userId: { tmdbId, mediaType, userId } },
    });
    if (existing) {
      return NextResponse.json({ status: "duplicate", title: existing.title });
    }

    const details = await getMediaDetails(mediaType, tmdbId);
    await prisma.watchlistItem.create({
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
        watched: original?.isWatched ?? false,
        watchedAt: original?.watchedDate
          ? new Date(original.watchedDate)
          : original?.isWatched
          ? new Date()
          : null,
        userRating: original?.rating ? parseFloat(original.rating) : null,
        genres: {
          create: details.genres.map((g: { id: number }) => ({ genreId: g.id })),
        },
        keywords: {
          create: details.keywords.slice(0, 20).map((k: { id: number; name: string }) => ({
            keywordId: k.id,
            keywordName: k.name,
          })),
        },
        persons: {
          create: [
            ...details.cast.slice(0, 10).map((c: { id: number; name: string; character: string }) => ({
              personId: c.id,
              personName: c.name,
              role: "cast",
              character: c.character,
            })),
            ...details.directors.map((d: { id: number; name: string }) => ({
              personId: d.id,
              personName: d.name,
              role: "director",
              character: null,
            })),
          ],
        },
        ...(mediaType === "tv" && details.seasonCount
          ? {
              seasons: {
                create: Array.from({ length: details.seasonCount }, (_, i) => ({
                  seasonNumber: i + 1,
                  watched: original?.isWatched ?? false,
                  watchedAt: original?.isWatched ? new Date() : null,
                })),
              },
            }
          : {}),
      },
    });

    return NextResponse.json({ status: "imported", title: details.title });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
