-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "image" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_WatchlistItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tmdbId" INTEGER NOT NULL,
    "mediaType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "posterPath" TEXT,
    "releaseDate" TEXT,
    "overview" TEXT,
    "runtime" INTEGER,
    "seasonCount" INTEGER,
    "voteAverage" REAL,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "watched" BOOLEAN NOT NULL DEFAULT false,
    "watchedAt" DATETIME,
    "userRating" REAL,
    "userNotes" TEXT,
    "userId" TEXT,
    CONSTRAINT "WatchlistItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_WatchlistItem" ("addedAt", "id", "mediaType", "overview", "posterPath", "releaseDate", "runtime", "seasonCount", "title", "tmdbId", "userNotes", "userRating", "voteAverage", "watched", "watchedAt") SELECT "addedAt", "id", "mediaType", "overview", "posterPath", "releaseDate", "runtime", "seasonCount", "title", "tmdbId", "userNotes", "userRating", "voteAverage", "watched", "watchedAt" FROM "WatchlistItem";
DROP TABLE "WatchlistItem";
ALTER TABLE "new_WatchlistItem" RENAME TO "WatchlistItem";
CREATE INDEX "WatchlistItem_userId_idx" ON "WatchlistItem"("userId");
CREATE UNIQUE INDEX "WatchlistItem_tmdbId_mediaType_userId_key" ON "WatchlistItem"("tmdbId", "mediaType", "userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
