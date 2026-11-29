import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon, Play, X } from 'lucide-react';
import { FactoryShowcaseConfig, FactoryStageItem } from '../types';
import { getPublishedFactoryShowcase } from '../config/navigationAndFactory';

interface FactoryShowcaseSectionProps {
  config?: FactoryShowcaseConfig | null;
  variant?: 'page' | 'menu' | 'preview';
  isDarkSurface?: boolean;
  compact?: boolean;
}

export const FactoryShowcaseSection: React.FC<FactoryShowcaseSectionProps> = ({
  config,
  variant = 'page',
  isDarkSurface = false,
  compact = false,
}) => {
  const effectiveConfig = useMemo(() => {
    if (variant === 'preview' && config) return config;
    return getPublishedFactoryShowcase(config);
  }, [config, variant]);

  const visibleStages = useMemo(
    () =>
      effectiveConfig.stages
        .filter((s) => s.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [effectiveConfig.stages]
  );

  const [selectedStageId, setSelectedStageId] = useState<string | null>(null);
  const [activeImageByStage, setActiveImageByStage] = useState<Record<string, number>>({});
  const [activeVideoStage, setActiveVideoStage] = useState<FactoryStageItem | null>(null);

  if (!effectiveConfig.enabled || visibleStages.length === 0) {
    return null;
  }

  const activeStage =
    visibleStages.find((s) => s.id === selectedStageId) || visibleStages[0];

  const getStageImageIdx = (stageId: string, length: number) => {
    if (length <= 1) return 0;
    const raw = activeImageByStage[stageId] ?? 0;
    return ((raw % length) + length) % length;
  };

  const cycleStageImage = (stageId: string, length: number, delta: number) => {
    if (length <= 1) return;
    setActiveImageByStage((prev) => {
      const curr = prev[stageId] ?? 0;
      return { ...prev, [stageId]: (((curr + delta) % length) + length) % length };
    });
  };

  const borderClass = isDarkSurface ? 'border-white/15' : 'border-[#E5E5E5]';
  const cardBgClass = isDarkSurface ? 'bg-white/[0.04]' : 'bg-white';
  const subtleBgClass = isDarkSurface ? 'bg-white/[0.06]' : 'bg-[#F7F7F5]';
  const mutedTextClass = isDarkSurface ? 'text-white/65' : 'text-neutral-600';
  const inkTextClass = isDarkSurface ? 'text-white' : 'text-black';

  const renderStageVisual = (stage: FactoryStageItem, aspectClass = 'aspect-[4/3]') => {
    const imgCount = stage.images.length;
    const currentIdx = getStageImageIdx(stage.id, imgCount);
    const activeImg = imgCount > 0 ? stage.images[currentIdx] : null;
    const hasVideo = Boolean(stage.videoUrl && stage.videoUrl.trim());

    return (
      <div className={`relative w-full ${aspectClass} overflow-hidden ${subtleBgClass} border-b ${borderClass}`}>
        {activeImg ? (
          <img
            src={activeImg.url}
            alt={activeImg.alt || `${stage.title} — CHOUDHARY & SONS factory stage`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            style={{
              objectPosition: `${activeImg.focalX}% ${activeImg.focalY}%`,
              transform: activeImg.zoom > 1 ? `scale(${activeImg.zoom})` : undefined,
            }}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col justify-between p-4 sm:p-5 bg-atelier-grid">
            <div className="flex items-center justify-between">
              <span className={`font-mono text-[10px] tracking-[0.18em] uppercase ${mutedTextClass}`}>
                STAGE {String(stage.stepNumber).padStart(2, '0')}
              </span>
              <ImageIcon className={`w-4 h-4 ${mutedTextClass} opacity-60`} />
            </div>
            <div>
              <p className={`font-display text-sm sm:text-base font-medium tracking-[-0.01em] ${inkTextClass}`}>
                {stage.title}
              </p>
              <p className={`mt-1 text-[11px] font-mono uppercase tracking-[0.1em] ${mutedTextClass}`}>
                Factory Floor Media Slot
              </p>
            </div>
          </div>
        )}

        {/* Stage number stamp */}
        <span
          className={`absolute top-2.5 left-2.5 px-2 py-0.5 text-[10px] font-mono font-semibold tracking-[0.16em] ${
            isDarkSurface
              ? 'bg-black/80 text-white border border-white/20'
              : 'bg-white/95 text-black border border-black/15'
          }`}
        >
          {String(stage.stepNumber).padStart(2, '0')}
        </span>

        {/* Optional Video Trigger */}
        {hasVideo && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveVideoStage(stage);
            }}
            aria-label={`Play stage video for ${stage.title}`}
            className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 bg-black/85 text-white text-[10px] font-mono uppercase tracking-[0.12em] hover:bg-black transition-colors cursor-pointer"
          >
            <Play className="w-3 h-3 fill-white" />
            <span>Video</span>
          </button>
        )}

        {/* Multi-image cycling controls */}
        {imgCount > 1 && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                cycleStageImage(stage.id, imgCount, -1);
              }}
              aria-label="Previous stage photo"
              className="absolute left-2 bottom-2 w-7 h-7 bg-black/75 text-white inline-flex items-center justify-center hover:bg-black transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                cycleStageImage(stage.id, imgCount, 1);
              }}
              aria-label="Next stage photo"
              className="absolute right-2 bottom-2 w-7 h-7 bg-black/75 text-white inline-flex items-center justify-center hover:bg-black transition-opacity opacity-90 sm:opacity-0 sm:group-hover:opacity-100 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <span className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-black/70 text-white text-[9px] font-mono tracking-[0.12em] tabular-nums">
              {currentIdx + 1}/{imgCount}
            </span>
          </>
        )}
      </div>
    );
  };

  return (
    <section
      aria-label={effectiveConfig.sectionTitle}
      className={
        variant === 'page'
          ? 'max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 border-t border-[#E5E5E5]'
          : compact
            ? 'space-y-5'
            : 'space-y-6'
      }
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className={`text-[10px] font-mono uppercase tracking-[0.2em] ${mutedTextClass}`}>
            {effectiveConfig.sectionKicker}
          </p>
          <h2
            className={`mt-1.5 font-display font-semibold tracking-[-0.02em] ${inkTextClass} ${
              compact ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
            }`}
          >
            {effectiveConfig.sectionTitle}
          </h2>
          {effectiveConfig.sectionSubtitle && (
            <p className={`mt-2 text-xs sm:text-sm leading-relaxed ${mutedTextClass}`}>
              {effectiveConfig.sectionSubtitle}
            </p>
          )}
        </div>
        <div className={`text-[11px] font-mono uppercase tracking-[0.14em] ${mutedTextClass} shrink-0`}>
          {visibleStages.length} Production {visibleStages.length === 1 ? 'Stage' : 'Stages'}
        </div>
      </div>

      {/* Layout 1: Editorial Cards Grid */}
      {effectiveConfig.layout === 'editorial-cards' && (
        <div
          className={`grid gap-4 ${
            compact
              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {visibleStages.map((stage) => {
            const isSelected = activeStage?.id === stage.id;
            return (
              <article
                key={stage.id}
                onClick={() => setSelectedStageId(stage.id)}
                className={`group border ${cardBgClass} transition-colors cursor-pointer flex flex-col ${
                  isSelected
                    ? isDarkSurface
                      ? 'border-white'
                      : 'border-black'
                    : `${borderClass} hover:border-neutral-500`
                }`}
              >
                {renderStageVisual(stage, compact ? 'aspect-[16/10]' : 'aspect-[4/3]')}
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className={`font-display text-sm sm:text-base font-semibold ${inkTextClass}`}>
                      {stage.title}
                    </h3>
                    {stage.description && (
                      <p className={`mt-1.5 text-xs leading-relaxed line-clamp-3 ${mutedTextClass}`}>
                        {stage.description}
                      </p>
                    )}
                  </div>
                  {(stage.images.length > 0 || stage.videoUrl) && (
                    <div className={`pt-2 border-t ${borderClass} flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.12em] ${mutedTextClass}`}>
                      <span>
                        {stage.images.length} {stage.images.length === 1 ? 'Photo' : 'Photos'}
                      </span>
                      {stage.videoUrl && (
                        <span className="inline-flex items-center gap-1">
                          <Film className="w-3 h-3" />
                          Stage Reel
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Layout 2: Interactive Architectural Timeline */}
      {effectiveConfig.layout === 'timeline' && activeStage && (
        <div className={`grid grid-cols-1 lg:grid-cols-12 border ${borderClass} ${cardBgClass}`}>
          <div className={`lg:col-span-5 border-b lg:border-b-0 lg:border-r ${borderClass} divide-y ${
            isDarkSurface ? 'divide-white/10' : 'divide-[#EFEFEF]'
          }`}>
            {visibleStages.map((stage) => {
              const isSelected = activeStage.id === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    isSelected
                      ? isDarkSurface
                        ? 'bg-white text-black'
                        : 'bg-black text-white'
                      : isDarkSurface
                        ? 'hover:bg-white/[0.06] text-white'
                        : 'hover:bg-[#FAFAFA] text-black'
                  }`}
                >
                  <span className="font-mono text-[11px] pt-0.5 tabular-nums opacity-70 shrink-0">
                    {String(stage.stepNumber).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-semibold truncate">{stage.title}</p>
                    <p
                      className={`text-[11px] line-clamp-1 mt-0.5 ${
                        isSelected
                          ? isDarkSurface
                            ? 'text-neutral-700'
                            : 'text-neutral-300'
                          : mutedTextClass
                      }`}
                    >
                      {stage.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 flex flex-col">
            <div className="group">{renderStageVisual(activeStage, 'aspect-[16/10]')}</div>
            <div className="p-5 sm:p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`font-mono text-[11px] uppercase tracking-[0.16em] ${mutedTextClass}`}>
                  Stage {String(activeStage.stepNumber).padStart(2, '0')} of {visibleStages.length}
                </span>
                {activeStage.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setActiveVideoStage(activeStage)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 border text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer ${
                      isDarkSurface
                        ? 'border-white/30 text-white hover:bg-white hover:text-black'
                        : 'border-black text-black hover:bg-black hover:text-white'
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    <span>Watch Stage Clip</span>
                  </button>
                )}
              </div>
              <h3 className={`font-display text-xl sm:text-2xl font-semibold ${inkTextClass}`}>
                {activeStage.title}
              </h3>
              <p className={`text-xs sm:text-sm leading-relaxed ${mutedTextClass}`}>
                {activeStage.description}
              </p>

              {activeStage.images.length > 1 && (
                <div className="pt-2 flex items-center gap-2 overflow-x-auto">
                  {activeStage.images.map((img, i) => {
                    const currentIdx = getStageImageIdx(activeStage.id, activeStage.images.length);
                    return (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() =>
                          setActiveImageByStage((prev) => ({ ...prev, [activeStage.id]: i }))
                        }
                        className={`w-16 h-12 shrink-0 overflow-hidden border cursor-pointer ${
                          currentIdx === i
                            ? isDarkSurface
                              ? 'border-white'
                              : 'border-black'
                            : borderClass
                        }`}
                      >
                        <img
                          src={img.url}
                          alt={img.alt || `${activeStage.title} view ${i + 1}`}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Layout 3: Horizontal Snap Strip */}
      {effectiveConfig.layout === 'horizontal-strip' && (
        <div className="flex gap-4 overflow-x-auto pb-2 snap-x snap-mandatory">
          {visibleStages.map((stage) => (
            <article
              key={stage.id}
              className={`group snap-start shrink-0 w-[260px] sm:w-[300px] border ${borderClass} ${cardBgClass} flex flex-col`}
            >
              {renderStageVisual(stage, 'aspect-[4/3]')}
              <div className="p-4 space-y-1.5">
                <h3 className={`font-display text-sm font-semibold ${inkTextClass}`}>
                  {stage.title}
                </h3>
                {stage.description && (
                  <p className={`text-xs leading-relaxed line-clamp-3 ${mutedTextClass}`}>
                    {stage.description}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Lazy Video Lightbox Modal */}
      {activeVideoStage && activeVideoStage.videoUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${activeVideoStage.title} manufacturing video`}
          onClick={() => setActiveVideoStage(null)}
          className="cs-backdrop-fade fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cs-modal-pop w-full max-w-3xl bg-[#0D0D0D] text-white border border-white/20 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-white/15 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-400">
                  Stage {String(activeVideoStage.stepNumber).padStart(2, '0')} · Manufacturing Reel
                </p>
                <p className="text-sm font-semibold text-white">{activeVideoStage.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideoStage(null)}
                aria-label="Close stage video"
                className="w-8 h-8 inline-flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="aspect-video bg-black flex items-center justify-center">
              <video
                src={activeVideoStage.videoUrl}
                controls
                autoPlay
                preload="none"
                playsInline
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
