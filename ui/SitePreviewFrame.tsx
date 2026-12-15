import React, { useState } from 'react';
import { ArrowUpRight, Globe, MonitorPlay, Smartphone, X } from 'lucide-react';
import { sound } from '../utils/sound';

interface SitePreviewFrameProps {
  title: string;
  url: string;
  subtitle?: string;
  badge?: string;
  allowEmbed?: boolean;
  mobilePreview?: boolean;
  ctaLabel?: string;
}

/**
 * Clean, uniform-aspect live website & game preview frame:
 * - Uses a consistent `aspect-[16/10]` viewport for both desktop sites and
 *   mobile-only builds (Fruit Jam) so 2-column grids stay symmetrical.
 * - Keeps screenshots 100% unobstructed (actions live in the browser bar).
 */
export const SitePreviewFrame: React.FC<SitePreviewFrameProps> = ({
  title,
  url,
  subtitle,
  badge = 'Live Preview',
  allowEmbed = false,
  mobilePreview = false,
  ctaLabel = 'Open',
}) => {
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [isEmbedded, setIsEmbedded] = useState(false);

  const cleanDomain = url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const screenshotUrl = `https://image.thum.io/get/width/1200/crop/750/noanimate/${url}`;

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
          {mobilePreview ? (
            <Smartphone size={10} className="shrink-0 text-emerald-400" />
          ) : (
            <Globe size={10} className="shrink-0 text-emerald-400" />
          )}
          <span className="truncate">{cleanDomain}</span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {allowEmbed && !isEmbedded && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                sound.playClick();
                setIsEmbedded(true);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-950/40 px-2 py-0.5 font-mono text-[10px] text-emerald-300 uppercase transition-colors hover:bg-emerald-400 hover:text-ink"
            >
              <MonitorPlay size={10} />
              <span className="hidden sm:inline">Play Here</span>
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
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-emerald-400 uppercase transition-colors hover:bg-emerald-950/40 hover:text-emerald-300"
            aria-label={`${ctaLabel} ${title}`}
          >
            <span className="hidden sm:inline">{ctaLabel}</span>
            <ArrowUpRight size={11} />
          </a>
        </div>
      </div>

      {/* Uniform 16:10 Viewport Canvas */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#06070a]">
        {mobilePreview ? (
          <div className="flex h-full w-full items-center justify-center gap-5 bg-gradient-to-br from-[#0d1219] via-[#080a0e] to-[#050608] px-4 py-3">
            {/* Compact Mobile Bezel scaled to fit cleanly inside 16:10 */}
            <div className="relative h-full max-h-[245px] aspect-[390/844] shrink-0 overflow-hidden rounded-[16px] border-2 border-zinc-700/90 bg-black shadow-[0_8px_28px_rgba(0,0,0,0.8)]">
              <div
                className="pointer-events-none absolute left-1/2 top-1 z-20 h-1.5 w-8 -translate-x-1/2 rounded-full bg-zinc-900/95 ring-1 ring-white/10"
                aria-hidden="true"
              />
              <div className="h-[844px] w-[390px] origin-top-left scale-[0.26] sm:scale-[0.285]">
                <iframe
                  src={url}
                  title={`${title} mobile live preview`}
                  className="h-[844px] w-[390px] border-0 bg-black"
                  loading="lazy"
                  allow="autoplay; fullscreen"
                />
              </div>
            </div>

            <div className="hidden min-w-0 flex-col items-start sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-0.5 font-mono text-[10px] text-emerald-400 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Mobile-First Build
              </span>
              <p className="mt-2 font-sans text-sm font-semibold text-white">{title}</p>
              <p className="mt-1 max-w-[22ch] font-mono text-[11px] leading-relaxed text-fg-dim">
                390×844 touch viewport rendered live inside mobile frame.
              </p>
            </div>
          </div>
        ) : isEmbedded && allowEmbed ? (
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
              className="absolute right-2 top-2 z-10 inline-flex min-h-[28px] cursor-pointer items-center gap-1 rounded-full border border-white/20 bg-black/85 px-2.5 py-1 font-mono text-[10px] text-white uppercase backdrop-blur transition-colors hover:border-emerald-400 hover:text-emerald-300"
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
                className={`h-full w-full object-contain object-center transition-all duration-500 group-hover:scale-[1.01] ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            )}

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
          </>
        )}
      </div>
    </div>
  );
};
