"use client";

import Image from "next/image";
import { tmdbImageUrl } from "@/lib/tmdb-client";

interface MediaCardProps {
  tmdbId: number;
  mediaType: string;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  runtime: number | null;
  watched?: boolean;
  userRating?: number | null;
  genres?: { genre: { id: number; name: string } }[];
  seasons?: { seasonNumber: number; watched: boolean }[];
  compact?: boolean;
  onClick?: () => void;
  onToggleWatched?: () => void;
}

function formatRuntime(minutes: number | null): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function MediaCard({
  mediaType,
  title,
  posterPath,
  releaseDate,
  runtime,
  watched,
  userRating,
  genres,
  seasons,
  compact,
  onClick,
  onToggleWatched,
}: MediaCardProps) {
  const year = releaseDate?.substring(0, 4);
  const watchedSeasons = seasons?.filter((s) => s.watched).length ?? 0;
  const totalSeasons = seasons?.length ?? 0;
  const hasSeasonProgress = totalSeasons > 0 && watchedSeasons > 0 && watchedSeasons < totalSeasons;

  if (compact) {
    return (
      <div
        className="group relative bg-zinc-800 rounded overflow-hidden cursor-pointer hover:ring-2 hover:ring-indigo-500 transition-all"
        onClick={onClick}
        title={`${title} (${year || ""})`}
      >
        <div className="aspect-[2/3] relative bg-zinc-700">
          <Image
            src={tmdbImageUrl(posterPath, "w185")}
            alt={title}
            fill
            className="object-cover"
            sizes="(max-width: 640px) 33vw, (max-width: 1024px) 16vw, 10vw"
            unoptimized={!posterPath}
          />
          {watched && (
            <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-green-500 flex items-center justify-center text-white text-[8px]">
              &#10003;
            </span>
          )}
          {/* Season progress bar */}
          {hasSeasonProgress && (
            <div className="absolute bottom-0 inset-x-0 h-1 bg-zinc-700">
              <div
                className="h-full bg-indigo-500"
                style={{ width: `${(watchedSeasons / totalSeasons) * 100}%` }}
              />
            </div>
          )}
          {/* Title overlay on hover */}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <p className="text-[10px] text-white truncate leading-tight">{title}</p>
            {year && <p className="text-[9px] text-zinc-400">{year}</p>}
            {totalSeasons > 0 && (
              <p className="text-[9px] text-indigo-400">{watchedSeasons}/{totalSeasons} seasons</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="group relative bg-zinc-800 rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-indigo-500 transition-all"
      onClick={onClick}
    >
      <div className="aspect-[2/3] relative bg-zinc-700">
        <Image
          src={tmdbImageUrl(posterPath)}
          alt={title}
          fill
          className="object-cover"
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
          unoptimized={!posterPath}
        />
        {/* Type badge */}
        <span className="absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-bold uppercase rounded bg-black/70 text-white">
          {mediaType === "tv" ? "TV" : "Film"}
        </span>
        {/* Watched indicator */}
        {watched && (
          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white text-xs">
            &#10003;
          </span>
        )}
        {/* Watch toggle button on hover */}
        {onToggleWatched && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatched();
            }}
            className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center hover:bg-black/90"
            title={watched ? "Mark unwatched" : "Mark watched"}
          >
            {watched ? "↩" : "👁"}
          </button>
        )}
      </div>
      <div className="p-2.5">
        <h3 className="text-sm font-medium text-white truncate">{title}</h3>
        <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
          {year && <span>{year}</span>}
          {runtime ? <span>{formatRuntime(runtime)}</span> : null}
          {userRating && <span className="text-yellow-400">{"★".repeat(Math.round(userRating))}</span>}
        </div>
        {totalSeasons > 0 && (
          <div className="flex items-center gap-1.5 mt-1">
            <div className="flex-1 h-1 bg-zinc-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-indigo-500 rounded-full"
                style={{ width: `${(watchedSeasons / totalSeasons) * 100}%` }}
              />
            </div>
            <span className="text-[10px] text-zinc-500">{watchedSeasons}/{totalSeasons}</span>
          </div>
        )}
        {genres && genres.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {genres.slice(0, 3).map((g) => (
              <span
                key={g.genre.id}
                className="text-[10px] px-1.5 py-0.5 bg-zinc-700 text-zinc-400 rounded"
              >
                {g.genre.name}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
