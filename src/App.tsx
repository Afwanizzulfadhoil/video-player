import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ListPlus,
  Lock,
  Play,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  addVideoToPlaylist,
  AuthResponse,
  createPlaylist,
  deletePlaylist,
  fetchCatalog,
  logoutAccount,
  removeVideoFromPlaylist,
  revokeOtherUserSessions,
  revokeSessionById,
  saveWatchProgress,
  setAuthToken,
  updateParentalPolicy,
  updatePlaylist,
  updateUserProfile,
} from './lib/api.ts';
import {
  MaturityRating,
  ParentalSettings,
  Playlist,
  SessionInfo,
  UserProfile,
  VideoCategory,
  VideoItem,
  WatchProgress,
} from './shared/types.ts';
import { VideoPoster } from './components/VideoPoster.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { VideoPlayerModal } from './components/VideoPlayerModal.tsx';
import { PlaylistsView } from './components/PlaylistsView.tsx';
import { ParentalControlsView } from './components/ParentalControlsView.tsx';
import { ProfileSessionsView } from './components/ProfileSessionsView.tsx';

type NavTab = 'discover' | 'playlists' | 'parental' | 'profile';

const CATEGORIES: VideoCategory[] = [
  'All',
  'Animation',
  'Nature',
  'Sci-Fi',
  'Architecture',
  'Mature',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('discover');
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [filteredAdultCount, setFilteredAdultCount] = useState(0);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [parental, setParental] = useState<ParentalSettings | null>(null);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [history, setHistory] = useState<WatchProgress[]>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [playerQueue, setPlayerQueue] = useState<VideoItem[]>([]);
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<VideoCategory>('All');
  const [quickSaveVideoId, setQuickSaveVideoId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Quick Safe Mode PIN prompt on Discover toolbar
  const [pinPromptOpen, setPinPromptOpen] = useState(false);
  const [quickPin, setQuickPin] = useState('');
  const [quickPinError, setQuickPinError] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  }, []);

  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const data = await fetchCatalog();
      setVideos(data.videos);
      setFilteredAdultCount(data.filteredAdultCount);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Could not load video catalog.'
      );
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  function handleAuthenticated(data: AuthResponse) {
    setAuthToken(data.token);
    setUser(data.user);
    setParental(data.parental);
    setSessions(data.sessions);
    setPlaylists(data.playlists);
    setHistory(data.history);
    loadCatalog();
    showToast(`Signed in as ${data.user.displayName}`);
  }

  async function handleSignOut() {
    try {
      await logoutAccount();
    } catch {
      // Ignore logout network error and clear memory state
    }
    setAuthToken(null);
    setUser(null);
    setParental(null);
    setSessions([]);
    setPlaylists([]);
    setHistory([]);
    setSelectedCategory('All');
    setActiveTab('discover');
    loadCatalog();
    showToast('Signed out securely');
  }

  async function handleQuickToggleSafeMode() {
    if (!user || !parental) {
      setAuthModalOpen(true);
      return;
    }
    if (user.profileMode === 'kids') {
      setActiveTab('parental');
      showToast('Kids Safe Profile is active. Switch profiles in Parental Controls.');
      return;
    }
    const turningOff = parental.safeModeEnabled;
    if (turningOff && parental.hasPin) {
      setQuickPin('');
      setQuickPinError(null);
      setPinPromptOpen(true);
      return;
    }
    try {
      const res = await updateParentalPolicy({ safeModeEnabled: !turningOff });
      setParental(res.parental);
      setUser(res.user);
      await loadCatalog();
      showToast(
        res.parental.safeModeEnabled
          ? 'Safe Mode enabled: 18+ adult content hidden'
          : 'Safe Mode disabled: full catalog unlocked'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not toggle Safe Mode.');
    }
  }

  async function handleQuickPinSubmit(e: FormEvent) {
    e.preventDefault();
    setQuickPinError(null);
    try {
      const res = await updateParentalPolicy({
        safeModeEnabled: false,
        currentPin: quickPin,
      });
      setParental(res.parental);
      setUser(res.user);
      setPinPromptOpen(false);
      setQuickPin('');
      await loadCatalog();
      showToast('PIN verified. Safe Mode unlocked.');
    } catch (err) {
      setQuickPinError(
        err instanceof Error ? err.message : 'Incorrect Parental PIN.'
      );
    }
  }

  async function handleAddToPlaylist(playlistId: string, videoId: string) {
    const res = await addVideoToPlaylist(playlistId, videoId);
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? res.playlist : p))
    );
    setQuickSaveVideoId(null);
    showToast(`Added to "${res.playlist.name}"`);
  }

  async function handleRemoveFromPlaylist(playlistId: string, videoId: string) {
    const res = await removeVideoFromPlaylist(playlistId, videoId);
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? res.playlist : p))
    );
  }

  async function handleCreatePlaylist(payload: {
    name: string;
    description: string;
    isKidsSafe: boolean;
  }) {
    const res = await createPlaylist(payload);
    setPlaylists((prev) => [res.playlist, ...prev]);
    showToast(`Playlist "${res.playlist.name}" created`);
  }

  async function handleUpdatePlaylist(
    id: string,
    payload: { name: string; description: string; isKidsSafe: boolean }
  ) {
    const res = await updatePlaylist(id, payload);
    setPlaylists((prev) => prev.map((p) => (p.id === id ? res.playlist : p)));
    showToast(`Updated "${res.playlist.name}"`);
  }

  async function handleDeletePlaylist(id: string) {
    await deletePlaylist(id);
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
    showToast('Playlist deleted');
  }

  async function handleUpdateParental(payload: {
    safeModeEnabled?: boolean;
    maxRating?: MaturityRating;
    blockedCategories?: Exclude<VideoCategory, 'All'>[];
    blockedKeywords?: string[];
    currentPin?: string;
    newPin?: string | null;
  }) {
    const res = await updateParentalPolicy(payload);
    setParental(res.parental);
    setUser(res.user);
    await loadCatalog();
  }

  async function handleSwitchProfileMode(
    mode: 'standard' | 'kids',
    pin?: string
  ) {
    const res = await updateUserProfile({ profileMode: mode, pin });
    setUser(res.user);
    setParental(res.parental);
    await loadCatalog();
    showToast(
      mode === 'kids'
        ? 'Switched to Kids Safe Profile (G/PG only)'
        : 'Switched to Standard Household Profile'
    );
  }

  async function handleUpdateProfile(payload: {
    displayName: string;
    avatarColor: string;
  }) {
    const res = await updateUserProfile(payload);
    setUser(res.user);
    setParental(res.parental);
  }

  async function handleRevokeSession(sessionId: string) {
    const res = await revokeSessionById(sessionId);
    setSessions(res.sessions);
    showToast('Session revoked');
  }

  async function handleRevokeOthers() {
    const res = await revokeOtherUserSessions();
    setSessions(res.sessions);
    showToast(`Signed out ${res.revokedCount} other session(s)`);
  }

  async function handleWatchProgress(videoId: string, sec: number) {
    if (!user) return;
    try {
      const res = await saveWatchProgress(videoId, sec);
      setHistory(res.history);
    } catch {
      // Non-blocking progress save
    }
  }

  const safeModeActive = parental ? parental.safeModeEnabled : true;

  const visibleCategories = useMemo(() => {
    if (safeModeActive) {
      return CATEGORIES.filter((c) => c !== 'Mature');
    }
    return CATEGORIES;
  }, [safeModeActive]);

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return videos.filter((v) => {
      if (selectedCategory !== 'All' && v.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        v.title.toLowerCase().includes(q) ||
        v.director.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        v.synopsis.toLowerCase().includes(q)
      );
    });
  }, [videos, selectedCategory, searchQuery]);

  const featuredVideo = videos[0] || null;

  function openPlayer(video: VideoItem, queueSource?: VideoItem[]) {
    setPlayerQueue(queueSource || filteredVideos);
    setActiveVideo(video);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0C] text-[#F4F4F6]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-40 bg-[#0A0A0C]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('discover')}
            className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KinoVault
          </button>

          {/* Zone 2: 4 single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {(
              [
                ['discover', 'Discover'],
                ['playlists', 'Playlists'],
                ['parental', 'Parental Controls'],
                ['profile', 'Profile'],
              ] as const
            ).map(([tabKey, label]) => {
              const isActive = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveTab(tabKey)}
                  className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-[#E11D48] text-white'
                      : 'border-transparent text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#131418] hover:bg-[#1D1F26] border border-white/10 text-xs font-medium text-white transition-colors whitespace-nowrap shrink-0 max-w-[180px]"
              >
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                  style={{ backgroundColor: user.avatarColor }}
                >
                  {user.displayName.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{user.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden flex items-center gap-4 px-4 pb-2.5 overflow-x-auto text-xs font-medium border-t border-white/5 pt-2"
        >
          {(
            [
              ['discover', 'Discover'],
              ['playlists', 'Playlists'],
              ['parental', 'Parental Controls'],
              ['profile', 'Profile'],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`whitespace-nowrap shrink-0 pb-1 border-b-2 ${
                activeTab === tabKey
                  ? 'border-[#E11D48] text-white'
                  : 'border-transparent text-[#9CA3AF]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {activeTab === 'discover' && (
          <>
            {/* Hero Spotlight Split */}
            {featuredVideo && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch bg-[#131418] border border-white/10 rounded-xl overflow-hidden">
                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-4">
                    <p className="text-xs font-medium text-[#E11D48] tracking-wide">
                      Featured Cinema
                    </p>
                    <h1 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight [text-wrap:balance] leading-[1.12]">
                      {featuredVideo.title}
                    </h1>
                    <p className="text-sm text-[#D1D5DB] leading-relaxed">
                      {featuredVideo.synopsis}
                    </p>
                    <p className="text-xs text-[#9CA3AF]">
                      {featuredVideo.director} · {featuredVideo.category} ·{' '}
                      {featuredVideo.rating} ·{' '}
                      <span className="font-mono tabular-nums">
                        {featuredVideo.durationLabel}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => openPlayer(featuredVideo, videos)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-semibold text-white transition-colors whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Watch Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          setAuthModalOpen(true);
                        } else if (playlists.length > 0) {
                          handleAddToPlaylist(playlists[0].id, featuredVideo.id).catch(
                            (err) =>
                              showToast(
                                err instanceof Error ? err.message : 'Save failed'
                              )
                          );
                        } else {
                          setActiveTab('playlists');
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-medium text-white transition-colors whitespace-nowrap"
                    >
                      <ListPlus className="w-4 h-4" />
                      <span>Save to Playlist</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openPlayer(featuredVideo, videos)}
                  className="lg:col-span-7 relative min-h-[240px] lg:min-h-[360px] group overflow-hidden text-left"
                  aria-label={`Play ${featuredVideo.title}`}
                >
                  <VideoPoster
                    video={featuredVideo}
                    className="lg:h-full transition-transform duration-500 group-hover:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-6">
                    <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-black/70 border border-white/15 text-xs font-medium text-white">
                      <Play className="w-3.5 h-3.5 fill-current text-[#E11D48]" />
                      <span>Play Feature Film</span>
                    </div>
                  </div>
                </button>
              </section>
            )}

            {/* Workspace Filter & Safe Mode Toolbar */}
            <section className="space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#131418] border border-white/10 rounded-lg w-fit">
                  {visibleCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        selectedCategory === cat
                          ? 'bg-[#E11D48] text-white'
                          : 'text-[#9CA3AF] hover:text-white'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-4 h-4 text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      aria-label="Search catalog"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search titles or directors..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#131418] border border-white/10 text-xs text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleQuickToggleSafeMode}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
                      safeModeActive
                        ? 'bg-[#10B981]/15 border-[#10B981]/35 text-[#6EE7B7] hover:bg-[#10B981]/20'
                        : 'bg-[#F59E0B]/15 border-[#F59E0B]/35 text-[#FCD34D] hover:bg-[#F59E0B]/20'
                    }`}
                  >
                    {safeModeActive ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <ShieldAlert className="w-4 h-4" />
                    )}
                    <span>
                      {safeModeActive
                        ? `Safe Mode: On (${filteredAdultCount} hidden)`
                        : 'Safe Mode: Off (18+ Visible)'}
                    </span>
                  </button>
                </div>
              </div>

              {pinPromptOpen && (
                <form
                  onSubmit={handleQuickPinSubmit}
                  className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#1A1216] border border-[#E11D48]/40"
                >
                  <div className="flex items-center gap-2 text-xs text-white">
                    <Lock className="w-4 h-4 text-[#E11D48]" />
                    <span>Enter your 4-digit Parental PIN to unlock 18+ titles:</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      required
                      autoFocus
                      value={quickPin}
                      onChange={(e) =>
                        setQuickPin(e.target.value.replace(/\D/g, ''))
                      }
                      placeholder="PIN"
                      className="w-24 px-3 py-1.5 rounded-lg bg-[#0A0A0C] border border-white/20 text-xs font-mono tracking-widest text-white focus:outline-none focus:border-[#E11D48]"
                    />
                    <button
                      type="submit"
                      className="px-3.5 py-1.5 rounded-lg bg-[#E11D48] text-xs font-semibold text-white"
                    >
                      Unlock
                    </button>
                    <button
                      type="button"
                      onClick={() => setPinPromptOpen(false)}
                      className="p-1.5 text-[#9CA3AF] hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  {quickPinError && (
                    <p className="w-full text-xs text-[#FDA4AF]">{quickPinError}</p>
                  )}
                </form>
              )}

              {/* Continue Watching Strip when signed in */}
              {user && history.length > 0 && (
                <div className="pt-2 pb-2">
                  <h2 className="font-display text-sm font-semibold text-[#D1D5DB] mb-3">
                    Recently Watched
                  </h2>
                  <div className="flex flex-wrap gap-3">
                    {history.slice(0, 3).map((entry) => {
                      const vid = videos.find((v) => v.id === entry.videoId);
                      if (!vid) return null;
                      return (
                        <button
                          key={entry.videoId}
                          type="button"
                          onClick={() => openPlayer(vid, videos)}
                          className="inline-flex items-center gap-3 px-3.5 py-2 rounded-lg bg-[#131418] hover:bg-[#1B1D24] border border-white/10 text-left transition-colors"
                        >
                          <Play className="w-3.5 h-3.5 text-[#E11D48] shrink-0" />
                          <span className="text-xs font-medium text-white truncate max-w-[180px]">
                            {vid.title}
                          </span>
                          <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
                            {Math.floor(entry.progressSec / 60)}m
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Video Catalog Grid */}
              {catalogLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="bg-[#131418] border border-white/10 rounded-xl overflow-hidden animate-pulse"
                    >
                      <div className="aspect-video bg-white/5" />
                      <div className="p-4 space-y-2.5">
                        <div className="h-3 w-1/2 bg-white/5 rounded" />
                        <div className="h-5 w-3/4 bg-white/10 rounded" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : catalogError ? (
                <div className="bg-[#131418] border border-[#E11D48]/30 rounded-xl p-8 text-center space-y-3">
                  <p className="text-sm text-[#FDA4AF]">{catalogError}</p>
                  <button
                    type="button"
                    onClick={loadCatalog}
                    className="px-4 py-2 rounded-lg bg-[#E11D48] text-xs font-semibold text-white"
                  >
                    Retry Catalog
                  </button>
                </div>
              ) : filteredVideos.length === 0 ? (
                <div className="bg-[#131418] border border-white/10 rounded-xl p-10 text-center space-y-3">
                  <p className="font-display text-lg font-medium text-white">
                    No matching videos available
                  </p>
                  <p className="text-sm text-[#9CA3AF]">
                    Try clearing your search query or adjusting your category filter.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredVideos.map((vid) => {
                    const isQuickOpen = quickSaveVideoId === vid.id;
                    return (
                      <article
                        key={vid.id}
                        className="bg-[#131418] border border-white/10 rounded-xl overflow-hidden flex flex-col justify-between group"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => openPlayer(vid, filteredVideos)}
                            className="w-full aspect-video relative overflow-hidden block text-left"
                            aria-label={`Play ${vid.title}`}
                          >
                            <VideoPoster
                              video={vid}
                              className="transition-transform duration-300 group-hover:scale-[1.03]"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3.5">
                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                                <Play className="w-3.5 h-3.5 fill-current text-[#E11D48]" />
                                <span>Watch</span>
                              </span>
                              <span className="font-mono text-xs text-white/90 tabular-nums">
                                {vid.durationLabel}
                              </span>
                            </div>
                          </button>

                          <div className="p-4 space-y-2">
                            <p className="text-xs text-[#9CA3AF]">
                              {vid.category} · {vid.rating} · {vid.year}
                            </p>
                            <h3 className="font-display text-lg font-semibold text-white leading-snug">
                              <button
                                type="button"
                                onClick={() => openPlayer(vid, filteredVideos)}
                                className="text-left hover:text-[#FDA4AF] transition-colors"
                              >
                                {vid.title}
                              </button>
                            </h3>
                            <p className="text-xs text-[#9CA3AF] line-clamp-2 leading-relaxed">
                              {vid.synopsis}
                            </p>
                          </div>
                        </div>

                        <div className="px-4 pb-4 pt-2 border-t border-white/5 flex items-center justify-between gap-2 relative">
                          <span className="text-xs text-[#9CA3AF] truncate">
                            {vid.director}
                          </span>

                          <div className="relative">
                            <button
                              type="button"
                              onClick={() => {
                                if (!user) {
                                  setAuthModalOpen(true);
                                } else {
                                  setQuickSaveVideoId(isQuickOpen ? null : vid.id);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E5E7EB] transition-colors whitespace-nowrap"
                            >
                              <ListPlus className="w-3.5 h-3.5" />
                              <span>Playlist</span>
                            </button>

                            {isQuickOpen && user && (
                              <div className="absolute right-0 bottom-10 z-30 w-56 bg-[#181A20] border border-white/15 rounded-lg shadow-2xl p-2 space-y-1">
                                <p className="px-2 py-1 text-[11px] font-medium text-[#9CA3AF]">
                                  Save to playlist
                                </p>
                                {playlists.length === 0 ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setQuickSaveVideoId(null);
                                      setActiveTab('playlists');
                                    }}
                                    className="w-full text-left px-2 py-1.5 rounded text-xs text-[#FDA4AF] hover:bg-white/5"
                                  >
                                    Create your first playlist →
                                  </button>
                                ) : (
                                  playlists.map((pl) => {
                                    const alreadyIn = pl.videoIds.includes(vid.id);
                                    return (
                                      <button
                                        key={pl.id}
                                        type="button"
                                        onClick={() =>
                                          alreadyIn
                                            ? handleRemoveFromPlaylist(pl.id, vid.id)
                                            : handleAddToPlaylist(pl.id, vid.id).catch(
                                                (err) =>
                                                  showToast(
                                                    err instanceof Error
                                                      ? err.message
                                                      : 'Blocked by playlist rules'
                                                  )
                                              )
                                        }
                                        className="w-full flex items-center justify-between px-2 py-1.5 rounded text-xs text-white hover:bg-white/10 text-left"
                                      >
                                        <span className="truncate">{pl.name}</span>
                                        {alreadyIn && (
                                          <Check className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'playlists' && (
          <PlaylistsView
            isAuthenticated={Boolean(user)}
            playlists={playlists}
            allAccessibleVideos={videos}
            onRequireAuth={() => setAuthModalOpen(true)}
            onCreatePlaylist={handleCreatePlaylist}
            onUpdatePlaylist={handleUpdatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onRemoveVideo={handleRemoveFromPlaylist}
            onPlayQueue={(queue) => {
              if (queue.length > 0) {
                openPlayer(queue[0], queue);
              }
            }}
          />
        )}

        {activeTab === 'parental' && (
          <ParentalControlsView
            isAuthenticated={Boolean(user)}
            user={user}
            parental={parental}
            filteredAdultCount={filteredAdultCount}
            onRequireAuth={() => setAuthModalOpen(true)}
            onUpdateParental={handleUpdateParental}
            onSwitchProfileMode={handleSwitchProfileMode}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileSessionsView
            isAuthenticated={Boolean(user)}
            user={user}
            sessions={sessions}
            onRequireAuth={() => setAuthModalOpen(true)}
            onUpdateProfile={handleUpdateProfile}
            onRevokeSession={handleRevokeSession}
            onRevokeOthers={handleRevokeOthers}
            onSignOut={handleSignOut}
          />
        )}
      </main>

      <footer className="border-t border-white/10 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9CA3AF]">
          <p>© {new Date().getFullYear()} KinoVault. Curated family-safe streaming.</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('discover')}
              className="hover:text-white transition-colors"
            >
              Catalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('playlists')}
              className="hover:text-white transition-colors"
            >
              Playlists
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('parental')}
              className="hover:text-white transition-colors"
            >
              Parental Controls
            </button>
          </div>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#181A20] border border-white/15 text-xs font-medium text-white shadow-xl"
        >
          {toast}
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <VideoPlayerModal
        video={activeVideo}
        queue={playerQueue}
        playlists={playlists}
        isAuthenticated={Boolean(user)}
        onClose={() => setActiveVideo(null)}
        onSelectVideo={(vid) => setActiveVideo(vid)}
        onAddToPlaylist={handleAddToPlaylist}
        onProgress={handleWatchProgress}
        onRequireAuth={() => {
          setActiveVideo(null);
          setAuthModalOpen(true);
        }}
      />
    </div>
  );
}
