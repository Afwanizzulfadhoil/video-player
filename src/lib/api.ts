import {
  MaturityRating,
  ParentalSettings,
  Playlist,
  SessionInfo,
  UserProfile,
  VideoCategory,
  VideoItem,
  WatchProgress,
} from '../shared/types.ts';

let memoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

async function apiFetch<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (memoryToken) {
    headers.Authorization = `Bearer ${memoryToken}`;
  }
  const res = await fetch(url, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface CatalogResponse {
  videos: VideoItem[];
  filteredAdultCount: number;
  totalCount: number;
  effectivePolicy: {
    safeModeEnabled: boolean;
    maxRating: MaturityRating;
    profileMode: 'standard' | 'kids';
  };
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  parental: ParentalSettings;
  sessions: SessionInfo[];
  playlists: Playlist[];
  history: WatchProgress[];
}

export function fetchCatalog(): Promise<CatalogResponse> {
  return apiFetch<CatalogResponse>('/api/videos');
}

export function registerAccount(payload: {
  email: string;
  password: string;
  displayName: string;
  profileMode: 'standard' | 'kids';
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginDemoFamily(): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function logoutAccount(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export function updateUserProfile(payload: {
  displayName?: string;
  avatarColor?: string;
  profileMode?: 'standard' | 'kids';
  pin?: string;
}): Promise<{ user: UserProfile; parental: ParentalSettings }> {
  return apiFetch<{ user: UserProfile; parental: ParentalSettings }>(
    '/api/profile',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function updateParentalPolicy(payload: {
  safeModeEnabled?: boolean;
  maxRating?: MaturityRating;
  blockedCategories?: Exclude<VideoCategory, 'All'>[];
  blockedKeywords?: string[];
  currentPin?: string;
  newPin?: string | null;
}): Promise<{ parental: ParentalSettings; user: UserProfile }> {
  return apiFetch<{ parental: ParentalSettings; user: UserProfile }>(
    '/api/parental',
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }
  );
}

export function verifyParentalPinApi(
  pin: string
): Promise<{ valid: boolean }> {
  return apiFetch<{ valid: boolean }>('/api/parental/verify-pin', {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export function createPlaylist(payload: {
  name: string;
  description?: string;
  isKidsSafe?: boolean;
}): Promise<{ playlist: Playlist }> {
  return apiFetch<{ playlist: Playlist }>('/api/playlists', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updatePlaylist(
  playlistId: string,
  payload: { name?: string; description?: string; isKidsSafe?: boolean }
): Promise<{ playlist: Playlist }> {
  return apiFetch<{ playlist: Playlist }>(`/api/playlists/${playlistId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export function deletePlaylist(playlistId: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>(`/api/playlists/${playlistId}`, {
    method: 'DELETE',
  });
}

export function addVideoToPlaylist(
  playlistId: string,
  videoId: string
): Promise<{ playlist: Playlist }> {
  return apiFetch<{ playlist: Playlist }>(
    `/api/playlists/${playlistId}/items`,
    {
      method: 'POST',
      body: JSON.stringify({ videoId }),
    }
  );
}

export function removeVideoFromPlaylist(
  playlistId: string,
  videoId: string
): Promise<{ playlist: Playlist }> {
  return apiFetch<{ playlist: Playlist }>(
    `/api/playlists/${playlistId}/items/${videoId}`,
    {
      method: 'DELETE',
    }
  );
}

export function revokeSessionById(sessionId: string): Promise<{
  ok: boolean;
  revokedCurrent: boolean;
  sessions: SessionInfo[];
}> {
  return apiFetch<{
    ok: boolean;
    revokedCurrent: boolean;
    sessions: SessionInfo[];
  }>(`/api/sessions/${sessionId}`, {
    method: 'DELETE',
  });
}

export function revokeOtherUserSessions(): Promise<{
  revokedCount: number;
  sessions: SessionInfo[];
}> {
  return apiFetch<{ revokedCount: number; sessions: SessionInfo[] }>(
    '/api/sessions/revoke-others',
    {
      method: 'POST',
      body: JSON.stringify({}),
    }
  );
}

export function saveWatchProgress(
  videoId: string,
  progressSec: number
): Promise<{ history: WatchProgress[] }> {
  return apiFetch<{ history: WatchProgress[] }>('/api/history', {
    method: 'POST',
    body: JSON.stringify({ videoId, progressSec }),
  });
}
