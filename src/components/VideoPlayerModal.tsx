import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ListPlus,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Playlist, VideoItem } from '../shared/types.ts';
import { VideoPoster } from './VideoPoster.tsx';

interface VideoPlayerModalProps {
  video: VideoItem | null;
  queue: VideoItem[];
  playlists: Playlist[];
  isAuthenticated: boolean;
  onClose: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onAddToPlaylist: (playlistId: string, videoId: string) => Promise<void>;
  onProgress: (videoId: string, sec: number) => void;
  onRequireAuth: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function VideoPlayerModal({
  video,
  queue,
  playlists,
  isAuthenticated,
  onClose,
  onSelectVideo,
  onAddToPlaylist,
  onProgress,
  onRequireAuth,
}: VideoPlayerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [streamError, setStreamError] = useState(false);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [playlistErr, setPlaylistErr] = useState<string | null>(null);

  useEffect(() => {
    setPlaying(false);
    setCurrentTime(0);
    setDuration(video?.durationSec || 0);
    setStreamError(false);
    setSavedNotice(null);
    setPlaylistErr(null);
  }, [video?.id, video?.durationSec]);

  useEffect(() => {
    if (!selectedPlaylistId && playlists.length > 0) {
      setSelectedPlaylistId(playlists[0].id);
    }
  }, [playlists, selectedPlaylistId]);

  useEffect(() => {
    if (!video) return;
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!video) return null;

  const currentIndex = queue.findIndex((item) => item.id === video.id);
  const upNext =
    currentIndex >= 0
      ? queue.slice(currentIndex + 1)
      : queue.filter((item) => item.id !== video.id);

  function togglePlay() {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }

  function toggleMute() {
    const el = videoRef.current;
    if (!el) return;
    el.muted = !el.muted;
    setMuted(el.muted);
  }

  function handleVolumeChange(val: number) {
    const el = videoRef.current;
    setVolume(val);
    if (el) {
      el.volume = val;
      if (val > 0 && el.muted) {
        el.muted = false;
        setMuted(false);
      }
    }
  }

  function handleSeek(val: number) {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = val;
    setCurrentTime(val);
  }

  function handleRateChange(rate: number) {
    const el = videoRef.current;
    setPlaybackRate(rate);
    if (el) {
      el.playbackRate = rate;
    }
  }

  function toggleFullscreen() {
    const node = stageRef.current;
    if (!node) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      node.requestFullscreen().catch(() => {});
    }
  }

  async function handleAddClick() {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!selectedPlaylistId || !video) return;
    setPlaylistErr(null);
    try {
      await onAddToPlaylist(selectedPlaylistId, video.id);
      const target = playlists.find((p) => p.id === selectedPlaylistId);
      setSavedNotice(`Saved to "${target?.name || 'Playlist'}"`);
      setTimeout(() => setSavedNotice(null), 2600);
    } catch (err) {
      setPlaylistErr(
        err instanceof Error ? err.message : 'Could not add video to playlist.'
      );
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Video player: ${video.title}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#9CA3AF]">
              <span>{video.category}</span>
              <span aria-hidden="true">·</span>
              <span>{video.rating}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{video.durationLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{video.advisory}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-white truncate mt-1">
              {video.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close video player"
            className="p-2.5 rounded-lg bg-white/5 hover:bg-white/10 text-[#E5E7EB] hover:text-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
          <div className="lg:col-span-8 space-y-5">
            <div
              ref={stageRef}
              className="relative bg-black border border-white/10 rounded-xl overflow-hidden"
            >
              <div className="aspect-video relative bg-black">
                {streamError ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#0D0E12]">
                    <ShieldAlert className="w-10 h-10 text-[#E11D48] mb-3" />
                    <p className="font-display text-lg font-medium text-white">
                      Video stream unavailable
                    </p>
                    <p className="text-sm text-[#9CA3AF] max-w-md mt-1 mb-4">
                      The media stream could not load right now. Check your connection or retry playback.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setStreamError(false);
                        videoRef.current?.load();
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-sm font-medium text-white transition-colors"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Retry Stream</span>
                    </button>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    key={video.id}
                    src={video.videoUrl}
                    poster={video.thumbnailUrl}
                    playsInline
                    preload="metadata"
                    onClick={togglePlay}
                    onPlay={() => setPlaying(true)}
                    onPause={() => {
                      setPlaying(false);
                      if (isAuthenticated) {
                        onProgress(video.id, currentTime);
                      }
                    }}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0) setDuration(d);
                    }}
                    onTimeUpdate={(e) =>
                      setCurrentTime(e.currentTarget.currentTime)
                    }
                    onEnded={() => {
                      setPlaying(false);
                      if (isAuthenticated) {
                        onProgress(video.id, duration);
                      }
                      if (upNext.length > 0) {
                        onSelectVideo(upNext[0]);
                      }
                    }}
                    onError={() => setStreamError(true)}
                    className="w-full h-full object-contain cursor-pointer"
                  />
                )}
              </div>

              {/* Transport Control Bar */}
              <div className="bg-[#111216] border-t border-white/10 px-4 py-3 space-y-2.5">
                <input
                  type="range"
                  aria-label="Seek timeline"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="w-full accent-[#E11D48] cursor-pointer h-1.5"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={playing ? 'Pause' : 'Play'}
                      className="p-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] text-white transition-colors"
                    >
                      {playing ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>

                    {upNext.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectVideo(upNext[0])}
                        aria-label="Play next in queue"
                        className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-colors"
                      >
                        <SkipForward className="w-4 h-4" />
                      </button>
                    )}

                    <span className="font-mono text-xs text-[#E5E7EB] tabular-nums whitespace-nowrap">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={muted ? 'Unmute' : 'Mute'}
                        className="p-1.5 rounded-md text-[#D1D5DB] hover:text-white hover:bg-white/5 transition-colors"
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="w-4 h-4" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        aria-label="Volume"
                        min={0}
                        max={1}
                        step={0.05}
                        value={muted ? 0 : volume}
                        onChange={(e) =>
                          handleVolumeChange(Number(e.target.value))
                        }
                        className="w-16 sm:w-20 accent-[#E11D48] cursor-pointer h-1"
                      />
                    </div>

                    <select
                      aria-label="Playback speed"
                      value={playbackRate}
                      onChange={(e) => handleRateChange(Number(e.target.value))}
                      className="bg-[#1A1C23] border border-white/10 rounded-md px-2 py-1 text-xs font-mono text-[#E5E7EB] focus:outline-none focus:border-[#E11D48]"
                    >
                      <option value={0.75}>0.75x</option>
                      <option value={1}>1.0x</option>
                      <option value={1.25}>1.25x</option>
                      <option value={1.5}>1.5x</option>
                      <option value={2}>2.0x</option>
                    </select>

                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      aria-label="Toggle fullscreen"
                      className="p-1.5 rounded-md text-[#D1D5DB] hover:text-white hover:bg-white/5 transition-colors"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Video Synopsis & Playlist Save Bar */}
            <div className="bg-[#131418] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#9CA3AF]">
                    Directed by {video.director} · Released {video.year}
                  </p>
                  <p className="text-sm text-[#D1D5DB] mt-2 leading-relaxed">
                    {video.synopsis}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {video.chapters.map((ch) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => handleSeek(ch.timeSec)}
                      className="px-3 py-1.5 rounded-lg bg-[#0A0A0C] hover:bg-white/10 border border-white/10 text-xs text-[#E5E7EB] transition-colors whitespace-nowrap"
                    >
                      <span className="font-mono text-[#9CA3AF] mr-1.5 tabular-nums">
                        {formatTime(ch.timeSec)}
                      </span>
                      <span>{ch.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  {isAuthenticated && playlists.length > 0 && (
                    <select
                      aria-label="Target playlist"
                      value={selectedPlaylistId}
                      onChange={(e) => setSelectedPlaylistId(e.target.value)}
                      className="bg-[#0A0A0C] border border-white/15 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E11D48]"
                    >
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={handleAddClick}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors whitespace-nowrap"
                  >
                    {savedNotice ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#10B981]" />
                        <span>{savedNotice}</span>
                      </>
                    ) : (
                      <>
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>
                          {isAuthenticated ? 'Add to Playlist' : 'Sign In to Save'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {playlistErr && (
                <p className="text-xs text-[#FDA4AF]" role="alert">
                  {playlistErr}
                </p>
              )}
            </div>
          </div>

          {/* Up Next Queue */}
          <aside className="lg:col-span-4 bg-[#131418] border border-white/10 rounded-xl p-4 h-fit">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
              <h3 className="font-display text-base font-semibold text-white">
                Up Next
              </h3>
              <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
                {upNext.length} queued
              </span>
            </div>

            {upNext.length === 0 ? (
              <p className="text-sm text-[#9CA3AF] py-6 text-center">
                End of queue reached.
              </p>
            ) : (
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {upNext.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectVideo(item)}
                    className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 text-left transition-colors group"
                  >
                    <div className="w-28 aspect-video rounded-md overflow-hidden shrink-0 border border-white/10">
                      <VideoPoster video={item} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-white group-hover:text-[#FDA4AF] truncate transition-colors">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#9CA3AF] mt-1 truncate">
                        {item.category} · {item.rating} ·{' '}
                        <span className="font-mono tabular-nums">
                          {item.durationLabel}
                        </span>
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
