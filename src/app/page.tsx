"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import MediaCard from "@/components/MediaCard";
import MediaGrid from "@/components/MediaGrid";
import { MediaGridSkeleton } from "@/components/MediaGrid";
import MediaDetail from "@/components/MediaDetail";
import FilterBar, { defaultFilters } from "@/components/FilterBar";
import { tmdbImageUrl } from "@/lib/tmdb-client";
import { usePersistedState } from "@/lib/use-persisted-state";
import type { FilterState } from "@/components/FilterBar";
import type { WatchlistItemWithRelations } from "@/lib/types";

function formatRuntime(minutes: number | null): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function WatchlistPage() {
  const [items, setItems] = useState<WatchlistItemWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = usePersistedState<"grid" | "compact" | "list">("watchlist-viewMode", "grid");
  const [persistedSort, setPersistedSort] = usePersistedState("watchlist-sort", "addedAt");
  const [persistedOrder, setPersistedOrder] = usePersistedState("watchlist-order", "desc");
  const [filters, setFilters] = useState<FilterState>({ ...defaultFilters, sort: persistedSort, order: persistedOrder });
  const [selectedItem, setSelectedItem] = useState<WatchlistItemWithRelations | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const fetchItems = useCallback(async (f: FilterState) => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("watched", "false");
    if (f.mediaType) params.set("mediaType", f.mediaType);
    if (f.genre) params.set("genre", f.genre);
    if (f.person) params.set("person", f.person);
    if (f.keyword) params.set("keyword", f.keyword);
    if (f.sort) params.set("sort", f.sort);
    if (f.order) params.set("order", f.order);

    try {
      const res = await fetch(`/api/watchlist?${params}`);
      const data = await res.json();
      setItems(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems(filters);
  }, [filters, fetchItems]);

  const handleToggleWatched = async (item: WatchlistItemWithRelations) => {
    await fetch(`/api/watchlist/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ watched: !item.watched }),
    });
    fetchItems(filters);
  };

  const handleRate = async (rating: number) => {
    if (!selectedItem) return;
    await fetch(`/api/watchlist/${selectedItem.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userRating: rating }),
    });
    fetchItems(filters);
  };

  const handleRemove = async () => {
    if (!selectedItem) return;
    await fetch(`/api/watchlist/${selectedItem.id}`, { method: "DELETE" });
    setSelectedItem(null);
    fetchItems(filters);
  };

  const handleSeasonToggle = async (seasons: Record<number, boolean>) => {
    if (!selectedItem) return;
    const res = await fetch(`/api/watchlist/${selectedItem.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seasons }),
    });
    const updated = await res.json();
    setSelectedItem(updated);
    fetchItems(filters);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.size === 0) return;
    setDeleting(true);
    try {
      await fetch("/api/watchlist", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds) }),
      });
      setSelectedIds(new Set());
      fetchItems(filters);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-white">My Watchlist</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-zinc-400">{items.length} titles</span>
          <div className="flex bg-zinc-800 rounded-lg border border-zinc-700 overflow-hidden">
            {(["grid", "compact", "list"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => { setViewMode(mode); if (mode !== "list") setSelectedIds(new Set()); }}
                className={`px-2.5 py-1.5 text-xs capitalize ${viewMode === mode ? "bg-zinc-700 text-white" : "text-zinc-400 hover:text-white"}`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      <FilterBar currentFilters={filters} onFilterChange={(f) => {
        setFilters(f);
        if (f.sort !== filters.sort) setPersistedSort(f.sort);
        if (f.order !== filters.order) setPersistedOrder(f.order);
      }} />

      {/* Bulk actions bar */}
      {viewMode === "list" && items.length > 0 && (
        <div className="flex items-center gap-3 text-sm">
          <label className="flex items-center gap-2 text-zinc-400 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size === items.length && items.length > 0}
              onChange={selectAll}
              className="rounded"
            />
            Select all
          </label>
          {selectedIds.size > 0 && (
            <>
              <span className="text-zinc-500">{selectedIds.size} selected</span>
              <button
                onClick={handleBulkDelete}
                disabled={deleting}
                className="px-3 py-1 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded text-xs font-medium transition-colors"
              >
                {deleting ? "Removing..." : `Remove ${selectedIds.size}`}
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="px-3 py-1 text-zinc-500 hover:text-zinc-300 text-xs"
              >
                Clear selection
              </button>
            </>
          )}
        </div>
      )}

      {loading && <MediaGridSkeleton compact={viewMode === "compact"} />}

      {/* Grid / Compact view */}
      {!loading && items.length > 0 && (viewMode === "grid" || viewMode === "compact") && (
        <MediaGrid compact={viewMode === "compact"}>
          {items.map((item) => (
            <MediaCard
              key={item.id}
              tmdbId={item.tmdbId}
              mediaType={item.mediaType}
              title={item.title}
              posterPath={item.posterPath}
              releaseDate={item.releaseDate}
              runtime={item.runtime}
              watched={item.watched}
              userRating={item.userRating}
              genres={item.genres}
              seasons={item.seasons}
              compact={viewMode === "compact"}
              onClick={() => setSelectedItem(item)}
              onToggleWatched={viewMode === "grid" ? () => handleToggleWatched(item) : undefined}
            />
          ))}
        </MediaGrid>
      )}

      {/* List view */}
      {!loading && items.length > 0 && viewMode === "list" && (
        <div className="bg-zinc-800 rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-zinc-700 text-zinc-400 text-left">
                <th className="px-3 py-2 w-10"></th>
                <th className="px-3 py-2 w-14"></th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2 w-16">Type</th>
                <th className="px-3 py-2 w-16">Year</th>
                <th className="px-3 py-2 w-20">Runtime</th>
                <th className="px-3 py-2 w-20">Seasons</th>
                <th className="px-3 py-2">Genres</th>
                <th className="px-3 py-2 w-20">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className={`border-b border-zinc-700/50 hover:bg-zinc-800/30 transition-colors ${
                    selectedIds.has(item.id) ? "bg-zinc-800/50" : ""
                  }`}
                >
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(item.id)}
                      onChange={() => toggleSelect(item.id)}
                      className="rounded"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <div className="w-8 h-12 relative rounded overflow-hidden bg-zinc-800">
                      <Image
                        src={tmdbImageUrl(item.posterPath, "w92")}
                        alt=""
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      onClick={() => setSelectedItem(item)}
                      className="text-white hover:text-blue-400 text-left transition-colors"
                    >
                      {item.title}
                    </button>
                  </td>
                  <td className="px-3 py-2">
                    <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                      {item.mediaType === "tv" ? "TV" : "Film"}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-zinc-400">
                    {item.releaseDate?.substring(0, 4)}
                  </td>
                  <td className="px-3 py-2 text-zinc-400">
                    {formatRuntime(item.runtime)}
                  </td>
                  <td className="px-3 py-2 text-zinc-400 text-xs">
                    {item.seasons && item.seasons.length > 0
                      ? `${item.seasons.filter((s: { watched: boolean }) => s.watched).length}/${item.seasons.length}`
                      : item.mediaType === "tv" ? "—" : ""}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {item.genres.slice(0, 2).map((g) => (
                        <span
                          key={g.genre.id}
                          className="text-[10px] px-1.5 py-0.5 bg-zinc-800 text-zinc-500 rounded"
                        >
                          {g.genre.name}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleToggleWatched(item)}
                        className="px-2 py-1 text-[10px] bg-zinc-800 hover:bg-zinc-700 text-zinc-400 rounded transition-colors"
                        title="Mark watched"
                      >
                        Watched
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="text-center text-zinc-500 py-20">
          Your watchlist is empty. Go to Search to add movies and shows.
        </div>
      )}

      {selectedItem && (
        <MediaDetail
          tmdbId={selectedItem.tmdbId}
          mediaType={selectedItem.mediaType as "movie" | "tv"}
          onClose={() => setSelectedItem(null)}
          watchlistId={selectedItem.id}
          isInWatchlist={true}
          isWatched={selectedItem.watched}
          currentRating={selectedItem.userRating}
          seasons={selectedItem.seasons}
          onToggleWatched={() => handleToggleWatched(selectedItem)}
          onSeasonToggle={handleSeasonToggle}
          onRate={handleRate}
          onRemove={handleRemove}
        />
      )}
    </div>
  );
}
