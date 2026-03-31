import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { parseLetterboxdRss } from "@/lib/letterboxd";
import { searchMulti } from "@/lib/tmdb";
import { getMediaDetails } from "@/lib/tmdb";
import { getAuthUserId } from "@/lib/auth-utils";

export async function POST(request: NextRequest) {
  const userIdOrErr = await getAuthUserId();
  if (userIdOrErr instanceof NextResponse) return userIdOrErr;
  const userId = userIdOrErr;

  const body = await request.json();
  const { username } = body;

  if (!username) {
    return NextResponse.json({ error: "username required" }, { status: 400 });
  }

  // Fetch RSS feed
  const rssUrl = `https://letterboxd.com/${username}/rss/`;
  const rssRes = await fetch(rssUrl);
  if (!rssRes.ok) {
    return NextResponse.json(
      { error: `Failed to fetch RSS feed: ${rssRes.status}` },
      { status: 400 }
    );
  }

  const xml = await rssRes.text();
  const rssItems = parseLetterboxdRss(xml);

  const results = [];
  for (const item of rssItems) {
    const searchQuery = `${item.filmTitle || item.title}`;

    // Check if already in watchlist for this user
    const existing = await prisma.watchlistItem.findFirst({
      where: {
        title: { contains: item.filmTitle || item.title },
        mediaType: "movie",
        userId,
      },
    });

    if (existing) {
      // Update watched status if needed
      if (!existing.watched && item.watchedDate) {
        await prisma.watchlistItem.update({
          where: { id: existing.id },
          data: {
            watched: true,
            watchedAt: new Date(item.watchedDate),
            userRating: item.rating || existing.userRating,
          },
        });
        results.push({ title: item.filmTitle, status: "updated" });
      } else {
        results.push({ title: item.filmTitle, status: "skipped" });
      }
      continue;
    }

    // Search TMDB
    try {
      const searchData = await searchMulti(searchQuery);
      const match = searchData.results.find(
        (r) =>
          r.media_type === "movie" &&
          (r.release_date?.startsWith(item.year || "") || !item.year)
      );

      if (match) {
        const details = await getMediaDetails("movie", match.id);

        await prisma.watchlistItem.create({
          data: {
            tmdbId: match.id,
            mediaType: "movie",
            userId,
            title: details.title,
            posterPath: details.posterPath,
            releaseDate: details.releaseDate,
            overview: details.overview,
            runtime: details.runtime,
            watched: !!item.watchedDate,
            watchedAt: item.watchedDate ? new Date(item.watchedDate) : null,
            userRating: item.rating || null,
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
                ...details.cast.slice(0, 10).map((c) => ({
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
              ],
            },
          },
        });
        results.push({ title: details.title, status: "imported" });
      } else {
        results.push({ title: item.filmTitle, status: "not_found" });
      }
    } catch {
      results.push({ title: item.filmTitle, status: "error" });
    }

    // Rate limit: small delay between TMDB calls
    await new Promise((r) => setTimeout(r, 250));
  }

  return NextResponse.json({ results, total: rssItems.length });
}
