import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  addVideoToUserPlaylist,
  authenticateBearerToken,
  createDemoSession,
  createUserPlaylist,
  deleteUserPlaylist,
  getAccessibleVideos,
  isVideoAllowedForPolicy,
  listSessionsForUser,
  listUserPlaylists,
  listWatchHistory,
  loginUser,
  recordWatchProgress,
  registerUser,
  removeVideoFromUserPlaylist,
  revokeOtherSessions,
  revokeSession,
  sanitizeParental,
  sanitizeUser,
  updateParentalSettings,
  updateProfile,
  updateUserPlaylist,
  verifyParentalPin,
} from './server/store.ts';
import { VIDEO_CATALOG } from './server/catalog.ts';
import { MaturityRating } from './src/shared/types.ts';

interface AuthedRequest extends Request {
  auth?: NonNullable<ReturnType<typeof authenticateBearerToken>>;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (token) {
    const auth = authenticateBearerToken(token);
    if (auth) {
      req.auth = auth;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const auth = authenticateBearerToken(token);
  if (!auth) {
    return res.status(401).json({ error: 'Session expired or invalid.' });
  }
  req.auth = auth;
  next();
}

function buildSessionLabel(req: Request): string {
  const ua = String(req.headers['user-agent'] || '');
  if (ua.includes('Mobile')) return 'Mobile Browser';
  if (ua.includes('Mac')) return 'macOS Web Browser';
  if (ua.includes('Windows')) return 'Windows Web Browser';
  if (ua.includes('Linux')) return 'Linux Web Browser';
  return 'Web Session';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Public + Policy-Aware Video Catalog
  app.get('/api/videos', optionalAuth, (req: AuthedRequest, res: Response) => {
    const policy = req.auth
      ? {
          safeModeEnabled: req.auth.parental.safeModeEnabled,
          maxRating: req.auth.parental.maxRating,
          profileMode: req.auth.user.profileMode,
          blockedCategories: req.auth.parental.blockedCategories,
          blockedKeywords: req.auth.parental.blockedKeywords,
        }
      : {
          safeModeEnabled: true,
          maxRating: 'PG-13' as MaturityRating,
          profileMode: 'standard' as const,
          blockedCategories: [] as string[],
          blockedKeywords: [] as string[],
        };

    const result = getAccessibleVideos(policy);
    res.json({
      videos: result.videos,
      filteredAdultCount: result.filteredAdultCount,
      totalCount: result.totalCount,
      effectivePolicy: {
        safeModeEnabled: policy.safeModeEnabled,
        maxRating: policy.maxRating,
        profileMode: policy.profileMode,
      },
    });
  });

  app.get('/api/videos/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
    const video = VIDEO_CATALOG.find((v) => v.id === req.params.id);
    if (!video) {
      return res.status(404).json({ error: 'Video not found.' });
    }
    const policy = req.auth
      ? {
          safeModeEnabled: req.auth.parental.safeModeEnabled,
          maxRating: req.auth.parental.maxRating,
          profileMode: req.auth.user.profileMode,
          blockedCategories: req.auth.parental.blockedCategories,
          blockedKeywords: req.auth.parental.blockedKeywords,
        }
      : {
          safeModeEnabled: true,
          maxRating: 'PG-13' as MaturityRating,
          profileMode: 'standard' as const,
          blockedCategories: [] as string[],
          blockedKeywords: [] as string[],
        };

    if (!isVideoAllowedForPolicy(video, policy)) {
      return res.status(403).json({
        error: 'This video is restricted by active Safe Mode or parental controls.',
      });
    }
    res.json({ video });
  });

  // Auth Routes
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { email, password, displayName, profileMode } = req.body || {};
    const result = registerUser({
      email: String(email || ''),
      password: String(password || ''),
      displayName: String(displayName || ''),
      profileMode: profileMode === 'kids' ? 'kids' : 'standard',
      sessionLabel: buildSessionLabel(req),
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    const playlists = listUserPlaylists(result.user.id);
    const history = listWatchHistory(result.user.id);
    res.status(201).json({
      token: result.token,
      user: result.user,
      parental: result.parental,
      sessions: result.sessions,
      playlists,
      history,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body || {};
    const result = loginUser({
      email: String(email || ''),
      password: String(password || ''),
      sessionLabel: buildSessionLabel(req),
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    const playlists = listUserPlaylists(result.user.id);
    const history = listWatchHistory(result.user.id);
    res.json({
      token: result.token,
      user: result.user,
      parental: result.parental,
      sessions: result.sessions,
      playlists,
      history,
    });
  });

  app.post('/api/auth/demo', (req: Request, res: Response) => {
    const result = createDemoSession(buildSessionLabel(req));
    const playlists = listUserPlaylists(result.user.id);
    const history = listWatchHistory(result.user.id);
    res.json({
      token: result.token,
      user: result.user,
      parental: result.parental,
      sessions: result.sessions,
      playlists,
      history,
    });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, session } = req.auth!;
    revokeSession(user.id, session.id);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, session, parental } = req.auth!;
    res.json({
      user: sanitizeUser(user),
      parental: sanitizeParental(parental),
      sessions: listSessionsForUser(user.id, session.id),
      playlists: listUserPlaylists(user.id),
      history: listWatchHistory(user.id),
    });
  });

  // Profile & Session Management
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const { displayName, avatarColor, profileMode, pin } = req.body || {};
    const result = updateProfile(user.id, {
      displayName,
      avatarColor,
      profileMode,
      pin,
    });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ user: result.user, parental: result.parental });
  });

  app.get('/api/sessions', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, session } = req.auth!;
    res.json({ sessions: listSessionsForUser(user.id, session.id) });
  });

  app.delete('/api/sessions/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, session } = req.auth!;
    const revoked = revokeSession(user.id, String(req.params.id));
    if (!revoked) {
      return res.status(404).json({ error: 'Session not found.' });
    }
    res.json({
      ok: true,
      revokedCurrent: req.params.id === session.id,
      sessions: listSessionsForUser(user.id, session.id),
    });
  });

  app.post('/api/sessions/revoke-others', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, session } = req.auth!;
    const revokedCount = revokeOtherSessions(user.id, session.id);
    res.json({
      revokedCount,
      sessions: listSessionsForUser(user.id, session.id),
    });
  });

  // Parental Controls
  app.patch('/api/parental', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const result = updateParentalSettings(user.id, req.body || {});
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ parental: result.parental, user: result.user });
  });

  app.post('/api/parental/verify-pin', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const { pin } = req.body || {};
    const valid = verifyParentalPin(user.id, String(pin || ''));
    if (!valid) {
      return res.status(403).json({ valid: false, error: 'Incorrect Parental PIN.' });
    }
    res.json({ valid: true });
  });

  // Playlists (Row-Level Security Scoped)
  app.get('/api/playlists', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    res.json({ playlists: listUserPlaylists(user.id) });
  });

  app.post('/api/playlists', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const { name, description, isKidsSafe } = req.body || {};
    const result = createUserPlaylist(user.id, { name, description, isKidsSafe });
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.status(201).json({ playlist: result.playlist });
  });

  app.patch('/api/playlists/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const result = updateUserPlaylist(user.id, String(req.params.id), req.body || {});
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ playlist: result.playlist });
  });

  app.delete('/api/playlists/:id', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const result = deleteUserPlaylist(user.id, String(req.params.id));
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ ok: true });
  });

  app.post('/api/playlists/:id/items', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user, parental } = req.auth!;
    const { videoId } = req.body || {};
    const result = addVideoToUserPlaylist(
      user.id,
      String(req.params.id),
      String(videoId || ''),
      {
        safeModeEnabled: parental.safeModeEnabled,
        maxRating: parental.maxRating,
        profileMode: user.profileMode,
        blockedCategories: parental.blockedCategories,
        blockedKeywords: parental.blockedKeywords,
      }
    );
    if (!result.ok) {
      return res.status(result.status).json({ error: result.error });
    }
    res.json({ playlist: result.playlist });
  });

  app.delete(
    '/api/playlists/:id/items/:videoId',
    requireAuth,
    (req: AuthedRequest, res: Response) => {
      const { user } = req.auth!;
      const result = removeVideoFromUserPlaylist(
        user.id,
        String(req.params.id),
        String(req.params.videoId)
      );
      if (!result.ok) {
        return res.status(result.status).json({ error: result.error });
      }
      res.json({ playlist: result.playlist });
    }
  );

  // Watch Progress
  app.post('/api/history', requireAuth, (req: AuthedRequest, res: Response) => {
    const { user } = req.auth!;
    const { videoId, progressSec } = req.body || {};
    if (!VIDEO_CATALOG.some((v) => v.id === videoId)) {
      return res.status(404).json({ error: 'Video not found.' });
    }
    const history = recordWatchProgress(
      user.id,
      String(videoId),
      Number(progressSec || 0)
    );
    res.json({ history });
  });

  // Vite / Static Asset Serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KinoVault server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
