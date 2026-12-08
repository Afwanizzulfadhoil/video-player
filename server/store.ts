import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  MaturityRating,
  ParentalSettings,
  Playlist,
  RATING_ORDER,
  SessionInfo,
  UserProfile,
  VideoCategory,
  VideoItem,
  WatchProgress,
} from '../src/shared/types.ts';
import {
  generateSessionToken,
  hashSecret,
  hashToken,
  verifySecret,
  verifySignedTokenFormat,
} from './auth.ts';
import { VIDEO_CATALOG } from './catalog.ts';

interface StoredUser {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
  avatarColor: string;
  profileMode: 'standard' | 'kids';
  isDemo?: boolean;
  createdAt: string;
}

interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  label: string;
  createdAt: string;
  lastActiveAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

interface StoredParentalSettings {
  userId: string;
  safeModeEnabled: boolean;
  maxRating: MaturityRating;
  pinHash: string | null;
  blockedCategories: Exclude<VideoCategory, 'All'>[];
  blockedKeywords: string[];
  updatedAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  sessions: StoredSession[];
  parentalSettings: StoredParentalSettings[];
  playlists: Playlist[];
  watchHistory: Array<WatchProgress & { userId: string }>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'kinovault-db.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const AVATAR_COLORS = ['#E11D48', '#2563EB', '#D97706', '#059669', '#7C3AED'];

let memoryStore: DatabaseSchema | null = null;

function readStore(): DatabaseSchema {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf8');
      const parsed = JSON.parse(raw) as DatabaseSchema;
      memoryStore = {
        users: parsed.users || [],
        sessions: parsed.sessions || [],
        parentalSettings: parsed.parentalSettings || [],
        playlists: parsed.playlists || [],
        watchHistory: parsed.watchHistory || [],
      };
      return memoryStore;
    }
  } catch (err) {
    console.warn('Could not read .data store, initializing fresh store:', err);
  }
  memoryStore = {
    users: [],
    sessions: [],
    parentalSettings: [],
    playlists: [],
    watchHistory: [],
  };
  return memoryStore;
}

function writeStore(data: DatabaseSchema): void {
  memoryStore = data;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    console.warn('Persist warning (continuing in-memory):', err);
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    profileMode: user.profileMode,
    isDemo: Boolean(user.isDemo),
    createdAt: user.createdAt,
  };
}

export function sanitizeParental(
  settings: StoredParentalSettings
): ParentalSettings {
  return {
    userId: settings.userId,
    safeModeEnabled: settings.safeModeEnabled,
    maxRating: settings.maxRating,
    hasPin: Boolean(settings.pinHash),
    blockedCategories: [...settings.blockedCategories],
    blockedKeywords: [...settings.blockedKeywords],
    updatedAt: settings.updatedAt,
  };
}

export function getOrCreateParentalSettings(
  userId: string
): StoredParentalSettings {
  const db = readStore();
  let existing = db.parentalSettings.find((p) => p.userId === userId);
  if (!existing) {
    existing = {
      userId,
      safeModeEnabled: true,
      maxRating: 'PG-13',
      pinHash: null,
      blockedCategories: [],
      blockedKeywords: [],
      updatedAt: new Date().toISOString(),
    };
    db.parentalSettings.push(existing);
    writeStore(db);
  }
  return existing;
}

function createInitialPlaylistsForUser(userId: string): void {
  const db = readStore();
  const hasAny = db.playlists.some((p) => p.userId === userId);
  if (hasAny) return;
  const now = new Date().toISOString();
  db.playlists.push(
    {
      id: `pl-${crypto.randomUUID()}`,
      userId,
      name: 'Family Weekend Cinema',
      description: 'Safe all-ages animated shorts and nature expeditions.',
      isKidsSafe: true,
      videoIds: [
        'vid-whispering-canopy',
        'vid-pelagic-bioluminescence',
        'vid-coastal-monolith',
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: `pl-${crypto.randomUUID()}`,
      userId,
      name: 'Sci-Fi & Architecture Watchlist',
      description: 'Orbital stations, structural monographs, and futuristic shorts.',
      isKidsSafe: false,
      videoIds: ['vid-solaris-horizon', 'vid-tears-of-steel'],
      createdAt: now,
      updatedAt: now,
    }
  );
  writeStore(db);
}

export function createSessionForUser(
  userId: string,
  label: string
): { rawToken: string; session: StoredSession } {
  const db = readStore();
  const now = Date.now();
  const sessionId = `sess-${crypto.randomUUID()}`;
  const { rawToken, tokenHash } = generateSessionToken(sessionId);
  const session: StoredSession = {
    id: sessionId,
    userId,
    tokenHash,
    label: label.slice(0, 80) || 'Web Browser Session',
    createdAt: new Date(now).toISOString(),
    lastActiveAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    revokedAt: null,
  };
  db.sessions.push(session);
  writeStore(db);
  return { rawToken, session };
}

export function registerUser(params: {
  email: string;
  password: string;
  displayName: string;
  profileMode?: 'standard' | 'kids';
  sessionLabel: string;
}):
  | {
      ok: true;
      token: string;
      user: UserProfile;
      parental: ParentalSettings;
      sessions: SessionInfo[];
    }
  | { ok: false; error: string; status: number } {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Please provide a valid email address.', status: 400 };
  }
  if (!params.password || params.password.length < 8) {
    return {
      ok: false,
      error: 'Password must be at least 8 characters long.',
      status: 400,
    };
  }
  if (!displayName || displayName.length < 2) {
    return {
      ok: false,
      error: 'Display name must be at least 2 characters.',
      status: 400,
    };
  }

  const db = readStore();
  if (db.users.some((u) => u.email === email)) {
    return {
      ok: false,
      error: 'An account with this email already exists.',
      status: 409,
    };
  }

  const now = new Date().toISOString();
  const profileMode = params.profileMode === 'kids' ? 'kids' : 'standard';
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID()}`,
    email,
    displayName: displayName.slice(0, 60),
    passwordHash: hashSecret(params.password),
    avatarColor: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
    profileMode,
    createdAt: now,
  };
  db.users.push(newUser);

  const parental: StoredParentalSettings = {
    userId: newUser.id,
    safeModeEnabled: true,
    maxRating: profileMode === 'kids' ? 'PG' : 'PG-13',
    pinHash: null,
    blockedCategories: profileMode === 'kids' ? ['Mature'] : [],
    blockedKeywords: [],
    updatedAt: now,
  };
  db.parentalSettings.push(parental);
  writeStore(db);

  createInitialPlaylistsForUser(newUser.id);
  const { rawToken, session } = createSessionForUser(
    newUser.id,
    params.sessionLabel
  );

  return {
    ok: true,
    token: rawToken,
    user: sanitizeUser(newUser),
    parental: sanitizeParental(parental),
    sessions: listSessionsForUser(newUser.id, session.id),
  };
}

export function loginUser(params: {
  email: string;
  password: string;
  sessionLabel: string;
}):
  | {
      ok: true;
      token: string;
      user: UserProfile;
      parental: ParentalSettings;
      sessions: SessionInfo[];
    }
  | { ok: false; error: string; status: number } {
  const email = params.email.trim().toLowerCase();
  const db = readStore();
  const user = db.users.find((u) => u.email === email);
  if (!user || !verifySecret(params.password, user.passwordHash)) {
    return { ok: false, error: 'Invalid email or password.', status: 401 };
  }

  const parental = getOrCreateParentalSettings(user.id);
  const { rawToken, session } = createSessionForUser(
    user.id,
    params.sessionLabel
  );

  return {
    ok: true,
    token: rawToken,
    user: sanitizeUser(user),
    parental: sanitizeParental(parental),
    sessions: listSessionsForUser(user.id, session.id),
  };
}

export function createDemoSession(sessionLabel: string): {
  token: string;
  user: UserProfile;
  parental: ParentalSettings;
  sessions: SessionInfo[];
} {
  const db = readStore();
  const demoEmail = 'family.demo@kinovault.local';
  let user = db.users.find((u) => u.email === demoEmail);
  const now = new Date().toISOString();

  if (!user) {
    user = {
      id: `usr-demo-family`,
      email: demoEmail,
      displayName: 'Rivera Family',
      passwordHash: hashSecret(crypto.randomBytes(24).toString('hex')),
      avatarColor: '#E11D48',
      profileMode: 'standard',
      isDemo: true,
      createdAt: now,
    };
    db.users.push(user);
    db.parentalSettings.push({
      userId: user.id,
      safeModeEnabled: true,
      maxRating: 'PG-13',
      pinHash: null,
      blockedCategories: ['Mature'],
      blockedKeywords: [],
      updatedAt: now,
    });
    writeStore(db);
    createInitialPlaylistsForUser(user.id);
  }

  const parental = getOrCreateParentalSettings(user.id);
  const { rawToken, session } = createSessionForUser(user.id, sessionLabel);
  return {
    token: rawToken,
    user: sanitizeUser(user),
    parental: sanitizeParental(parental),
    sessions: listSessionsForUser(user.id, session.id),
  };
}

export function authenticateBearerToken(rawToken: string): {
  user: StoredUser;
  session: StoredSession;
  parental: StoredParentalSettings;
} | null {
  const sessionId = verifySignedTokenFormat(rawToken);
  if (!sessionId) return null;

  const db = readStore();
  const session = db.sessions.find((s) => s.id === sessionId);
  if (!session || session.revokedAt) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) return null;

  const presentedHash = hashToken(rawToken);
  const a = Buffer.from(presentedHash, 'hex');
  const b = Buffer.from(session.tokenHash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  const user = db.users.find((u) => u.id === session.userId);
  if (!user) return null;

  session.lastActiveAt = new Date().toISOString();
  writeStore(db);

  const parental = getOrCreateParentalSettings(user.id);
  return { user, session, parental };
}

export function listSessionsForUser(
  userId: string,
  currentSessionId: string
): SessionInfo[] {
  const db = readStore();
  const now = Date.now();
  return db.sessions
    .filter(
      (s) =>
        s.userId === userId &&
        !s.revokedAt &&
        Date.parse(s.expiresAt) > now
    )
    .sort((a, b) => Date.parse(b.lastActiveAt) - Date.parse(a.lastActiveAt))
    .map((s) => ({
      id: s.id,
      label: s.label,
      createdAt: s.createdAt,
      lastActiveAt: s.lastActiveAt,
      expiresAt: s.expiresAt,
      current: s.id === currentSessionId,
    }));
}

export function revokeSession(
  userId: string,
  targetSessionId: string
): boolean {
  const db = readStore();
  // Row-level security: only revoke sessions owned by authenticated user
  const session = db.sessions.find(
    (s) => s.id === targetSessionId && s.userId === userId
  );
  if (!session) return false;
  session.revokedAt = new Date().toISOString();
  writeStore(db);
  return true;
}

export function revokeOtherSessions(
  userId: string,
  currentSessionId: string
): number {
  const db = readStore();
  const now = new Date().toISOString();
  let count = 0;
  for (const s of db.sessions) {
    if (s.userId === userId && s.id !== currentSessionId && !s.revokedAt) {
      s.revokedAt = now;
      count += 1;
    }
  }
  writeStore(db);
  return count;
}

export function updateProfile(
  userId: string,
  updates: {
    displayName?: string;
    avatarColor?: string;
    profileMode?: 'standard' | 'kids';
    pin?: string;
  }
): { ok: true; user: UserProfile; parental: ParentalSettings } | { ok: false; error: string; status: number } {
  const db = readStore();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'User not found.', status: 404 };

  const parental = getOrCreateParentalSettings(userId);

  // Exiting Kids Mode requires Parental PIN if configured
  if (
    user.profileMode === 'kids' &&
    updates.profileMode === 'standard' &&
    parental.pinHash
  ) {
    if (!updates.pin || !verifySecret(updates.pin, parental.pinHash)) {
      return {
        ok: false,
        error: 'Valid 4-digit Parental PIN required to exit Kids Profile.',
        status: 403,
      };
    }
  }

  if (typeof updates.displayName === 'string') {
    const trimmed = updates.displayName.trim();
    if (trimmed.length < 2) {
      return {
        ok: false,
        error: 'Display name must be at least 2 characters.',
        status: 400,
      };
    }
    user.displayName = trimmed.slice(0, 60);
  }

  if (
    typeof updates.avatarColor === 'string' &&
    /^#[0-9A-Fa-f]{6}$/.test(updates.avatarColor)
  ) {
    user.avatarColor = updates.avatarColor;
  }

  if (updates.profileMode === 'kids') {
    user.profileMode = 'kids';
    parental.safeModeEnabled = true;
    parental.maxRating = 'PG';
    parental.updatedAt = new Date().toISOString();
  } else if (updates.profileMode === 'standard') {
    user.profileMode = 'standard';
  }

  writeStore(db);
  return {
    ok: true,
    user: sanitizeUser(user),
    parental: sanitizeParental(parental),
  };
}

export function updateParentalSettings(
  userId: string,
  body: {
    safeModeEnabled?: boolean;
    maxRating?: MaturityRating;
    blockedCategories?: Exclude<VideoCategory, 'All'>[];
    blockedKeywords?: string[];
    currentPin?: string;
    newPin?: string | null;
  }
):
  | { ok: true; parental: ParentalSettings; user: UserProfile }
  | { ok: false; error: string; status: number } {
  const db = readStore();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return { ok: false, error: 'User not found.', status: 404 };
  const settings = getOrCreateParentalSettings(userId);

  const isLoweringSafety =
    (body.safeModeEnabled === false && settings.safeModeEnabled) ||
    (body.maxRating &&
      RATING_ORDER[body.maxRating] > RATING_ORDER[settings.maxRating]) ||
    (body.blockedCategories &&
      settings.blockedCategories.some(
        (c) => !body.blockedCategories!.includes(c)
      )) ||
    (body.blockedKeywords &&
      settings.blockedKeywords.some(
        (k) => !body.blockedKeywords!.includes(k)
      )) ||
    body.newPin !== undefined;

  if (settings.pinHash && isLoweringSafety) {
    if (!body.currentPin || !verifySecret(body.currentPin, settings.pinHash)) {
      return {
        ok: false,
        error: 'Incorrect Parental PIN. Enter your current PIN to relax restrictions or update PIN.',
        status: 403,
      };
    }
  }

  if (body.newPin !== undefined) {
    if (body.newPin === null || body.newPin === '') {
      settings.pinHash = null;
    } else if (/^\d{4}$/.test(body.newPin)) {
      settings.pinHash = hashSecret(body.newPin);
    } else {
      return {
        ok: false,
        error: 'Parental PIN must be exactly 4 digits.',
        status: 400,
      };
    }
  }

  if (typeof body.safeModeEnabled === 'boolean') {
    if (user.profileMode === 'kids' && !body.safeModeEnabled) {
      return {
        ok: false,
        error: 'Switch out of Kids Profile before disabling Safe Mode.',
        status: 403,
      };
    }
    settings.safeModeEnabled = body.safeModeEnabled;
    if (body.safeModeEnabled && settings.maxRating === '18+') {
      settings.maxRating = 'PG-13';
    }
  }

  if (body.maxRating && body.maxRating in RATING_ORDER) {
    if (user.profileMode === 'kids' && RATING_ORDER[body.maxRating] > RATING_ORDER['PG']) {
      return {
        ok: false,
        error: 'Kids Profile restricts maximum rating to PG or G.',
        status: 403,
      };
    }
    settings.maxRating = body.maxRating;
    if (body.maxRating === '18+') {
      settings.safeModeEnabled = false;
    } else if (RATING_ORDER[body.maxRating] < RATING_ORDER['18+']) {
      settings.safeModeEnabled = true;
    }
  }

  if (Array.isArray(body.blockedCategories)) {
    const valid: Exclude<VideoCategory, 'All'>[] = [
      'Animation',
      'Nature',
      'Sci-Fi',
      'Architecture',
      'Mature',
    ];
    settings.blockedCategories = body.blockedCategories.filter((c) =>
      valid.includes(c)
    );
  }

  if (Array.isArray(body.blockedKeywords)) {
    settings.blockedKeywords = body.blockedKeywords
      .map((k) => String(k).trim().toLowerCase())
      .filter((k) => k.length >= 2 && k.length <= 32)
      .slice(0, 20);
  }

  settings.updatedAt = new Date().toISOString();
  writeStore(db);

  return {
    ok: true,
    parental: sanitizeParental(settings),
    user: sanitizeUser(user),
  };
}

export function verifyParentalPin(userId: string, pin: string): boolean {
  const settings = getOrCreateParentalSettings(userId);
  if (!settings.pinHash) return true;
  return verifySecret(pin, settings.pinHash);
}

export function isVideoAllowedForPolicy(
  video: VideoItem,
  policy: {
    safeModeEnabled: boolean;
    maxRating: MaturityRating;
    profileMode: 'standard' | 'kids';
    blockedCategories: string[];
    blockedKeywords: string[];
  }
): boolean {
  if (policy.profileMode === 'kids' && RATING_ORDER[video.rating] > RATING_ORDER['PG']) {
    return false;
  }
  if (policy.safeModeEnabled && video.isAdult) {
    return false;
  }
  if (RATING_ORDER[video.rating] > RATING_ORDER[policy.maxRating]) {
    return false;
  }
  if (policy.blockedCategories.includes(video.category)) {
    return false;
  }
  if (policy.blockedKeywords.length > 0) {
    const hay = `${video.title} ${video.synopsis} ${video.advisory}`.toLowerCase();
    if (policy.blockedKeywords.some((kw) => hay.includes(kw))) {
      return false;
    }
  }
  return true;
}

export function getAccessibleVideos(policy: {
  safeModeEnabled: boolean;
  maxRating: MaturityRating;
  profileMode: 'standard' | 'kids';
  blockedCategories: string[];
  blockedKeywords: string[];
}): { videos: VideoItem[]; filteredAdultCount: number; totalCount: number } {
  const videos = VIDEO_CATALOG.filter((v) => isVideoAllowedForPolicy(v, policy));
  return {
    videos,
    filteredAdultCount: VIDEO_CATALOG.length - videos.length,
    totalCount: VIDEO_CATALOG.length,
  };
}

// Row-level security enforced Playlist operations
export function listUserPlaylists(userId: string): Playlist[] {
  const db = readStore();
  return db.playlists
    .filter((p) => p.userId === userId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
}

export function createUserPlaylist(
  userId: string,
  params: { name: string; description?: string; isKidsSafe?: boolean }
): { ok: true; playlist: Playlist } | { ok: false; error: string; status: number } {
  const name = (params.name || '').trim();
  if (name.length < 2) {
    return {
      ok: false,
      error: 'Playlist name must be at least 2 characters.',
      status: 400,
    };
  }
  const db = readStore();
  const now = new Date().toISOString();
  const playlist: Playlist = {
    id: `pl-${crypto.randomUUID()}`,
    userId,
    name: name.slice(0, 80),
    description: (params.description || '').trim().slice(0, 220),
    isKidsSafe: Boolean(params.isKidsSafe),
    videoIds: [],
    createdAt: now,
    updatedAt: now,
  };
  db.playlists.push(playlist);
  writeStore(db);
  return { ok: true, playlist };
}

export function updateUserPlaylist(
  userId: string,
  playlistId: string,
  params: { name?: string; description?: string; isKidsSafe?: boolean }
): { ok: true; playlist: Playlist } | { ok: false; error: string; status: number } {
  const db = readStore();
  const playlist = db.playlists.find((p) => p.id === playlistId);
  if (!playlist) return { ok: false, error: 'Playlist not found.', status: 404 };
  if (playlist.userId !== userId) {
    return {
      ok: false,
      error: 'Row-level security check failed: you do not own this playlist.',
      status: 403,
    };
  }
  if (typeof params.name === 'string') {
    const trimmed = params.name.trim();
    if (trimmed.length < 2) {
      return {
        ok: false,
        error: 'Playlist name must be at least 2 characters.',
        status: 400,
      };
    }
    playlist.name = trimmed.slice(0, 80);
  }
  if (typeof params.description === 'string') {
    playlist.description = params.description.trim().slice(0, 220);
  }
  if (typeof params.isKidsSafe === 'boolean') {
    playlist.isKidsSafe = params.isKidsSafe;
    if (playlist.isKidsSafe) {
      playlist.videoIds = playlist.videoIds.filter((vidId) => {
        const v = VIDEO_CATALOG.find((item) => item.id === vidId);
        return v ? !v.isAdult && RATING_ORDER[v.rating] <= RATING_ORDER['PG'] : false;
      });
    }
  }
  playlist.updatedAt = new Date().toISOString();
  writeStore(db);
  return { ok: true, playlist };
}

export function deleteUserPlaylist(
  userId: string,
  playlistId: string
): { ok: true } | { ok: false; error: string; status: number } {
  const db = readStore();
  const index = db.playlists.findIndex((p) => p.id === playlistId);
  if (index === -1) {
    return { ok: false, error: 'Playlist not found.', status: 404 };
  }
  if (db.playlists[index].userId !== userId) {
    return {
      ok: false,
      error: 'Row-level security check failed: you do not own this playlist.',
      status: 403,
    };
  }
  db.playlists.splice(index, 1);
  writeStore(db);
  return { ok: true };
}

export function addVideoToUserPlaylist(
  userId: string,
  playlistId: string,
  videoId: string,
  policy: {
    safeModeEnabled: boolean;
    maxRating: MaturityRating;
    profileMode: 'standard' | 'kids';
    blockedCategories: string[];
    blockedKeywords: string[];
  }
): { ok: true; playlist: Playlist } | { ok: false; error: string; status: number } {
  const db = readStore();
  const playlist = db.playlists.find((p) => p.id === playlistId);
  if (!playlist) return { ok: false, error: 'Playlist not found.', status: 404 };
  if (playlist.userId !== userId) {
    return {
      ok: false,
      error: 'Row-level security check failed: you do not own this playlist.',
      status: 403,
    };
  }
  const video = VIDEO_CATALOG.find((v) => v.id === videoId);
  if (!video) return { ok: false, error: 'Video not found.', status: 404 };

  if (!isVideoAllowedForPolicy(video, policy)) {
    return {
      ok: false,
      error: 'Blocked by active parental controls and maturity filter.',
      status: 403,
    };
  }
  if (playlist.isKidsSafe && (video.isAdult || RATING_ORDER[video.rating] > RATING_ORDER['PG'])) {
    return {
      ok: false,
      error: 'Kids-safe playlists only accept G or PG videos.',
      status: 400,
    };
  }

  if (!playlist.videoIds.includes(videoId)) {
    playlist.videoIds.push(videoId);
    playlist.updatedAt = new Date().toISOString();
    writeStore(db);
  }
  return { ok: true, playlist };
}

export function removeVideoFromUserPlaylist(
  userId: string,
  playlistId: string,
  videoId: string
): { ok: true; playlist: Playlist } | { ok: false; error: string; status: number } {
  const db = readStore();
  const playlist = db.playlists.find((p) => p.id === playlistId);
  if (!playlist) return { ok: false, error: 'Playlist not found.', status: 404 };
  if (playlist.userId !== userId) {
    return {
      ok: false,
      error: 'Row-level security check failed: you do not own this playlist.',
      status: 403,
    };
  }
  playlist.videoIds = playlist.videoIds.filter((id) => id !== videoId);
  playlist.updatedAt = new Date().toISOString();
  writeStore(db);
  return { ok: true, playlist };
}

export function recordWatchProgress(
  userId: string,
  videoId: string,
  progressSec: number
): WatchProgress[] {
  const db = readStore();
  const now = new Date().toISOString();
  const existing = db.watchHistory.find(
    (w) => w.userId === userId && w.videoId === videoId
  );
  if (existing) {
    existing.progressSec = Math.max(0, Math.floor(progressSec));
    existing.watchedAt = now;
  } else {
    db.watchHistory.push({
      userId,
      videoId,
      progressSec: Math.max(0, Math.floor(progressSec)),
      watchedAt: now,
    });
  }
  writeStore(db);
  return listWatchHistory(userId);
}

export function listWatchHistory(userId: string): WatchProgress[] {
  const db = readStore();
  return db.watchHistory
    .filter((w) => w.userId === userId)
    .sort((a, b) => Date.parse(b.watchedAt) - Date.parse(a.watchedAt))
    .slice(0, 20)
    .map(({ videoId, progressSec, watchedAt }) => ({
      videoId,
      progressSec,
      watchedAt,
    }));
}
