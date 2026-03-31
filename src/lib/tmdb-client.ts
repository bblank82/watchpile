// Client-safe TMDB utilities (no API key, no server imports)

export function tmdbImageUrl(path: string | null, size = "w500"): string {
  if (!path) return "/placeholder-poster.svg";
  return `https://image.tmdb.org/t/p/${size}${path}`;
}
