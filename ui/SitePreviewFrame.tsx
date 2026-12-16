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
  const screenshotUrl = `https://image.thum.io/get/width/1200/crop/750/wait/3/noanimate/${url}`;

  return (
    <div className="mt-4 overflow-hidden rounded-xl border border-white/[0.08] bg-panel shadow-inner">
      {/* Compact Browser Chrome */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] bg-panel px-3 py-2">
        <div className="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
          <span className="h-2 w-2 rounded-full bg-white/15" />
        </div>

        <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full border border-white/[0.08] bg-panel-2 px-2.5 py-0.5 font-mono text-[10px] text-fg-dim">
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
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-950/30 px-2.5 py-0.5 font-sans text-xs font-medium text-emerald-300 transition-colors hover:bg-emerald-400 hover:text-ink"
            >
              <MonitorPlay size={11} />
              <span className="hidden sm:inline">Play here</span>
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
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-xs font-medium text-emerald-400 transition-colors hover:bg-emerald-950/40 hover:text-emerald-300"
            aria-label={`${ctaLabel} ${title}`}
          >
            <span className="hidden sm:inline">{ctaLabel}</span>
            <ArrowUpRight size={11} />
          </a>
        </div>
      </div>

      {/* Uniform 16:10 Viewport Canvas */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#111110]">
        {mobilePreview ? (
          <div className="flex h-full w-full items-center justify-center gap-5 bg-gradient-to-br from-[#0d1219] via-[#080a0e] to-[#050608] px-4 py-3">
            {/* Compact Mobile Device Bezel */}
            <div className="relative flex h-full max-h-[245px] aspect-[390/844] shrink-0 flex-col justify-between overflow-hidden rounded-[16px] border-2 border-zinc-700/90 bg-gradient-to-b from-[#170f1d] via-[#0f1017] to-[#08090d] p-2.5 text-center shadow-[0_8px_28px_rgba(0,0,0,0.8)]">
              <div
                className="mx-auto h-1 w-7 rounded-full bg-zinc-800 ring-1 ring-white/10"
                aria-hidden="true"
              />
              <div className="my-auto flex flex-col items-center">
                <span className="rounded-full border border-emerald-400/40 bg-emerald-950/50 px-1.5 py-0.5 font-mono text-[7px] tracking-wider text-emerald-300 uppercase">
                  Mobile App
                </span>
                <span className="mt-1.5 font-sans text-xs font-bold tracking-tight text-white">
                  {title}
                </span>
                <span className="mt-0.5 font-mono text-[8px] text-emerald-400">
                  3,400 Peak Players
                </span>
                <div className="mt-2 grid w-full grid-cols-3 gap-1">
                  {['🍓', '🍊', '🍇'].map((fruit) => (
                    <span
                      key={fruit}
                      className="rounded border border-white/10 bg-white/5 py-1 text-[10px]"
                      aria-hidden="true"
                    >
                      {fruit}
                    </span>
                  ))}
                </div>
              </div>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  e.stopPropagation();
                  sound.playClick();
                }}
                className="block w-full rounded-md bg-emerald-400 py-1 font-mono text-[8px] font-bold tracking-wider text-ink uppercase transition-colors hover:bg-emerald-300"
              >
                Play on Phone
              </a>
            </div>

            <div className="hidden min-w-0 flex-col items-start sm:flex">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2.5 py-0.5 font-mono text-[10px] text-emerald-400 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Mobile-Exclusive Build
              </span>
              <p className="mt-2 font-sans text-sm font-semibold text-white">{title}</p>
              <p className="mt-1 max-w-[24ch] font-mono text-[11px] leading-relaxed text-fg-dim">
                Touch-only campaign game engineered for 3,400 concurrent mobile players.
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
                width={1200}
                height={750}
                loading="lazy"
                decoding="async"
                fetchPriority="low"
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
