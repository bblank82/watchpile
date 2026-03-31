"use client";

import { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import { tmdbImageUrl } from "@/lib/tmdb-client";
import type { MediaDetails } from "@/lib/types";
import ProviderBadge from "./ProviderBadge";

interface SeasonData {
  seasonNumber: number;
  watched: boolean;
  watchedAt: string | null;
}

interface MediaDetailProps {
  tmdbId: number;
  mediaType: "movie" | "tv";
  onClose: () => void;
  watchlistId?: number;
  isInWatchlist?: boolean;
  isWatched?: boolean;
  currentRating?: number | null;
  seasons?: SeasonData[];
  onAddToWatchlist?: () => void;
  onToggleWatched?: () => void;
  onSeasonToggle?: (seasons: Record<number, boolean>) => void;
  onRate?: (rating: number) => void;
  onRemove?: () => void;
}

export default function MediaDetail({
  tmdbId,
  mediaType,
  onClose,
  watchlistId,
  isInWatchlist,
  isWatched,
  currentRating,
  seasons,
  onAddToWatchlist,
  onToggleWatched,
  onSeasonToggle,
  onRate,
  onRemove,
}: MediaDetailProps) {
  const [details, setDetails] = useState<MediaDetails | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/details/${mediaType}/${tmdbId}`)
      .then((r) => r.json())
      .then((d) => setDetails(d))
      .finally(() => setLoading(false));
  }, [tmdbId, mediaType]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [handleKeyDown]);

  const formatRuntime = (minutes: number | null) => {
    if (!minutes) return null;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    if (h === 0) return `${m}m`;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  return (
    <div
      className="fixed inset-0 bg-black/80 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-zinc-700 rounded-xl max-w-2xl w-full mx-4 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {loading ? (
          <div className="p-8 text-center text-zinc-400">Loading...</div>
        ) : details ? (
          <>
            {/* Backdrop / Poster header */}
            {details.backdropPath && (
              <div className="relative h-48 bg-zinc-700">
                <Image
                  src={tmdbImageUrl(details.backdropPath, "w1280")}
                  alt=""
                  fill
                  className="object-cover opacity-60"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-zinc-800 to-transparent" />
              </div>
            )}
            <div className="p-5 space-y-4">
              <div className="flex gap-4">
                {/* Poster */}
                <div className="w-28 shrink-0">
                  <div className="aspect-[2/3] relative rounded-lg overflow-hidden bg-zinc-700">
                    <Image
                      src={tmdbImageUrl(details.posterPath)}
                      alt={details.title}
                      fill
                      className="object-cover"
                      unoptimized={!details.posterPath}
                    />
                  </div>
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <h2 className="text-xl font-bold text-white">{details.title}</h2>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-zinc-400">
                    <span className="uppercase font-medium text-xs px-1.5 py-0.5 bg-zinc-700 rounded">
                      {mediaType === "tv" ? "TV" : "Film"}
                    </span>
                    {details.releaseDate && <span>{details.releaseDate.substring(0, 4)}</span>}
                    {details.runtime ? <span>{formatRuntime(details.runtime)}</span> : null}
                    {details.seasonCount && <span>{details.seasonCount} season{details.seasonCount !== 1 ? "s" : ""}</span>}
                    {details.voteAverage > 0 && (
                      <span className="text-yellow-400">
                        {"★"} {details.voteAverage.toFixed(1)}
                      </span>
                    )}
                  </div>

                  {/* Genres */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {details.genres.map((g) => (
                      <span
                        key={g.id}
                        className="text-xs px-2 py-0.5 bg-zinc-700 text-zinc-300 rounded-full"
                      >
                        {g.name}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Overview */}
              {details.overview && (
                <p className="text-sm text-zinc-300 leading-relaxed">{details.overview}</p>
              )}

              {/* Season Progress (TV only) */}
              {isInWatchlist && mediaType === "tv" && seasons && seasons.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-zinc-400">
                      Seasons ({seasons.filter((s) => s.watched).length}/{seasons.length} watched)
                    </h3>
                    {onSeasonToggle && (
                      <button
                        onClick={() => {
                          const allWatched = seasons.every((s) => s.watched);
                          const update: Record<number, boolean> = {};
                          seasons.forEach((s) => { update[s.seasonNumber] = !allWatched; });
                          onSeasonToggle(update);
                        }}
                        className="text-xs text-zinc-500 hover:text-white transition-colors"
                      >
                        {seasons.every((s) => s.watched) ? "Unwatch All" : "Watch All"}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {seasons.map((s) => (
                      <label
                        key={s.seasonNumber}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                          s.watched
                            ? "bg-green-500/10 text-green-400"
                            : "bg-zinc-700 text-zinc-400 hover:bg-zinc-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={s.watched}
                          onChange={() =>
                            onSeasonToggle?.({ [s.seasonNumber]: !s.watched })
                          }
                          className="rounded"
                        />
                        <span className="text-sm">Season {s.seasonNumber}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {/* Streaming Providers */}
              {details.providers && (
                <div className="space-y-2">
                  <h3 className="text-sm font-medium text-zinc-400">Where to Watch</h3>
                  <div className="space-y-1.5">
                    {details.providers.flatrate && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-500 w-14">Stream</span>
                        <div className="flex gap-1.5">
                          {details.providers.flatrate.map((p) => (
                            <ProviderBadge key={p.provider_id} provider={p} />
                          ))}
                        </div>
                      </div>
                    )}
                    {details.providers.rent && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-500 w-14">Rent</span>
                        <div className="flex gap-1.5">
                          {details.providers.rent.map((p) => (
                            <ProviderBadge key={p.provider_id} provider={p} />
                          ))}
                        </div>
                      </div>
                    )}
                    {details.providers.buy && (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-zinc-500 w-14">Buy</span>
                        <div className="flex gap-1.5">
                          {details.providers.buy.map((p) => (
                            <ProviderBadge key={p.provider_id} provider={p} />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Cast */}
              {details.cast.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-zinc-400 mb-2">Cast</h3>
                  <div className="flex gap-3 overflow-x-auto pb-2">
                    {details.cast.slice(0, 10).map((c) => (
                      <div key={c.id} className="shrink-0 w-16 text-center">
                        <div className="w-14 h-14 mx-auto rounded-full bg-zinc-700 overflow-hidden relative">
                          {c.profile_path && (
                            <Image
                              src={tmdbImageUrl(c.profile_path, "w185")}
                              alt={c.name}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          )}
                        </div>
                        <p className="text-[10px] text-zinc-300 mt-1 truncate">{c.name}</p>
                        <p className="text-[10px] text-zinc-500 truncate">{c.character}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Director / Writers */}
              <div className="flex gap-6 text-sm">
                {details.directors.length > 0 && (
                  <div>
                    <span className="text-zinc-500">Director </span>
                    <span className="text-zinc-300">
                      {details.directors.map((d) => d.name).join(", ")}
                    </span>
                  </div>
                )}
                {details.writers.length > 0 && (
                  <div>
                    <span className="text-zinc-500">Writer </span>
                    <span className="text-zinc-300">
                      {details.writers.slice(0, 3).map((w) => w.name).join(", ")}
                    </span>
                  </div>
                )}
              </div>

              {/* Keywords */}
              {details.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {details.keywords.slice(0, 10).map((k) => (
                    <span
                      key={k.id}
                      className="text-[10px] px-2 py-0.5 bg-zinc-700/50 text-zinc-500 rounded-full"
                    >
                      {k.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-2 border-t border-zinc-700">
                {!isInWatchlist && onAddToWatchlist && (
                  <button
                    onClick={onAddToWatchlist}
                    className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
                  >
                    + Add to Watchlist
                  </button>
                )}
                {isInWatchlist && onToggleWatched && (
                  <button
                    onClick={onToggleWatched}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                      isWatched
                        ? "bg-zinc-700 hover:bg-zinc-600 text-white"
                        : "bg-green-600 hover:bg-green-700 text-white"
                    }`}
                  >
                    {isWatched ? "Mark Unwatched" : "Mark Watched"}
                  </button>
                )}
                {isInWatchlist && onRate && (
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => onRate(star)}
                        className={`text-lg transition-colors ${
                          currentRating && currentRating >= star
                            ? "text-yellow-400"
                            : "text-zinc-600 hover:text-yellow-400"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                )}
                {isInWatchlist && onRemove && (
                  <button
                    onClick={onRemove}
                    className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg text-sm transition-colors"
                  >
                    Remove
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="px-3 py-2 bg-zinc-700 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="p-8 text-center text-zinc-400">Failed to load details.</div>
        )}
      </div>
    </div>
  );
}
