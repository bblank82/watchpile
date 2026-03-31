export interface TmdbSearchResult {
  id: number;
  media_type: "movie" | "tv";
  title?: string; // movies
  name?: string; // tv
  poster_path: string | null;
  release_date?: string;
  first_air_date?: string;
  overview: string;
  genre_ids: number[];
  vote_average: number;
}

export interface TmdbMovieDetails {
  id: number;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  overview: string;
  runtime: number;
  genres: { id: number; name: string }[];
  vote_average: number;
  credits: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  keywords: {
    keywords: { id: number; name: string }[];
  };
  "watch/providers": {
    results: Record<string, TmdbWatchProviderRegion>;
  };
}

export interface TmdbTvDetails {
  id: number;
  name: string;
  poster_path: string | null;
  backdrop_path: string | null;
  first_air_date: string;
  overview: string;
  episode_run_time: number[];
  number_of_seasons: number;
  number_of_episodes: number;
  genres: { id: number; name: string }[];
  vote_average: number;
  seasons: {
    id: number;
    season_number: number;
    episode_count: number;
    name: string;
  }[];
  credits: {
    cast: TmdbCastMember[];
    crew: TmdbCrewMember[];
  };
  keywords: {
    results: { id: number; name: string }[];
  };
  "watch/providers": {
    results: Record<string, TmdbWatchProviderRegion>;
  };
}

export interface TmdbCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
  order: number;
}

export interface TmdbCrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string | null;
}

export interface TmdbWatchProviderRegion {
  link: string;
  flatrate?: TmdbWatchProvider[];
  rent?: TmdbWatchProvider[];
  buy?: TmdbWatchProvider[];
}

export interface TmdbWatchProvider {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority: number;
}

export interface TmdbSeasonDetails {
  id: number;
  season_number: number;
  episodes: {
    id: number;
    episode_number: number;
    name: string;
    runtime: number | null;
  }[];
}

export interface WatchlistItemWithRelations {
  id: number;
  tmdbId: number;
  mediaType: string;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  overview: string | null;
  runtime: number | null;
  seasonCount: number | null;
  voteAverage: number | null;
  addedAt: string;
  watched: boolean;
  watchedAt: string | null;
  userRating: number | null;
  userNotes: string | null;
  userId: string;
  genres: { genre: { id: number; name: string } }[];
  keywords: { keywordId: number; keywordName: string }[];
  persons: {
    personId: number;
    personName: string;
    role: string;
    character: string | null;
  }[];
  seasons: {
    id: number;
    seasonNumber: number;
    watched: boolean;
    watchedAt: string | null;
  }[];
}

export interface MediaDetails {
  id: number;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  overview: string;
  runtime: number | null;
  seasonCount: number | null;
  genres: { id: number; name: string }[];
  voteAverage: number;
  cast: TmdbCastMember[];
  directors: TmdbCrewMember[];
  writers: TmdbCrewMember[];
  keywords: { id: number; name: string }[];
  providers: TmdbWatchProviderRegion | null;
}
