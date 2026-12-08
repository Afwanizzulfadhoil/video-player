import { useState } from 'react';
import { Film } from 'lucide-react';
import { VideoItem } from '../shared/types.ts';

interface VideoPosterProps {
  video: VideoItem;
  className?: string;
}

export function VideoPoster({ video, className = '' }: VideoPosterProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (video.thumbnailUrl && !imgFailed) {
    return (
      <img
        src={video.thumbnailUrl}
        alt={`${video.title} — ${video.category} still`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`w-full h-full relative overflow-hidden flex flex-col justify-between p-5 select-none ${className}`}
      style={{
        background: `linear-gradient(145deg, ${video.posterPalette.bgFrom} 0%, ${video.posterPalette.bgTo} 100%)`,
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 400 225"
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        preserveAspectRatio="none"
      >
        <circle
          cx="330"
          cy="45"
          r="95"
          fill="none"
          stroke={video.posterPalette.accent}
          strokeWidth="1.2"
        />
        <circle
          cx="330"
          cy="45"
          r="55"
          fill="none"
          stroke={video.posterPalette.accent}
          strokeWidth="0.75"
        />
        <line
          x1="0"
          y1="175"
          x2="400"
          y2="175"
          stroke={video.posterPalette.accent}
          strokeWidth="0.75"
        />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-xs font-mono text-white/70">
        <span>{video.posterPalette.code}</span>
        <span>{video.rating}</span>
      </div>

      <div className="relative z-10 space-y-1">
        <div className="flex items-center gap-2 text-xs text-white/70">
          <Film className="w-3.5 h-3.5" style={{ color: video.posterPalette.accent }} />
          <span>{video.category}</span>
        </div>
        <p className="font-display text-lg font-semibold leading-tight text-white line-clamp-2">
          {video.title}
        </p>
      </div>
    </div>
  );
}
