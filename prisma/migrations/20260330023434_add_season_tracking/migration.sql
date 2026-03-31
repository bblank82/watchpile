-- CreateTable
CREATE TABLE "WatchlistSeason" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "watchlistItemId" INTEGER NOT NULL,
    "seasonNumber" INTEGER NOT NULL,
    "watched" BOOLEAN NOT NULL DEFAULT false,
    "watchedAt" DATETIME,
    CONSTRAINT "WatchlistSeason_watchlistItemId_fkey" FOREIGN KEY ("watchlistItemId") REFERENCES "WatchlistItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "WatchlistSeason_watchlistItemId_idx" ON "WatchlistSeason"("watchlistItemId");

-- CreateIndex
CREATE UNIQUE INDEX "WatchlistSeason_watchlistItemId_seasonNumber_key" ON "WatchlistSeason"("watchlistItemId", "seasonNumber");
