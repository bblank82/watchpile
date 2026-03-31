"use client";

import { useState, useCallback, useEffect } from "react";
import Image from "next/image";
import SearchBar from "@/components/SearchBar";
import MediaCard from "@/components/MediaCard";
import MediaGrid from "@/components/MediaGrid";
import { MediaGridSkeleton } from "@/components/MediaGrid";
import MediaDetail from "@/components/MediaDetail";
import { tmdbImageUrl } from "@/lib/tmdb-client";
import type { TmdbSearchResult } from "@/lib/types";

interface BulkMatch {
  original: string;
  match: {
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath: string | null;
    releaseDate: string | null;
  } | null;
  accepted: boolean;
}

interface BulkProgress {
  current: number;
  total: number;
  title: string;
  phase: "matching" | "adding";
}

async function readStream(
  response: Response,
  onEvent: (data: Record<string, unknown>) => void
) {
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith("data: ")) {
        try {
          onEvent(JSON.parse(trimmed.slice(6)));
        } catch {
          // skip
        }
      }
    }
  }
}

export default function SearchPage() {
  const [tab, setTab] = useState<"search" | "bulk">("search");

  // Search state
  const [results, setResults] = useState<TmdbSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{
    tmdbId: number;
    mediaType: "movie" | "tv";
  } | null>(null);
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
  const [addStatus, setAddStatus] = useState<string | null>(null);

  // Load existing watchlist IDs so we know what's already added
  useEffect(() => {
    fetch("/api/watchlist")
      .then((r) => r.json())
      .then((items: { tmdbId: number; mediaType: string }[]) => {
        setAddedIds(new Set(items.map((i) => `${i.mediaType}-${i.tmdbId}`)));
      });
  }, []);

  // Bulk state
  const [bulkText, setBulkText] = useState("");
  const [bulkMatches, setBulkMatches] = useState<BulkMatch[] | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkResults, setBulkResults] = useState<{ title: string; status: string }[] | null>(null);
  const [bulkAdding, setBulkAdding] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<BulkProgress | null>(null);

  const handleSearch = useCallback(async (query: string) => {
    if (!query) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      setResults(data.results || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleAdd = async () => {
    if (!selectedItem) return;
    setAddStatus("Adding...");
    const res = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selectedItem),
    });
    if (res.ok) {
      setAddedIds((prev) => new Set(prev).add(`${selectedItem.mediaType}-${selectedItem.tmdbId}`));
      setAddStatus("Added!");
    } else if (res.status === 409) {
      setAddedIds((prev) => new Set(prev).add(`${selectedItem.mediaType}-${selectedItem.tmdbId}`));
      setAddStatus("Already in watchlist");
    } else {
      setAddStatus("Error adding");
    }
    setTimeout(() => setAddStatus(null), 2000);
  };

  const handleBulkMatch = async () => {
    if (!bulkText.trim()) return;
    setBulkLoading(true);
    setBulkMatches(null);
    setBulkResults(null);
    setBulkProgress(null);
    try {
      const res = await fetch("/api/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titles: bulkText }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream")) {
        await readStream(res, (data) => {
          if (data.type === "progress") {
            setBulkProgress({
              current: data.current as number,
              total: data.total as number,
              title: data.title as string,
              phase: "matching",
            });
          } else if (data.type === "done") {
            setBulkMatches(data.matches as BulkMatch[]);
            setBulkProgress(null);
          }
        });
      } else {
        const data = await res.json();
        setBulkMatches(data.matches);
      }
    } finally {
      setBulkLoading(false);
    }
  };

  const toggleBulkMatch = (idx: number) => {
    if (!bulkMatches) return;
    const updated = [...bulkMatches];
    updated[idx] = { ...updated[idx], accepted: !updated[idx].accepted };
    setBulkMatches(updated);
  };

  const handleBulkConfirm = async () => {
    if (!bulkMatches) return;
    setBulkAdding(true);
    setBulkProgress(null);
    try {
      const res = await fetch("/api/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true, matches: bulkMatches }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream")) {
        await readStream(res, (data) => {
          if (data.type === "progress") {
            setBulkProgress({
              current: data.current as number,
              total: data.total as number,
              title: data.title as string,
              phase: "adding",
            });
          } else if (data.type === "done") {
            setBulkResults(data.results as { title: string; status: string }[]);
            setBulkMatches(null);
            setBulkText("");
            setBulkProgress(null);
          }
        });
      } else {
        const data = await res.json();
        setBulkResults(data.results);
        setBulkMatches(null);
        setBulkText("");
      }
    } finally {
      setBulkAdding(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setTab("search")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === "search" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          Search
        </button>
        <button
          onClick={() => setTab("bulk")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            tab === "bulk" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          Bulk Add
        </button>
      </div>

      {/* Search Tab */}
      {tab === "search" && (
        <>
          <SearchBar onSearch={handleSearch} />

          {loading && <MediaGridSkeleton />}

          {!loading && results.length > 0 && (
            <MediaGrid>
              {results.map((r) => {
                const title = r.title || r.name || "Unknown";
                const date = r.release_date || r.first_air_date || null;
                const key = `${r.media_type}-${r.id}`;
                return (
                  <MediaCard
                    key={key}
                    tmdbId={r.id}
                    mediaType={r.media_type}
                    title={title}
                    posterPath={r.poster_path}
                    releaseDate={date}
                    runtime={null}
                    onClick={() =>
                      setSelectedItem({ tmdbId: r.id, mediaType: r.media_type })
                    }
                  />
                );
              })}
            </MediaGrid>
          )}

          {!loading && results.length === 0 && (
            <div className="text-center text-zinc-500 py-20">
              Search for movies and TV shows to add to your watchlist.
            </div>
          )}

          {selectedItem && (
            <MediaDetail
              tmdbId={selectedItem.tmdbId}
              mediaType={selectedItem.mediaType}
              onClose={() => setSelectedItem(null)}
              isInWatchlist={addedIds.has(
                `${selectedItem.mediaType}-${selectedItem.tmdbId}`
              )}
              onAddToWatchlist={handleAdd}
            />
          )}
        </>
      )}

      {/* Bulk Add Tab */}
      {tab === "bulk" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            Paste a list of movie or TV show titles, one per line. Optionally include the year
            (e.g. &quot;The Bear 2022&quot; or &quot;The Bear (2022)&quot;).
          </p>

          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={`The Bear (2022)\nSeverance\nThe White Lotus\nDune (2021)\nEverything Everywhere All at Once`}
            rows={10}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-3 text-white placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-mono text-sm"
          />

          <div className="flex gap-3">
            <button
              onClick={handleBulkMatch}
              disabled={bulkLoading || !bulkText.trim()}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg text-sm font-medium transition-colors"
            >
              {bulkLoading ? "Matching..." : "Match Titles"}
            </button>
            {bulkText && !bulkLoading && (
              <span className="text-sm text-zinc-500 self-center">
                {bulkText.split("\n").filter((l) => l.trim()).length} titles
              </span>
            )}
          </div>

          {/* Progress bar */}
          {bulkProgress && (
            <div className="bg-zinc-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">
                  {bulkProgress.phase === "matching" ? "Matching" : "Adding"}:{" "}
                  <span className="text-white font-medium">{bulkProgress.title}</span>
                </span>
                <span className="text-zinc-400">
                  {bulkProgress.current} / {bulkProgress.total}
                </span>
              </div>
              <div className="w-full bg-zinc-800 rounded-full h-2">
                <div
                  className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                  style={{
                    width: `${(bulkProgress.current / bulkProgress.total) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-zinc-500">
                ~{Math.ceil((bulkProgress.total - bulkProgress.current) * 0.3)}s remaining
              </p>
            </div>
          )}

          {/* Match preview table */}
          {bulkMatches && !bulkProgress && (
            <div className="space-y-4">
              <div className="bg-zinc-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-zinc-700 text-zinc-400">
                      <th className="px-3 py-2 text-left w-10">Add</th>
                      <th className="px-3 py-2 text-left">Your Title</th>
                      <th className="px-3 py-2 text-left">TMDB Match</th>
                      <th className="px-3 py-2 text-left w-16">Type</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkMatches.map((m, i) => (
                      <tr key={i} className="border-b border-zinc-700/50 hover:bg-zinc-800/30">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={m.accepted}
                            onChange={() => toggleBulkMatch(i)}
                            disabled={!m.match}
                            className="rounded"
                          />
                        </td>
                        <td className="px-3 py-2 text-zinc-300">{m.original}</td>
                        <td className="px-3 py-2">
                          {m.match ? (
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-12 relative rounded overflow-hidden bg-zinc-800 shrink-0">
                                <Image
                                  src={tmdbImageUrl(m.match.posterPath, "w92")}
                                  alt=""
                                  fill
                                  className="object-cover"
                                  unoptimized
                                />
                              </div>
                              <div>
                                <span className="text-zinc-300">{m.match.title}</span>
                                {m.match.releaseDate && (
                                  <span className="text-zinc-500 ml-1">
                                    ({m.match.releaseDate.substring(0, 4)})
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="text-red-400/70">No match found</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {m.match && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400">
                              {m.match.mediaType === "tv" ? "TV" : "Film"}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleBulkConfirm}
                  disabled={bulkAdding || bulkMatches.filter((m) => m.accepted).length === 0}
                  className="px-6 py-2 bg-green-600 hover:bg-green-700 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg text-sm font-medium transition-colors"
                >
                  {bulkAdding
                    ? "Adding..."
                    : `Add ${bulkMatches.filter((m) => m.accepted).length} to Watchlist`}
                </button>
                <button
                  onClick={() => setBulkMatches(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-sm transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Results after adding */}
          {bulkResults && (
            <div className="bg-zinc-800 rounded-lg p-4 space-y-2">
              <h3 className="text-sm font-medium text-zinc-300">
                Added {bulkResults.filter((r) => r.status === "added").length} of{" "}
                {bulkResults.length} titles
              </h3>
              {bulkResults.map((r, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-zinc-300">{r.title}</span>
                  <span
                    className={
                      r.status === "added"
                        ? "text-green-400"
                        : r.status === "duplicate"
                        ? "text-zinc-500"
                        : "text-red-400"
                    }
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
