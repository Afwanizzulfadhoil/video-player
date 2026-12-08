export type MaturityRating = 'G' | 'PG' | 'PG-13' | '18+';

export type VideoCategory =
  | 'All'
  | 'Animation'
  | 'Nature'
  | 'Sci-Fi'
  | 'Architecture'
  | 'Mature';

export interface VideoChapter {
  timeSec: number;
  label: string;
}

export interface VideoItem {
  id: string;
  title: string;
  director: string;
  year: number;
  durationSec: number;
  durationLabel: string;
  category: Exclude<VideoCategory, 'All'>;
  rating: MaturityRating;
  isAdult: boolean;
  advisory: string;
  synopsis: string;
  videoUrl: string;
  thumbnailUrl?: string;
  posterPalette: {
    bgFrom: string;
    bgTo: string;
    accent: string;
    code: string;
  };
  chapters: VideoChapter[];
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarColor: string;
  profileMode: 'standard' | 'kids';
  isDemo?: boolean;
  createdAt: string;
}

export interface ParentalSettings {
  userId: string;
  safeModeEnabled: boolean;
  maxRating: MaturityRating;
  hasPin: boolean;
  blockedCategories: Exclude<VideoCategory, 'All'>[];
  blockedKeywords: string[];
  updatedAt: string;
}

export interface Playlist {
  id: string;
  userId: string;
  name: string;
  description: string;
  isKidsSafe: boolean;
  videoIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionInfo {
  id: string;
  label: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  current: boolean;
}

export interface WatchProgress {
  videoId: string;
  progressSec: number;
  watchedAt: string;
}

export interface AuthPayload {
  token: string;
  user: UserProfile;
  parental: ParentalSettings;
  sessions: SessionInfo[];
}

export const RATING_ORDER: Record<MaturityRating, number> = {
  G: 0,
  PG: 1,
  'PG-13': 2,
  '18+': 3,
};
