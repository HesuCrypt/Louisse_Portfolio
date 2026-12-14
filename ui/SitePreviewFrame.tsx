import React, { useState } from 'react';
import { ArrowUpRight, Globe, MonitorPlay, X } from 'lucide-react';
import { sound } from '../utils/sound';

interface SitePreviewFrameProps {
  title: string;
  url: string;
  subtitle?: string;
  badge?: string;
  allowEmbed?: boolean;
  ctaLabel?: string;
}

/**
 * Mobile-optimized live website & game preview frame:
 * - Renders a real browser-chrome frame with a lazy-loaded live screenshot
 *   of the deployed URL (bypassing X-Frame-Options blocks on external storefronts).
 * - Supports an optional on-demand interactive <iframe> embed (e.g. for playable games).
 * - Includes a clean fallback state if the preview image fails or is offline.
 */
export const SitePreviewFrame: React.FC<SitePreviewFrameProps> = ({
  title,
  url,
  subtitle,
  badge = 'Live Preview',
  allowEmbed = false,
  ctaLabel = 'Open Live',
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isEmbedded, setIsEmbedded] = useState(false);

  const cleanDomain = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const screenshotUrl = `https://image.thum.io/get/width/1000/crop/625/noanimate/${url}`;

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#07080b] shadow-inner">
      {/* Compact Browser Chrome */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0a0b10] px-3 py-2">
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="h-2 w-2 rounded-full bg-white/20" />
          <span className="h-2 w-2 rounded-full bg-white/20" />
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/10 bg-[#12141b] px-2.5 py-0.5 font-mono text-[10px] text-fg-dim">
          <Globe size={10} className="shrink-0 text-emerald-400" />
          <span className="truncate">{cleanDomain}</span>
        </div>

        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            e.stopPropagation();
            sound.playClick();
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-emerald-400 uppercase transition-colors hover:bg-emerald-950/40 hover:text-emerald-300"
          aria-label={`${ctaLabel} ${title}`}
        >
          <span className="hidden sm:inline">{ctaLabel}</span>
          <ArrowUpRight size={11} />
        </a>
      </div>

      {/* Viewport Canvas */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-[#0e1218] via-[#090b0f] to-[#050608]">
        {isEmbedded && allowEmbed ? (
          <>
            <iframe
              src={url}
              title={`${title} live interactive preview`}
              className="h-full w-full border-0"
              loading="lazy"
              allow="autoplay; fullscreen; gamepad"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                sound.playClick();
                setIsEmbedded(false);
              }}
              className="absolute right-2 top-2 z-10 inline-flex min-h-[30px] cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-black/85 px-2.5 py-1 font-mono text-[10px] text-white uppercase backdrop-blur transition-colors hover:border-emerald-400 hover:text-emerald-300"
            >
              <X size={11} />
              <span>Exit</span>
            </button>
          </>
        ) : (
          <>
            {!imgError && (
              <img
                src={screenshotUrl}
                alt={`${title} live website preview`}
                loading="lazy"
                decoding="async"
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgError(true)}
                className={`h-full w-full object-cover object-top transition-all duration-500 group-hover:scale-[1.02] ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

            {/* Loading Shimmer / Offline Fallback */}
            {(!imgLoaded || imgError) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-0.5 font-mono text-[10px] text-emerald-400 uppercase">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                  <span>{badge}</span>
                </div>
                <p className="font-sans text-sm font-semibold text-fg">{title}</p>
                {subtitle && (
                  <p className="mt-0.5 max-w-[26ch] font-mono text-[10px] text-fg-dim">
                    {subtitle}
                  </p>
                )}
              </div>
            )}

            {/* Bottom Gradient & Quick Action Overlay */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
            <div className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-1 font-mono text-[10px] text-zinc-200 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>{badge}</span>
              </span>

              <div className="flex items-center gap-1.5">
                {allowEmbed && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      sound.playClick();
                      setIsEmbedded(true);
                    }}
                    className="inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-950/80 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-300 uppercase backdrop-blur-sm transition-colors hover:bg-emerald-400 hover:text-ink"
                  >
                    <MonitorPlay size={11} />
                    <span>Preview Here</span>
                  </button>
                )}
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    e.stopPropagation();
                    sound.playClick();
                  }}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/20 bg-black/80 px-2.5 py-1 font-mono text-[10px] font-medium text-white uppercase backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-ink"
                >
                  <span>Visit</span>
                  <ArrowUpRight size={10} />
                </a>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
