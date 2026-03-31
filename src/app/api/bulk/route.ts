import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { searchMulti, getMediaDetails } from "@/lib/tmdb";
import { getAuthUserId } from "@/lib/auth-utils";

function sseStream(
  handler: (send: (data: Record<string, unknown>) => void) => Promise<void>
) {
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: Record<string, unknown>) => {
        controller.enqueue(
          new TextEncoder().encode(`data: ${JSON.stringify(data)}\n\n`)
        );
      };
      await handler(send);
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

export async function POST(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const body = await request.json();
  const { titles, confirmed, matches: confirmedMatches } = body;

  // Phase 1: Match titles against TMDB
  if (titles && !confirmed) {
    const lines: string[] = titles
      .split("\n")
      .map((l: string) => l.trim())
      .filter((l: string) => l.length > 0);

    return sseStream(async (send) => {
      const total = lines.length;
      send({ type: "start", total });
      const matches = [];

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const yearMatch = line.match(/\(?\b((?:19|20)\d{2})\b\)?$/);
        const title = yearMatch
          ? line.replace(yearMatch[0], "").trim()
          : line;
        const year = yearMatch ? yearMatch[1] : undefined;

        send({ type: "progress", current: i + 1, total, title: line });

        try {
          const searchData = await searchMulti(title);
          let results = searchData.results.slice(0, 3);

          if (year) {
            const yearMatches = results.filter(
              (r) =>
                r.release_date?.startsWith(year) ||
                r.first_air_date?.startsWith(year)
            );
            if (yearMatches.length > 0) results = yearMatches;
          }

          const best = results[0];
          const result = {
            original: line,
            match: best
              ? {
                  tmdbId: best.id,
                  mediaType: best.media_type,
                  title: best.title || best.name,
                  posterPath: best.poster_path,
                  releaseDate: best.release_date || best.first_air_date,
                }
              : null,
            accepted: !!best,
          };
          matches.push(result);
          send({ type: "matched", current: i + 1, total, result });
        } catch {
          const result = { original: line, match: null, accepted: false };
          matches.push(result);
          send({ type: "matched", current: i + 1, total, result });
        }

        await new Promise((r) => setTimeout(r, 200));
      }

      send({ type: "done", matches, total });
    });
  }

  // Phase 2: Confirm and add to watchlist
  if (confirmed && confirmedMatches) {
    const accepted = confirmedMatches.filter(
      (m: { accepted: boolean; match: unknown }) => m.accepted && m.match
    );

    return sseStream(async (send) => {
      const total = accepted.length;
      send({ type: "start", total });
      const results = [];
      let current = 0;

      for (const m of accepted) {
        current++;
        const { tmdbId, mediaType } = m.match;

        send({ type: "progress", current, total, title: m.match.title });

        const existing = await prisma.watchlistItem.findUnique({
          where: { tmdbId_mediaType_userId: { tmdbId, mediaType, userId } },
        });
        if (existing) {
          results.push({ title: m.match.title, status: "duplicate" });
          send({ type: "added", current, total, title: m.match.title, status: "duplicate" });
          continue;
        }

        try {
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
              voteAverage: details.voteAverage,
              genres: {
                create: details.genres.map((g) => ({ genreId: g.id })),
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
                    role: "cast",
                    character: c.character,
                  })),
                  ...details.directors.map((d) => ({
                    personId: d.id,
                    personName: d.name,
                    role: "director",
                    character: null,
                  })),
                  ...details.writers.slice(0, 10).map((w) => ({
                    personId: w.id,
                    personName: w.name,
                    role: "writer",
                    character: null,
                  })),
                ],
              },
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
          });
          results.push({ title: details.title, status: "added" });
          send({ type: "added", current, total, title: details.title, status: "added" });
        } catch {
          results.push({ title: m.match.title, status: "error" });
          send({ type: "added", current, total, title: m.match.title, status: "error" });
        }

        await new Promise((r) => setTimeout(r, 250));
      }

      send({ type: "done", results, total });
    });
  }

  return NextResponse.json({ error: "Invalid request" }, { status: 400 });
}
