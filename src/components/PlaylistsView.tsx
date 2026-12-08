import { FormEvent, useState } from 'react';
import {
  Check,
  Edit3,
  FolderPlus,
  ListVideo,
  Play,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Playlist, VideoItem } from '../shared/types.ts';
import { VideoPoster } from './VideoPoster.tsx';

interface PlaylistsViewProps {
  isAuthenticated: boolean;
  playlists: Playlist[];
  allAccessibleVideos: VideoItem[];
  onRequireAuth: () => void;
  onCreatePlaylist: (payload: {
    name: string;
    description: string;
    isKidsSafe: boolean;
  }) => Promise<void>;
  onUpdatePlaylist: (
    id: string,
    payload: { name: string; description: string; isKidsSafe: boolean }
  ) => Promise<void>;
  onDeletePlaylist: (id: string) => Promise<void>;
  onRemoveVideo: (playlistId: string, videoId: string) => Promise<void>;
  onPlayQueue: (videos: VideoItem[]) => void;
}

export function PlaylistsView({
  isAuthenticated,
  playlists,
  allAccessibleVideos,
  onRequireAuth,
  onCreatePlaylist,
  onUpdatePlaylist,
  onDeletePlaylist,
  onRemoveVideo,
  onPlayQueue,
}: PlaylistsViewProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isKidsSafe, setIsKidsSafe] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editKidsSafe, setEditKidsSafe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isAuthenticated) {
    return (
      <section className="max-w-3xl mx-auto py-16 px-4 text-center">
        <div className="bg-[#131418] border border-white/10 rounded-xl p-8 space-y-4">
          <ListVideo className="w-10 h-10 text-[#E11D48] mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-white">
            Sign in to manage personal playlists
          </h2>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto leading-relaxed">
            Create family-safe queues, organize watchlists by mood, and keep your playlists private to your account.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-semibold text-white transition-colors"
          >
            Sign In or Create Account
          </button>
        </div>
      </section>
    );
  }

  async function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onCreatePlaylist({ name, description, isKidsSafe });
      setName('');
      setDescription('');
      setIsKidsSafe(false);
      setCreating(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not create playlist.'
      );
    } finally {
      setBusy(false);
    }
  }

  function startEditing(pl: Playlist) {
    setEditingId(pl.id);
    setEditName(pl.name);
    setEditDescription(pl.description);
    setEditKidsSafe(pl.isKidsSafe);
    setError(null);
  }

  async function handleEditSubmit(e: FormEvent, playlistId: string) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await onUpdatePlaylist(playlistId, {
        name: editName,
        description: editDescription,
        isKidsSafe: editKidsSafe,
      });
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not update playlist.'
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/10">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white tracking-tight">
            Your Video Playlists
          </h2>
          <p className="text-sm text-[#9CA3AF] mt-1">
            Private playlists scoped strictly to your signed-in account.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreating((prev) => !prev);
            setError(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0"
        >
          <FolderPlus className="w-4 h-4" />
          <span>New Playlist</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="px-4 py-3 rounded-lg bg-[#E11D48]/10 border border-[#E11D48]/30 text-sm text-[#FDA4AF]"
        >
          {error}
        </div>
      )}

      {creating && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-[#131418] border border-white/15 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-medium text-white">
              Create New Playlist
            </h3>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="p-1.5 text-[#9CA3AF] hover:text-white rounded-md"
              aria-label="Cancel new playlist"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-pl-name"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Playlist Name
              </label>
              <input
                id="new-pl-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sunday Documentaries"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
              />
            </div>

            <div>
              <label
                htmlFor="new-pl-desc"
                className="block text-xs font-medium text-[#D1D5DB] mb-1.5"
              >
                Description
              </label>
              <input
                id="new-pl-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional short notes"
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white placeholder-[#6B7280] focus:outline-none focus:border-[#E11D48]"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm text-[#E5E7EB] cursor-pointer">
            <input
              type="checkbox"
              checked={isKidsSafe}
              onChange={(e) => setIsKidsSafe(e.target.checked)}
              className="w-4 h-4 accent-[#10B981] rounded"
            />
            <span>
              Restrict this playlist to Kids-Safe titles only (G &amp; PG)
            </span>
          </label>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-sm text-[#D1D5DB] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-60 text-sm font-semibold text-white transition-colors"
            >
              {busy ? 'Saving...' : 'Create Playlist'}
            </button>
          </div>
        </form>
      )}

      {playlists.length === 0 ? (
        <div className="bg-[#131418] border border-white/10 rounded-xl p-10 text-center space-y-3">
          <ListVideo className="w-9 h-9 text-[#9CA3AF] mx-auto" />
          <p className="font-display text-lg font-medium text-white">
            No playlists created yet
          </p>
          <p className="text-sm text-[#9CA3AF] max-w-md mx-auto">
            Create your first playlist to organize favorite documentaries, animation shorts, or family movie nights.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {playlists.map((pl) => {
            const resolvedVideos = pl.videoIds
              .map((id) => allAccessibleVideos.find((v) => v.id === id))
              .filter((v): v is VideoItem => Boolean(v));
            const hiddenCount = pl.videoIds.length - resolvedVideos.length;
            const isEditing = editingId === pl.id;

            return (
              <article
                key={pl.id}
                className="bg-[#131418] border border-white/10 rounded-xl p-5 space-y-4"
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => handleEditSubmit(e, pl.id)}
                    className="space-y-3 pb-3 border-b border-white/10"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="px-3.5 py-2 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#E11D48]"
                      />
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Description"
                        className="px-3.5 py-2 rounded-lg bg-[#0A0A0C] border border-white/15 text-sm text-white focus:outline-none focus:border-[#E11D48]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs text-[#D1D5DB] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editKidsSafe}
                          onChange={(e) => setEditKidsSafe(e.target.checked)}
                          className="w-4 h-4 accent-[#10B981]"
                        />
                        <span>Kids-Safe Only (G &amp; PG)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-[#D1D5DB]"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={busy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E11D48] text-xs font-semibold text-white"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Save</span>
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 text-xs text-[#9CA3AF]">
                        <span className="font-mono tabular-nums">
                          {resolvedVideos.length} videos
                        </span>
                        {pl.isKidsSafe && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#6EE7B7]">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Kids-Safe Collection</span>
                            </span>
                          </>
                        )}
                        {hiddenCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#FBBF24]">
                              {hiddenCount} filtered by Safe Mode
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-xl font-semibold text-white">
                        {pl.name}
                      </h3>
                      {pl.description && (
                        <p className="text-sm text-[#9CA3AF]">{pl.description}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={resolvedVideos.length === 0}
                        onClick={() => onPlayQueue(resolvedVideos)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-40 text-xs font-semibold text-white transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Play Queue</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditing(pl)}
                        aria-label={`Edit ${pl.name}`}
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-[#D1D5DB] hover:text-white transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePlaylist(pl.id)}
                        aria-label={`Delete ${pl.name}`}
                        className="p-2 rounded-lg bg-white/5 hover:bg-[#E11D48]/20 text-[#D1D5DB] hover:text-[#FDA4AF] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {resolvedVideos.length === 0 ? (
                  <p className="text-sm text-[#9CA3AF] py-3">
                    No playable videos in this playlist yet. Add videos from the Discover catalog.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {resolvedVideos.map((vid) => (
                      <div
                        key={vid.id}
                        className="flex items-center gap-3 p-2.5 rounded-lg bg-[#0A0A0C] border border-white/10 group"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const startIdx = resolvedVideos.findIndex(
                              (x) => x.id === vid.id
                            );
                            onPlayQueue(resolvedVideos.slice(startIdx));
                          }}
                          className="w-28 aspect-video rounded-md overflow-hidden shrink-0 border border-white/10"
                        >
                          <VideoPoster video={vid} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              const startIdx = resolvedVideos.findIndex(
                                (x) => x.id === vid.id
                              );
                              onPlayQueue(resolvedVideos.slice(startIdx));
                            }}
                            className="text-sm font-medium text-white hover:text-[#FDA4AF] text-left truncate block w-full transition-colors"
                          >
                            {vid.title}
                          </button>
                          <p className="text-xs text-[#9CA3AF] mt-0.5 truncate">
                            {vid.rating} ·{' '}
                            <span className="font-mono tabular-nums">
                              {vid.durationLabel}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveVideo(pl.id, vid.id)}
                          aria-label={`Remove ${vid.title} from ${pl.name}`}
                          className="p-1.5 rounded-md text-[#9CA3AF] hover:text-[#FDA4AF] hover:bg-white/5 transition-colors shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
