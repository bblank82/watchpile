-- CreateTable
CREATE TABLE "WatchlistItem" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tmdbId" INTEGER NOT NULL,
    "mediaType" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "posterPath" TEXT,
    "releaseDate" TEXT,
    "overview" TEXT,
    "runtime" INTEGER,
    "seasonCount" INTEGER,
    "addedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "watched" BOOLEAN NOT NULL DEFAULT false,
    "watchedAt" DATETIME,
    "userRating" REAL,
    "userNotes" TEXT
);

-- CreateTable
CREATE TABLE "TmdbCache" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tmdbId" INTEGER NOT NULL,
    "mediaType" TEXT NOT NULL,
    "dataType" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Genre" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "WatchlistGenre" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "watchlistItemId" INTEGER NOT NULL,
    "genreId" INTEGER NOT NULL,
    CONSTRAINT "WatchlistGenre_watchlistItemId_fkey" FOREIGN KEY ("watchlistItemId") REFERENCES "WatchlistItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WatchlistGenre_genreId_fkey" FOREIGN KEY ("genreId") REFERENCES "Genre" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WatchlistKeyword" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "watchlistItemId" INTEGER NOT NULL,
    "keywordId" INTEGER NOT NULL,
    "keywordName" TEXT NOT NULL,
    CONSTRAINT "WatchlistKeyword_watchlistItemId_fkey" FOREIGN KEY ("watchlistItemId") REFERENCES "WatchlistItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WatchlistPerson" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "watchlistItemId" INTEGER NOT NULL,
    "personId" INTEGER NOT NULL,
    "personName" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "character" TEXT,
    CONSTRAINT "WatchlistPerson_watchlistItemId_fkey" FOREIGN KEY ("watchlistItemId") REFERENCES "WatchlistItem" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AppSettings" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "WatchlistItem_tmdbId_mediaType_key" ON "WatchlistItem"("tmdbId", "mediaType");

-- CreateIndex
CREATE UNIQUE INDEX "TmdbCache_tmdbId_mediaType_dataType_key" ON "TmdbCache"("tmdbId", "mediaType", "dataType");

-- CreateIndex
CREATE INDEX "WatchlistGenre_watchlistItemId_idx" ON "WatchlistGenre"("watchlistItemId");

-- CreateIndex
CREATE INDEX "WatchlistGenre_genreId_idx" ON "WatchlistGenre"("genreId");

-- CreateIndex
CREATE INDEX "WatchlistKeyword_watchlistItemId_idx" ON "WatchlistKeyword"("watchlistItemId");

-- CreateIndex
CREATE INDEX "WatchlistKeyword_keywordId_idx" ON "WatchlistKeyword"("keywordId");

-- CreateIndex
CREATE INDEX "WatchlistPerson_watchlistItemId_idx" ON "WatchlistPerson"("watchlistItemId");

-- CreateIndex
CREATE INDEX "WatchlistPerson_personId_idx" ON "WatchlistPerson"("personId");

-- CreateIndex
CREATE INDEX "WatchlistPerson_role_idx" ON "WatchlistPerson"("role");

-- CreateIndex
CREATE UNIQUE INDEX "AppSettings_key_key" ON "AppSettings"("key");
