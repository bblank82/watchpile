"use client";

import { useEffect, useState } from "react";

interface FilterBarProps {
  onFilterChange: (filters: FilterState) => void;
  currentFilters: FilterState;
}

export interface FilterState {
  mediaType: string;
  genre: string;
  person: string;
  keyword: string;
  sort: string;
  order: string;
}

export const defaultFilters: FilterState = {
  mediaType: "",
  genre: "",
  person: "",
  keyword: "",
  sort: "addedAt",
  order: "desc",
};

export default function FilterBar({ onFilterChange, currentFilters }: FilterBarProps) {
  const [genres, setGenres] = useState<{ id: number; name: string }[]>([]);
  const [personInput, setPersonInput] = useState(currentFilters.person);
  const [keywordInput, setKeywordInput] = useState(currentFilters.keyword);

  useEffect(() => {
    fetch("/api/genres")
      .then((r) => r.json())
      .then(setGenres);
  }, []);

  const update = (key: string, value: string) => {
    onFilterChange({ ...currentFilters, [key]: value });
  };

  return (
    <div className="flex flex-wrap gap-3 items-center">
      {/* Type filter */}
      <select
        value={currentFilters.mediaType}
        onChange={(e) => update("mediaType", e.target.value)}
        className="bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-1.5 text-sm text-white"
      >
        <option value="">All Types</option>
        <option value="movie">Movies</option>
        <option value="tv">TV Shows</option>
      </select>

      {/* Genre filter */}
      <select
        value={currentFilters.genre}
        onChange={(e) => update("genre", e.target.value)}
        className="bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-1.5 text-sm text-white"
      >
        <option value="">All Genres</option>
        {genres.map((g) => (
          <option key={g.id} value={g.id}>
            {g.name}
          </option>
        ))}
      </select>

      {/* Person search */}
      <input
        type="text"
        value={personInput}
        onChange={(e) => setPersonInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") update("person", personInput);
        }}
        onBlur={() => update("person", personInput)}
        placeholder="Actor/Director..."
        className="bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-zinc-500 w-36"
      />

      {/* Keyword search */}
      <input
        type="text"
        value={keywordInput}
        onChange={(e) => setKeywordInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") update("keyword", keywordInput);
        }}
        onBlur={() => update("keyword", keywordInput)}
        placeholder="Keyword..."
        className="bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-1.5 text-sm text-white placeholder-zinc-500 w-32"
      />

      <div className="ml-auto flex gap-2 items-center">
        {/* Sort */}
        <select
          value={currentFilters.sort}
          onChange={(e) => update("sort", e.target.value)}
          className="bg-zinc-800 border border-zinc-600 rounded-lg px-3 py-1.5 text-sm text-white"
        >
          <option value="addedAt">Date Added</option>
          <option value="title">Title</option>
          <option value="releaseDate">Release Date</option>
          <option value="runtime">Runtime</option>
          <option value="voteAverage">TMDB Rating</option>
          <option value="userRating">My Rating</option>
        </select>

        {/* Order toggle */}
        <button
          onClick={() => update("order", currentFilters.order === "asc" ? "desc" : "asc")}
          className="bg-zinc-800 border border-zinc-600 rounded-lg px-2 py-1.5 text-sm text-white hover:bg-zinc-700"
          title={currentFilters.order === "asc" ? "Ascending" : "Descending"}
        >
          {currentFilters.order === "asc" ? "↑" : "↓"}
        </button>
      </div>
    </div>
  );
}
