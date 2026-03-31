import { prisma } from "./db";
import type {
  TmdbSearchResult,
  TmdbMovieDetails,
  TmdbTvDetails,
  TmdbSeasonDetails,
  TmdbWatchProviderRegion,
  MediaDetails,
} from "./types";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_KEY = () => process.env.TMDB_API_KEY!;

const CACHE_TTL = {
  details: 7 * 24 * 60 * 60 * 1000, // 7 days
  credits: 7 * 24 * 60 * 60 * 1000,
  keywords: 7 * 24 * 60 * 60 * 1000,
  providers: 24 * 60 * 60 * 1000, // 1 day
  season: 7 * 24 * 60 * 60 * 1000,
};

async function tmdbFetch<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${TMDB_BASE}${path}`);
  url.searchParams.set("api_key", TMDB_KEY());
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString());
  if (!res.ok) {
    throw new Error(`TMDB API error: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

async function getCached<T>(
  tmdbId: number,
  mediaType: string,
  dataType: string,
  ttlMs: number
): Promise<T | null> {
  const cached = await prisma.tmdbCache.findUnique({
    where: { tmdbId_mediaType_dataType: { tmdbId, mediaType, dataType } },
  });
  if (cached) {
    const age = Date.now() - cached.fetchedAt.getTime();
    if (age < ttlMs) {
      return JSON.parse(cached.data) as T;
    }
  }
  return null;
}

async function setCache(
  tmdbId: number,
  mediaType: string,
  dataType: string,
  data: unknown
): Promise<void> {
  await prisma.tmdbCache.upsert({
    where: { tmdbId_mediaType_dataType: { tmdbId, mediaType, dataType } },
    update: { data: JSON.stringify(data), fetchedAt: new Date() },
    create: { tmdbId, mediaType, dataType, data: JSON.stringify(data), fetchedAt: new Date() },
  });
}

export async function searchMulti(
  query: string,
  page = 1
): Promise<{ results: TmdbSearchResult[]; total_pages: number; total_results: number }> {
  const data = await tmdbFetch<{
    results: TmdbSearchResult[];
    total_pages: number;
    total_results: number;
  }>("/search/multi", { query, page: String(page) });

  // Filter to only movies and TV shows
  data.results = data.results.filter(
    (r) => r.media_type === "movie" || r.media_type === "tv"
  );
  return data;
}

// Smarter search for imports: uses dedicated movie/tv endpoints with year param
// Falls back through multiple strategies to maximize match rate
export async function searchForImport(
  title: string,
  year?: string
): Promise<TmdbSearchResult | null> {
  // Strategy 1: Search movies with year parameter
  if (year) {
    const movieData = await tmdbFetch<{ results: TmdbSearchResult[] }>(
      "/search/movie",
      { query: title, year }
    );
    if (movieData.results.length > 0) {
      return { ...movieData.results[0], media_type: "movie" };
    }

    // Strategy 2: Search TV with first_air_date_year
    const tvData = await tmdbFetch<{ results: TmdbSearchResult[] }>(
      "/search/tv",
      { query: title, first_air_date_year: year }
    );
    if (tvData.results.length > 0) {
      return { ...tvData.results[0], media_type: "tv" };
    }
  }

  // Strategy 3: Search movies without year (in case year is wrong)
  const movieNoYear = await tmdbFetch<{ results: TmdbSearchResult[] }>(
    "/search/movie",
    { query: title }
  );
  if (movieNoYear.results.length > 0) {
    return { ...movieNoYear.results[0], media_type: "movie" };
  }

  // Strategy 4: Search TV without year
  const tvNoYear = await tmdbFetch<{ results: TmdbSearchResult[] }>(
    "/search/tv",
    { query: title }
  );
  if (tvNoYear.results.length > 0) {
    return { ...tvNoYear.results[0], media_type: "tv" };
  }

  return null;
}

export async function getMovieDetails(id: number): Promise<TmdbMovieDetails> {
  const cached = await getCached<TmdbMovieDetails>(id, "movie", "details", CACHE_TTL.details);
  if (cached) return cached;

  const data = await tmdbFetch<TmdbMovieDetails>(`/movie/${id}`, {
    append_to_response: "credits,keywords,watch/providers",
  });
  await setCache(id, "movie", "details", data);
  return data;
}

export async function getTvDetails(id: number): Promise<TmdbTvDetails> {
  const cached = await getCached<TmdbTvDetails>(id, "tv", "details", CACHE_TTL.details);
  if (cached) return cached;

  const data = await tmdbFetch<TmdbTvDetails>(`/tv/${id}`, {
    append_to_response: "credits,keywords,watch/providers",
  });
  await setCache(id, "tv", "details", data);
  return data;
}

export async function getTvSeasonRuntime(seriesId: number, seasonNumber: number): Promise<number> {
  const cacheKey = `season-${seasonNumber}`;
  const cached = await getCached<TmdbSeasonDetails>(seriesId, "tv", cacheKey, CACHE_TTL.season);

  const season = cached || await tmdbFetch<TmdbSeasonDetails>(
    `/tv/${seriesId}/season/${seasonNumber}`
  );

  if (!cached) {
    await setCache(seriesId, "tv", cacheKey, season);
  }

  return season.episodes.reduce((sum, ep) => sum + (ep.runtime || 0), 0);
}

export async function getTotalTvRuntime(seriesId: number, seasonCount: number): Promise<number> {
  let total = 0;
  for (let s = 1; s <= seasonCount; s++) {
    total += await getTvSeasonRuntime(seriesId, s);
  }
  return total;
}

export async function getProviders(
  mediaType: "movie" | "tv",
  tmdbId: number,
  region = "US"
): Promise<TmdbWatchProviderRegion | null> {
  const cached = await getCached<Record<string, TmdbWatchProviderRegion>>(
    tmdbId,
    mediaType,
    "providers",
    CACHE_TTL.providers
  );

  if (cached) return cached[region] || null;

  const data = await tmdbFetch<{ results: Record<string, TmdbWatchProviderRegion> }>(
    `/${mediaType}/${tmdbId}/watch/providers`
  );
  await setCache(tmdbId, mediaType, "providers", data.results);
  return data.results[region] || null;
}

export async function getMediaDetails(
  mediaType: "movie" | "tv",
  tmdbId: number,
  region = "US"
): Promise<MediaDetails> {
  if (mediaType === "movie") {
    const movie = await getMovieDetails(tmdbId);
    const providerData = movie["watch/providers"]?.results?.[region] || null;
    return {
      id: 0,
      tmdbId: movie.id,
      mediaType: "movie",
      title: movie.title,
      posterPath: movie.poster_path,
      backdropPath: movie.backdrop_path,
      releaseDate: movie.release_date,
      overview: movie.overview,
      runtime: movie.runtime,
      seasonCount: null,
      genres: movie.genres,
      voteAverage: movie.vote_average,
      cast: movie.credits.cast.slice(0, 20),
      directors: movie.credits.crew.filter((c) => c.job === "Director"),
      writers: movie.credits.crew.filter(
        (c) => c.department === "Writing"
      ),
      keywords: movie.keywords.keywords,
      providers: providerData,
    };
  } else {
    const tv = await getTvDetails(tmdbId);
    const totalRuntime = await getTotalTvRuntime(tmdbId, tv.number_of_seasons);
    const providerData = tv["watch/providers"]?.results?.[region] || null;
    return {
      id: 0,
      tmdbId: tv.id,
      mediaType: "tv",
      title: tv.name,
      posterPath: tv.poster_path,
      backdropPath: tv.backdrop_path,
      releaseDate: tv.first_air_date,
      overview: tv.overview,
      runtime: totalRuntime,
      seasonCount: tv.number_of_seasons,
      genres: tv.genres,
      voteAverage: tv.vote_average,
      cast: tv.credits.cast.slice(0, 20),
      directors: tv.credits.crew.filter(
        (c) => c.job === "Executive Producer" || c.job === "Director"
      ),
      writers: tv.credits.crew.filter(
        (c) => c.department === "Writing"
      ),
      keywords: tv.keywords.results,
      providers: providerData,
    };
  }
}

export function tmdbImageUrl(path: string | null, size = "w500"): string {
  if (!path) return "/placeholder-poster.svg";
  return `https://image.tmdb.org/t/p/${size}${path}`;
}

export async function seedGenres(): Promise<void> {
  const [movieGenres, tvGenres] = await Promise.all([
    tmdbFetch<{ genres: { id: number; name: string }[] }>("/genre/movie/list"),
    tmdbFetch<{ genres: { id: number; name: string }[] }>("/genre/tv/list"),
  ]);

  const allGenres = new Map<number, string>();
  for (const g of [...movieGenres.genres, ...tvGenres.genres]) {
    allGenres.set(g.id, g.name);
  }

  for (const [id, name] of allGenres) {
    await prisma.genre.upsert({
      where: { id },
      update: { name },
      create: { id, name },
    });
  }
}
