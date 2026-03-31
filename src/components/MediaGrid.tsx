"use client";

export default function MediaGrid({
  children,
  compact = false,
}: {
  children: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2"
          : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
      }
    >
      {children}
    </div>
  );
}

export function MediaGridSkeleton({
  count = 10,
  compact = false,
}: {
  count?: number;
  compact?: boolean;
}) {
  return (
    <div
      className={
        compact
          ? "grid grid-cols-3 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2"
          : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4"
      }
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-zinc-800 rounded-lg overflow-hidden animate-pulse">
          <div className="aspect-[2/3] bg-zinc-700" />
          {!compact && (
            <div className="p-2.5 space-y-2">
              <div className="h-4 bg-zinc-700 rounded w-3/4" />
              <div className="h-3 bg-zinc-700 rounded w-1/2" />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
