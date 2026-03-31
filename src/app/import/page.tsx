"use client";

import { useState, useCallback } from "react";
import Image from "next/image";
import { tmdbImageUrl } from "@/lib/tmdb-client";
import type { TmdbSearchResult } from "@/lib/types";
import Papa from "papaparse";

interface LetterboxdEntry {
  title: string;
  year: string;
  rating?: string;
  watchedDate?: string;
  isWatched: boolean;
}

interface ImportedItem {
  title: string;
  year: string;
  status: string;
}

interface ProgressState {
  current: number;
  total: number;
  title: string;
  batchNum: number;
  totalBatches: number;
  importedSoFar: number;
  unmatchedSoFar: number;
}

const BATCH_SIZE = 20;

function parseLetterboxdCsv(csvText: string): LetterboxdEntry[] {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  // Detect file type from columns present
  const headers = result.meta.fields || [];
  const hasWatchedDate = headers.includes("Watched Date"); // diary.csv
  const hasRating = headers.includes("Rating");            // diary.csv, ratings.csv
  const hasDate = headers.includes("Date");                // all files
  // watched.csv has: Date, Name, Year, Letterboxd URI (no Rating, no Watched Date)
  // watchlist.csv has: Date, Name, Year, Letterboxd URI (same columns)
  // diary.csv has: Date, Name, Year, Letterboxd URI, Rating, Rewatch, Tags, Watched Date
  // ratings.csv has: Date, Name, Year, Letterboxd URI, Rating

  // If file has Watched Date or Rating columns, use those to determine watched status.
  // If it only has Date/Name/Year/URI (watched.csv vs watchlist.csv), we can't
  // distinguish by columns alone — but the file is named watched.csv, so assume watched.
  // Heuristic: if there's no Rating and no Watched Date column, assume all items are watched
  // (watched.csv). The user chose to upload this file, so trust the intent.
  const isWatchedFile = !hasWatchedDate && !hasRating;

  return result.data
    .map((row) => {
      const title = row["Name"] || row["Title"] || "";
      const year = row["Year"] || "";
      const rating = row["Rating"] || undefined;
      const watchedDate = row["Watched Date"] || row["Date"] || undefined;

      let isWatched: boolean;
      if (isWatchedFile) {
        // watched.csv or similar — all rows are watched
        isWatched = true;
      } else {
        // diary.csv or ratings.csv — watched if has a watched date or rating
        isWatched = !!(row["Watched Date"] || row["Rating"]);
      }

      return { title, year, rating, watchedDate, isWatched };
    })
    .filter((e) => e.title);
}

function chunk<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) chunks.push(arr.slice(i, i + size));
  return chunks;
}

export default function ImportPage() {
  const [tab, setTab] = useState<"csv" | "rss">("rss");

  // RSS state
  const [username, setUsername] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncResults, setSyncResults] = useState<{ title: string; status: string }[] | null>(null);

  // CSV import state
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<ProgressState | null>(null);
  const [imported, setImported] = useState<ImportedItem[]>([]);
  const [unmatched, setUnmatched] = useState<LetterboxdEntry[]>([]);
  const [done, setDone] = useState(false);

  // Manual resolution state
  const [searchingIdx, setSearchingIdx] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TmdbSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const handleRssSync = async () => {
    if (!username.trim()) return;
    setSyncing(true);
    setSyncResults(null);
    try {
      const res = await fetch("/api/sync/letterboxd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim() }),
      });
      const data = await res.json();
      setSyncResults(data.error ? [{ title: "Error", status: data.error }] : data.results);
    } finally {
      setSyncing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setProcessing(true);
    setImported([]);
    setUnmatched([]);
    setDone(false);
    setProgress(null);

    const text = await file.text();
    const entries = parseLetterboxdCsv(text);
    const batches = chunk(entries, BATCH_SIZE);
    const totalBatches = batches.length;
    let totalImported: ImportedItem[] = [];
    let totalUnmatched: LetterboxdEntry[] = [];

    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      const batchStart = b * BATCH_SIZE;

      setProgress({
        current: batchStart + 1,
        total: entries.length,
        title: batch[0].title,
        batchNum: b + 1,
        totalBatches,
        importedSoFar: totalImported.length,
        unmatchedSoFar: totalUnmatched.length,
      });

      try {
        const res = await fetch("/api/import/letterboxd", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "match-and-import", entries: batch }),
        });
        const data = await res.json();

        totalImported = [...totalImported, ...data.imported];
        totalUnmatched = [...totalUnmatched, ...data.unmatched];

        // Update state after each batch so user sees incremental progress
        setImported([...totalImported]);
        setUnmatched([...totalUnmatched]);
      } catch {
        // If a batch fails entirely, add all entries as unmatched
        totalUnmatched = [...totalUnmatched, ...batch];
        setUnmatched([...totalUnmatched]);
      }

      setProgress({
        current: Math.min(batchStart + BATCH_SIZE, entries.length),
        total: entries.length,
        title: batch[batch.length - 1].title,
        batchNum: b + 1,
        totalBatches,
        importedSoFar: totalImported.length,
        unmatchedSoFar: totalUnmatched.length,
      });
    }

    setProgress(null);
    setProcessing(false);
    setDone(true);
  };

  // Manual resolution: search TMDB for an unmatched item
  const handleManualSearch = useCallback(async (query: string) => {
    if (!query.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      setSearchResults(data.results?.slice(0, 8) || []);
    } finally {
      setSearching(false);
    }
  }, []);

  const handleManualSelect = async (tmdbId: number, mediaType: string) => {
    if (searchingIdx === null) return;
    const entry = unmatched[searchingIdx];

    const res = await fetch("/api/import/letterboxd", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "manual-add",
        tmdbId,
        mediaType,
        original: entry,
      }),
    });
    const data = await res.json();

    // Remove from unmatched, add to imported
    setImported((prev) => [...prev, { title: data.title, year: entry.year, status: data.status }]);
    setUnmatched((prev) => prev.filter((_, i) => i !== searchingIdx));
    setSearchingIdx(null);
    setSearchQuery("");
    setSearchResults([]);
  };

  const handleDismissUnmatched = (idx: number) => {
    setUnmatched((prev) => prev.filter((_, i) => i !== idx));
  };

  const importedCount = imported.filter((i) => i.status === "imported").length;
  const dupCount = imported.filter((i) => i.status === "duplicate").length;

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <h1 className="text-2xl font-bold text-white">Letterboxd Integration</h1>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-700 pb-2">
        <button
          onClick={() => setTab("rss")}
          className={`px-4 py-2 rounded-t-lg text-sm font-medium ${
            tab === "rss" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          RSS Sync
        </button>
        <button
          onClick={() => setTab("csv")}
          className={`px-4 py-2 rounded-t-lg text-sm font-medium ${
            tab === "csv" ? "bg-zinc-800 text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          CSV Import
        </button>
        <a
          href="/api/export/letterboxd"
          className="ml-auto px-4 py-2 text-sm text-zinc-400 hover:text-white"
        >
          Export CSV
        </a>
      </div>

      {/* RSS Sync */}
      {tab === "rss" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            Enter your Letterboxd username to sync your recent watched films via RSS feed.
            This imports your last 50 diary entries.
          </p>
          <div className="flex gap-3">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Your Letterboxd username"
              className="flex-1 bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-white placeholder-zinc-500"
              onKeyDown={(e) => e.key === "Enter" && handleRssSync()}
            />
            <button
              onClick={handleRssSync}
              disabled={syncing || !username.trim()}
              className="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-zinc-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              {syncing ? "Syncing..." : "Sync Now"}
            </button>
          </div>
          {syncResults && (
            <div className="bg-zinc-800 rounded-lg p-4 space-y-2">
              <h3 className="text-sm font-medium text-zinc-300">Sync Results</h3>
              {syncResults.map((r, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-zinc-300">{r.title}</span>
                  <span className={r.status === "imported" ? "text-green-400" : r.status === "updated" ? "text-blue-400" : r.status === "skipped" ? "text-zinc-500" : "text-red-400"}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* CSV Import */}
      {tab === "csv" && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">
            Upload your Letterboxd CSV. Items are matched and imported in batches of {BATCH_SIZE}.
            Unmatched items can be resolved manually after.
          </p>

          <label className="block">
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              disabled={processing}
              className="block w-full text-sm text-zinc-400 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-zinc-800 file:text-white hover:file:bg-zinc-700 disabled:opacity-50"
            />
          </label>

          {/* Progress */}
          {progress && (
            <div className="bg-zinc-800 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">
                  Importing: <span className="text-white font-medium">{progress.title}</span>
                </span>
                <span className="text-zinc-400">
                  {progress.current} / {progress.total}
                </span>
              </div>
              <div className="w-full bg-zinc-800 rounded-full h-2">
                <div
                  className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-zinc-500">
                <span>Batch {progress.batchNum} of {progress.totalBatches}</span>
                <span>
                  <span className="text-green-400">{progress.importedSoFar} imported</span>
                  {progress.unmatchedSoFar > 0 && (
                    <span className="text-yellow-400 ml-2">{progress.unmatchedSoFar} unmatched</span>
                  )}
                </span>
              </div>
            </div>
          )}

          {/* Summary after completion */}
          {done && (
            <div className="bg-zinc-800 rounded-lg p-4 space-y-1">
              <h3 className="text-sm font-medium text-white">Import Complete</h3>
              <div className="flex gap-4 text-sm">
                <span className="text-green-400">{importedCount} imported</span>
                {dupCount > 0 && <span className="text-zinc-500">{dupCount} duplicates</span>}
                {unmatched.length > 0 && (
                  <span className="text-yellow-400">{unmatched.length} unmatched</span>
                )}
              </div>
            </div>
          )}

          {/* Unmatched items — manual resolution */}
          {unmatched.length > 0 && !processing && (
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-zinc-300">
                Unmatched Items ({unmatched.length}) — click Search to find manually
              </h3>
              <div className="bg-zinc-800 rounded-lg overflow-hidden max-h-[50vh] overflow-y-auto">
                {unmatched.map((entry, idx) => (
                  <div key={`${entry.title}-${idx}`} className="border-b border-zinc-700/50 px-4 py-3">
                    {searchingIdx === idx ? (
                      // Manual search mode for this item
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-white font-medium">
                            Finding: {entry.title} ({entry.year})
                          </span>
                          <button
                            onClick={() => { setSearchingIdx(null); setSearchResults([]); setSearchQuery(""); }}
                            className="text-xs text-zinc-500 hover:text-white"
                          >
                            Cancel
                          </button>
                        </div>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => e.key === "Enter" && handleManualSearch(searchQuery)}
                            placeholder="Search TMDB..."
                            className="flex-1 bg-zinc-800 border border-zinc-700 rounded px-3 py-1.5 text-sm text-white placeholder-zinc-500"
                            autoFocus
                          />
                          <button
                            onClick={() => handleManualSearch(searchQuery)}
                            disabled={searching}
                            className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-sm"
                          >
                            {searching ? "..." : "Search"}
                          </button>
                        </div>
                        {searchResults.length > 0 && (
                          <div className="space-y-1">
                            {searchResults.map((r) => (
                              <button
                                key={`${r.media_type}-${r.id}`}
                                onClick={() => handleManualSelect(r.id, r.media_type)}
                                className="w-full flex items-center gap-3 p-2 rounded hover:bg-zinc-700 transition-colors text-left"
                              >
                                <div className="w-8 h-12 relative rounded overflow-hidden bg-zinc-800 shrink-0">
                                  {r.poster_path && (
                                    <Image
                                      src={tmdbImageUrl(r.poster_path, "w92")}
                                      alt=""
                                      fill
                                      className="object-cover"
                                      unoptimized
                                    />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <span className="text-sm text-white">
                                    {r.title || r.name}
                                  </span>
                                  <span className="text-xs text-zinc-500 ml-1">
                                    ({(r.release_date || r.first_air_date || "").substring(0, 4)})
                                  </span>
                                  <span className="text-[10px] uppercase ml-2 px-1 py-0.5 bg-zinc-700 rounded text-zinc-400">
                                    {r.media_type === "tv" ? "TV" : "Film"}
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      // Normal unmatched row
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-zinc-300">
                          {entry.title} <span className="text-zinc-500">({entry.year})</span>
                        </span>
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setSearchingIdx(idx); setSearchQuery(entry.title); handleManualSearch(entry.title); }}
                            className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-xs transition-colors"
                          >
                            Search
                          </button>
                          <button
                            onClick={() => handleDismissUnmatched(idx)}
                            className="px-2 py-1 text-zinc-600 hover:text-zinc-400 text-xs"
                            title="Dismiss"
                          >
                            &times;
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
