import Papa from "papaparse";

export interface LetterboxdEntry {
  title: string;
  year: string;
  rating?: string;
  watchedDate?: string;
  isWatched: boolean;
}

export function parseLetterboxdCsv(csvText: string): LetterboxdEntry[] {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  return result.data.map((row) => {
    // Letterboxd CSVs use "Name" for title and "Year" for release year
    // diary.csv has "Watched Date" and "Rating"
    // watched.csv has "Date" and "Name", "Year"
    // ratings.csv has "Rating"
    // watchlist.csv has "Date", "Name", "Year"
    const title = row["Name"] || row["Title"] || "";
    const year = row["Year"] || "";
    const rating = row["Rating"] || undefined;
    const watchedDate = row["Watched Date"] || row["Date"] || undefined;

    // If it has a "Watched Date" or comes from watched.csv, it's watched
    // watchlist.csv items are not watched
    const hasWatchedDate = !!row["Watched Date"];
    const hasRating = !!row["Rating"];

    return {
      title,
      year,
      rating,
      watchedDate,
      isWatched: hasWatchedDate || hasRating,
    };
  }).filter((e) => e.title);
}

export function generateLetterboxdCsv(
  items: { title: string; releaseDate: string | null; userRating: number | null; watchedAt: Date | null }[]
): string {
  const rows = items.map((item) => ({
    Title: item.title,
    Year: item.releaseDate?.substring(0, 4) || "",
    Rating: item.userRating?.toString() || "",
    WatchedDate: item.watchedAt
      ? item.watchedAt.toISOString().substring(0, 10)
      : "",
  }));

  return Papa.unparse(rows);
}

export interface RssItem {
  title: string;
  link: string;
  watchedDate: string;
  rating?: number;
  year?: string;
  filmTitle?: string;
}

export function parseLetterboxdRss(xml: string): RssItem[] {
  const items: RssItem[] = [];

  // Simple XML parsing for RSS items
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const content = match[1];

    const getTag = (tag: string): string => {
      const tagMatch = content.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`));
      return tagMatch ? tagMatch[1].trim() : "";
    };

    const getCdata = (tag: string): string => {
      const tagMatch = content.match(new RegExp(`<${tag}><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/${tag}>`));
      return tagMatch ? tagMatch[1].trim() : getTag(tag);
    };

    const title = getCdata("title");
    const link = getTag("link");
    const pubDate = getTag("pubDate");

    // letterboxd:filmTitle and letterboxd:filmYear
    const filmTitle = getCdata("letterboxd:filmTitle") || title.replace(/,?\s*\d{4}\s*(-\s*★.*)?$/, "");
    const filmYear = getTag("letterboxd:filmYear");

    // letterboxd:memberRating
    const ratingStr = getTag("letterboxd:memberRating");
    const rating = ratingStr ? parseFloat(ratingStr) : undefined;

    items.push({
      title,
      link,
      watchedDate: pubDate ? new Date(pubDate).toISOString().substring(0, 10) : "",
      rating,
      year: filmYear,
      filmTitle,
    });
  }

  return items;
}
