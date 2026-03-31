"use client";

import Image from "next/image";
import { tmdbImageUrl } from "@/lib/tmdb-client";
import type { TmdbWatchProvider } from "@/lib/types";

export default function ProviderBadge({ provider }: { provider: TmdbWatchProvider }) {
  return (
    <div className="relative group/badge" title={provider.provider_name}>
      <div className="w-8 h-8 rounded-md overflow-hidden bg-zinc-800 relative">
        <Image
          src={tmdbImageUrl(provider.logo_path, "w92")}
          alt={provider.provider_name}
          fill
          className="object-cover"
          unoptimized
        />
      </div>
      <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-zinc-700 text-white text-[10px] rounded whitespace-nowrap opacity-0 group-hover/badge:opacity-100 transition-opacity pointer-events-none">
        {provider.provider_name}
      </div>
    </div>
  );
}
