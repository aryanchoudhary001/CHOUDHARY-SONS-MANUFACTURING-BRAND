import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Crop,
  Eye,
  EyeOff,
  Factory,
  Film,
  FolderOpen,
  GripVertical,
  History,
  Image as ImageIcon,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BrandSettings,
  Category,
  FactoryMediaCropRatio,
  FactoryShowcaseConfig,
  FactoryShowcaseLayout,
  FactoryStageImage,
  FactoryStageItem,
  HeroBanner,
  Product,
} from '../../types';
import {
  buildFactoryCropUrl,
  getDraftFactoryShowcase,
  getPublishedFactoryShowcase,
  normalizeFactoryShowcaseConfig,
  normalizeFactoryShowcaseSnapshot,
} from '../../config/navigationAndFactory';
import {
  deleteImageFromCloudinary,
  uploadImageToCloudinary,
  uploadVideoToCloudinary,
} from '../../lib/cloudinary';
import {
  publishFactoryShowcaseToFirestore,
  restoreFactoryShowcaseToFirestore,
  saveFactoryShowcaseDraftToFirestore,
} from '../../lib/firestoreService';
import { CloudinaryImagePickerModal } from './CloudinaryImagePickerModal';
import { FactoryShowcaseSection } from '../FactoryShowcaseSection';

interface FactoryShowcaseStudioPanelProps {
  brandSettings: BrandSettings;
  banners?: HeroBanner[];
  products?: Product[];
  categories?: Category[];
  onNotify: (message: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const CROP_RATIOS: { id: FactoryMediaCropRatio; label: string; hint: string }[] = [
  { id: 'original', label: 'Original', hint: 'Unmodified aspect' },
  { id: '4:3', label: '4:3 Classic', hint: 'Balanced card' },
  { id: '16:9', label: '16:9 Wide', hint: 'Cinema floor' },
  { id: '1:1', label: '1:1 Square', hint: 'Compact detail' },
  { id: '4:5', label: '4:5 Portrait', hint: 'Editorial frame' },
];

const LAYOUT_OPTIONS: { id: FactoryShowcaseLayout; label: string; desc: string }[] = [
  {
    id: 'editorial-cards',
    label: 'Editorial Cards Grid',
    desc: '3-column numbered process grid with multi-photo cycling & video badge.',
  },
  {
    id: 'timeline',
    label: 'Interactive Timeline',
    desc: 'Left vertical step index paired with a large active stage inspector.',
  },
  {
    id: 'horizontal-strip',
    label: 'Horizontal Lookbook Strip',
    desc: 'Scrollable horizontal factory stage reel suited for compact menus.',
  },
];

function isValidHttpsVideoUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return /^https:\/\/.+/i.test(trimmed);
}

export const FactoryShowcaseStudioPanel: React.FC<FactoryShowcaseStudioPanelProps> = ({
  brandSettings,
  banners = [],
  products = [],
  categories = [],
  onNotify,
  onDirtyChange,
}) => {
  const storedConfig = useMemo(
    () => normalizeFactoryShowcaseConfig(brandSettings.factoryShowcase),
    [brandSettings.factoryShowcase]
  );

  const [draft, setDraft] = useState<FactoryShowcaseConfig>(() =>
    getDraftFactoryShowcase(brandSettings.factoryShowcase)
  );
  const [selectedStageId, setSelectedStageId] = useState<string>(
    () => getDraftFactoryShowcase(brandSettings.factoryShowcase).stages[0]?.id || ''
  );
  const [savingDraft, setSavingDraft] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [deleteStageTarget, setDeleteStageTarget] = useState<FactoryStageItem | null>(null);
  const [cropEditor, setCropEditor] = useState<{ stageId: string; imageId: string } | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadLabel, setUploadLabel] = useState('');
  const [dragStageId, setDragStageId] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const savedBaseline = useMemo(
    () => JSON.stringify(normalizeFactoryShowcaseSnapshot(getDraftFactoryShowcase(storedConfig))),
    [storedConfig]
  );

  const isDirty = useMemo(
    () => JSON.stringify(normalizeFactoryShowcaseSnapshot(draft)) !== savedBaseline,
    [draft, savedBaseline]
  );

  useEffect(() => {
    onDirtyChange?.(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    if (!isDirty) {
      const next = getDraftFactoryShowcase(storedConfig);
      setDraft(next);
      if (next.stages.length > 0 && !next.stages.some((s) => s.id === selectedStageId)) {
        setSelectedStageId(next.stages[0].id);
      }
    }
  }, [storedConfig, isDirty, selectedStageId]);

  const activeStage = useMemo(
    () => draft.stages.find((s) => s.id === selectedStageId) || draft.stages[0] || null,
    [draft.stages, selectedStageId]
  );

  const updateStage = (stageId: string, updater: (prev: FactoryStageItem) => FactoryStageItem) => {
    setDraft((prev) => ({
      ...prev,
      stages: prev.stages.map((s) => (s.id === stageId ? updater(s) : s)),
    }));
  };

  const resequenceStages = (list: FactoryStageItem[]): FactoryStageItem[] =>
    list.map((stage, idx) => ({
      ...stage,
      stepNumber: idx + 1,
      sortOrder: idx + 1,
    }));

  const handleAddStage = () => {
    const newId = `stage-${Date.now().toString(36)}`;
    const nextNum = draft.stages.length + 1;
    const created: FactoryStageItem = {
      id: newId,
      stepNumber: nextNum,
      title: `Manufacturing Stage ${nextNum}`,
      description: 'Describe fabric checks, craftsmanship standards, and tolerances for this stage.',
      images: [],
      videoUrl: '',
      videoPublicId: '',
      visible: true,
      sortOrder: nextNum,
    };
    setDraft((prev) => ({
      ...prev,
      stages: resequenceStages([...prev.stages, created]),
    }));
    setSelectedStageId(newId);
    onNotify('Added new factory stage to draft.');
  };

  const handleMoveStage = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= draft.stages.length) return;
    setDraft((prev) => {
      const copy = [...prev.stages];
      const [moved] = copy.splice(index, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...prev, stages: resequenceStages(copy) };
    });
  };

  const handleStageDrop = (targetId: string) => {
    if (!dragStageId || dragStageId === targetId) {
      setDragStageId(null);
      return;
    }
    setDraft((prev) => {
      const fromIdx = prev.stages.findIndex((s) => s.id === dragStageId);
      const toIdx = prev.stages.findIndex((s) => s.id === targetId);
      if (fromIdx < 0 || toIdx < 0) return prev;
      const copy = [...prev.stages];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return { ...prev, stages: resequenceStages(copy) };
    });
    setDragStageId(null);
  };

  const handleConfirmDeleteStage = () => {
    if (!deleteStageTarget) return;
    setDraft((prev) => {
      const remaining = resequenceStages(
        prev.stages.filter((s) => s.id !== deleteStageTarget.id)
      );
      if (selectedStageId === deleteStageTarget.id) {
        setSelectedStageId(remaining[0]?.id || '');
      }
      return { ...prev, stages: remaining };
    });
    onNotify(`Removed stage "${deleteStageTarget.title}" from draft.`);
    setDeleteStageTarget(null);
  };

  const handleUploadStageImages = async (files: FileList | null) => {
    if (!files || !activeStage) return;
    const validFiles = Array.from(files).slice(0, Math.max(0, 8 - activeStage.images.length));
    if (validFiles.length === 0) {
      onNotify('Maximum 8 photos allowed per manufacturing stage.');
      return;
    }
    setUploadingImage(true);
    try {
      const uploadedList: FactoryStageImage[] = [];
      for (const file of validFiles) {
        const asset = await uploadImageToCloudinary('factory', file, (info) => {
          setUploadLabel(info.label);
        });
        uploadedList.push({
          id: `fimg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          url: asset.url,
          originalUrl: asset.url,
          publicId: asset.publicId,
          alt: `${activeStage.title} — CHOUDHARY & SONS`,
          focalX: 50,
          focalY: 50,
          cropRatio: '4:3',
          zoom: 1,
        });
      }
      updateStage(activeStage.id, (prev) => ({
        ...prev,
        images: [...prev.images, ...uploadedList].slice(0, 8),
      }));
      onNotify(`Uploaded ${uploadedList.length} stage ${uploadedList.length === 1 ? 'photo' : 'photos'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to upload factory photo.');
    } finally {
      setUploadingImage(false);
      setUploadLabel('');
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handlePickFromLibrary = (asset: { url: string; publicId: string }) => {
    if (!activeStage) return;
    if (activeStage.images.length >= 8) {
      onNotify('Maximum 8 photos allowed per stage.');
      return;
    }
    const nextImg: FactoryStageImage = {
      id: `fimg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      url: buildFactoryCropUrl(asset.url, '4:3', 50, 50),
      originalUrl: asset.url,
      publicId: asset.publicId,
      alt: `${activeStage.title} — CHOUDHARY & SONS`,
      focalX: 50,
      focalY: 50,
      cropRatio: '4:3',
      zoom: 1,
    };
    updateStage(activeStage.id, (prev) => ({
      ...prev,
      images: [...prev.images, nextImg].slice(0, 8),
    }));
    setPickerOpen(false);
    onNotify('Added photo from Cloudinary library.');
  };

  const handleRemoveStageImage = async (stageId: string, img: FactoryStageImage) => {
    updateStage(stageId, (prev) => ({
      ...prev,
      images: prev.images.filter((i) => i.id !== img.id),
    }));
    if (img.publicId && img.publicId.startsWith('choudhary-sons/factory')) {
      try {
        await deleteImageFromCloudinary(img.publicId, 'image');
      } catch {
        // Non-blocking cleanup
      }
    }
  };

  const handleMoveStageImage = (stageId: string, idx: number, delta: -1 | 1) => {
    updateStage(stageId, (prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.images.length) return prev;
      const copy = [...prev.images];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return { ...prev, images: copy };
    });
  };

  const handleUploadStageVideo = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file || !activeStage) return;
    setUploadingVideo(true);
    try {
      const asset = await uploadVideoToCloudinary('factory', file, (info) => {
        setUploadLabel(info.label);
      });
      updateStage(activeStage.id, (prev) => ({
        ...prev,
        videoUrl: asset.url,
        videoPublicId: asset.publicId,
      }));
      onNotify(`Uploaded stage video for "${activeStage.title}".`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to upload stage video.');
    } finally {
      setUploadingVideo(false);
      setUploadLabel('');
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleRemoveStageVideo = async (stage: FactoryStageItem) => {
    updateStage(stage.id, (prev) => ({
      ...prev,
      videoUrl: '',
      videoPublicId: '',
    }));
    if (stage.videoPublicId && stage.videoPublicId.startsWith('choudhary-sons/factory')) {
      try {
        await deleteImageFromCloudinary(stage.videoPublicId, 'video');
      } catch {
        // Non-blocking cleanup
      }
    }
  };

  const validateBeforePersist = (): boolean => {
    if (!draft.sectionTitle.trim()) {
      onNotify('Section Title cannot be empty.');
      return false;
    }
    if (draft.stages.length === 0) {
      onNotify('Add at least one manufacturing stage before saving.');
      return false;
    }
    for (const s of draft.stages) {
      if (!s.title.trim()) {
        onNotify(`Stage #${s.stepNumber} requires a title.`);
        return false;
      }
      if (s.videoUrl && !isValidHttpsVideoUrl(s.videoUrl)) {
        onNotify(`Stage "${s.title}" video URL must start with https://.`);
        return false;
      }
    }
    return true;
  };

  const handleSaveDraft = async () => {
    if (!validateBeforePersist()) return;
    setSavingDraft(true);
    try {
      const saved = await saveFactoryShowcaseDraftToFirestore(storedConfig, draft);
      setDraft(getDraftFactoryShowcase(saved));
      onNotify('Factory showcase draft saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save factory showcase draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const handlePublishLive = async () => {
    if (!validateBeforePersist()) return;
    setPublishing(true);
    try {
      const published = await publishFactoryShowcaseToFirestore(storedConfig, draft);
      setDraft(getDraftFactoryShowcase(published));
      onNotify('Factory & Manufacturing Showcase published live to storefront and Menu.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish factory showcase.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRestorePrevious = async () => {
    if (!storedConfig.previousPublished) return;
    setRestoring(true);
    try {
      const restored = await restoreFactoryShowcaseToFirestore(storedConfig);
      if (restored) {
        setDraft(getDraftFactoryShowcase(restored));
        onNotify('Restored previous published Factory Showcase version.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to restore previous published version.');
    } finally {
      setRestoring(false);
    }
  };

  const activeCropImage = useMemo(() => {
    if (!cropEditor) return null;
    const stage = draft.stages.find((s) => s.id === cropEditor.stageId);
    const img = stage?.images.find((i) => i.id === cropEditor.imageId);
    if (!stage || !img) return null;
    return { stage, img };
  }, [cropEditor, draft.stages]);

  const updateCropImage = (patch: Partial<FactoryStageImage>) => {
    if (!activeCropImage) return;
    const { stage, img } = activeCropImage;
    const nextRatio = patch.cropRatio ?? img.cropRatio;
    const nextFocalX = patch.focalX ?? img.focalX;
    const nextFocalY = patch.focalY ?? img.focalY;
    const orig = img.originalUrl || img.url;
    const recomputedUrl = buildFactoryCropUrl(orig, nextRatio, nextFocalX, nextFocalY);

    updateStage(stage.id, (prev) => ({
      ...prev,
      images: prev.images.map((item) =>
        item.id === img.id
          ? {
              ...item,
              ...patch,
              cropRatio: nextRatio,
              focalX: nextFocalX,
              focalY: nextFocalY,
              url: recomputedUrl || item.url,
            }
          : item
      ),
    }));
  };

  const hasDraftPending = Boolean(storedConfig.draftState) || isDirty;
  const canRestore = Boolean(storedConfig.previousPublished);

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Studio Action Header */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
              <Factory className="w-3.5 h-3.5" />
              Manufacturing Showcase Studio
            </span>
            <span
              className={`px-2 py-0.5 text-[10px] font-mono uppercase tracking-[0.14em] border ${
                hasDraftPending
                  ? 'bg-amber-50 border-amber-300 text-amber-900'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              {hasDraftPending ? 'Unpublished Draft' : 'Published Live'}
            </span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-black">
            Factory &amp; Production Showcase
          </h1>
          <p className="mt-1 text-xs text-neutral-500">
            Configure the 9-stage garment workflow displayed inside the Navigation Menu and About CHOUDHARY &amp; SONS page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.1em] text-black hover:border-black transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Live Preview</span>
          </button>

          {canRestore && (
            <button
              type="button"
              disabled={restoring}
              onClick={handleRestorePrevious}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.1em] text-neutral-700 hover:border-black hover:text-black transition-colors cursor-pointer disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5" />
              <span>{restoring ? 'Restoring...' : 'Restore Previous'}</span>
            </button>
          )}

          <button
            type="button"
            disabled={savingDraft}
            onClick={handleSaveDraft}
            className="inline-flex items-center gap-2 px-4 py-2 border border-black text-xs font-semibold uppercase tracking-[0.1em] text-black hover:bg-neutral-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingDraft ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handlePublishLive}
            className="inline-flex items-center gap-2 px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-neutral-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish Live'}</span>
          </button>
        </div>
      </div>

      {/* Section Copy & Layout */}
      <div className="bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] pb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-black">
              Section Heading &amp; Presentation Layout
            </h2>
            <p className="text-xs text-neutral-500">
              Changes appear in the storefront Menu Showcase and About Us page upon publishing.
            </p>
          </div>
          <label className="inline-flex items-center gap-2.5 text-xs font-medium text-black cursor-pointer">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-4 h-4 accent-black"
            />
            <span>Enable Factory Showcase</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
              Section Kicker
            </label>
            <input
              type="text"
              value={draft.sectionKicker}
              onChange={(e) => setDraft((prev) => ({ ...prev, sectionKicker: e.target.value }))}
              placeholder="IN-HOUSE MANUFACTURING FLOOR"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
              Section Title
            </label>
            <input
              type="text"
              value={draft.sectionTitle}
              onChange={(e) => setDraft((prev) => ({ ...prev, sectionTitle: e.target.value }))}
              placeholder="FROM FABRIC TO FINISHED UNIFORM"
              className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
            Section Subtitle
          </label>
          <textarea
            rows={2}
            value={draft.sectionSubtitle}
            onChange={(e) => setDraft((prev) => ({ ...prev, sectionSubtitle: e.target.value }))}
            className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none resize-y"
          />
        </div>

        <div>
          <span className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-2">
            Showcase Display Layout
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LAYOUT_OPTIONS.map((opt) => {
              const selected = draft.layout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, layout: opt.id }))}
                  className={`p-3.5 border text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-black bg-black text-white'
                      : 'border-[#E5E5E5] bg-[#FAFAFA] text-black hover:border-neutral-500'
                  }`}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.08em]">{opt.label}</p>
                  <p
                    className={`mt-1 text-[11px] leading-relaxed ${
                      selected ? 'text-neutral-300' : 'text-neutral-500'
                    }`}
                  >
                    {opt.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Stage List + Stage Detail Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Reorderable Stages List */}
        <div className="lg:col-span-5 bg-white border border-[#E5E5E5] overflow-hidden">
          <div className="px-4 py-3.5 border-b border-[#EFEFEF] flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                Production Sequence
              </p>
              <p className="text-sm font-semibold text-black">
                {draft.stages.length} Manufacturing Stages
              </p>
            </div>
            <button
              type="button"
              onClick={handleAddStage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Stage</span>
            </button>
          </div>

          <div className="divide-y divide-[#EFEFEF] max-h-[680px] overflow-y-auto">
            {draft.stages.map((stage, idx) => {
              const selected = activeStage?.id === stage.id;
              return (
                <div
                  key={stage.id}
                  draggable
                  onDragStart={() => setDragStageId(stage.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleStageDrop(stage.id)}
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`px-3.5 py-3 flex items-center gap-2.5 cursor-pointer transition-colors ${
                    selected ? 'bg-black text-white' : 'bg-white text-black hover:bg-[#FAFAFA]'
                  }`}
                >
                  <GripVertical
                    className={`w-4 h-4 shrink-0 cursor-grab ${
                      selected ? 'text-neutral-400' : 'text-neutral-400'
                    }`}
                  />
                  <span className="font-mono text-[11px] tabular-nums w-6 shrink-0 opacity-75">
                    {String(stage.stepNumber).padStart(2, '0')}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate">{stage.title}</p>
                    <p
                      className={`text-[10px] font-mono mt-0.5 ${
                        selected ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {stage.images.length} {stage.images.length === 1 ? 'photo' : 'photos'}
                      {stage.videoUrl ? ' · Video attached' : ''}
                      {!stage.visible ? ' · Hidden' : ''}
                    </p>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStage(idx, -1)}
                      aria-label="Move stage up"
                      className={`p-1 disabled:opacity-30 cursor-pointer ${
                        selected ? 'hover:bg-white/15' : 'hover:bg-neutral-200'
                      }`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.stages.length - 1}
                      onClick={() => handleMoveStage(idx, 1)}
                      aria-label="Move stage down"
                      className={`p-1 disabled:opacity-30 cursor-pointer ${
                        selected ? 'hover:bg-white/15' : 'hover:bg-neutral-200'
                      }`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateStage(stage.id, (prev) => ({ ...prev, visible: !prev.visible }))
                      }
                      aria-label={stage.visible ? 'Hide stage' : 'Show stage'}
                      className={`p-1 cursor-pointer ${
                        selected ? 'hover:bg-white/15' : 'hover:bg-neutral-200'
                      }`}
                    >
                      {stage.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 opacity-60" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={draft.stages.length <= 1}
                      onClick={() => setDeleteStageTarget(stage)}
                      aria-label="Delete stage"
                      className={`p-1 disabled:opacity-30 cursor-pointer ${
                        selected
                          ? 'text-red-300 hover:bg-red-500/20'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Active Stage Media, Copy & Video Editor */}
        <div className="lg:col-span-7 bg-white border border-[#E5E5E5] p-5 sm:p-6 space-y-6">
          {activeStage ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEFEF] pb-4">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                    Editing Stage {String(activeStage.stepNumber).padStart(2, '0')}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-black">
                    {activeStage.title}
                  </h3>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-black cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeStage.visible}
                    onChange={(e) =>
                      updateStage(activeStage.id, (prev) => ({
                        ...prev,
                        visible: e.target.checked,
                      }))
                    }
                    className="w-4 h-4 accent-black"
                  />
                  <span>Visible on Storefront</span>
                </label>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
                    Stage Title
                  </label>
                  <input
                    type="text"
                    value={activeStage.title}
                    onChange={(e) =>
                      updateStage(activeStage.id, (prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1.5">
                    Process Description
                  </label>
                  <textarea
                    rows={3}
                    value={activeStage.description}
                    onChange={(e) =>
                      updateStage(activeStage.id, (prev) => ({
                        ...prev,
                        description: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-sm focus:border-black focus:outline-none resize-y"
                  />
                </div>
              </div>

              {/* Multi-Image Manager */}
              <div className="space-y-3 pt-2 border-t border-[#EFEFEF]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-black">
                      Stage Photographs ({activeStage.images.length}/8)
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Upload real factory floor photos, adjust crop ratios &amp; focal points, or pick from Cloudinary.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      multiple
                      className="hidden"
                      onChange={(e) => handleUploadStageImages(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={uploadingImage || activeStage.images.length >= 8}
                      onClick={() => imageInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-black text-white text-[11px] font-semibold uppercase tracking-[0.1em] hover:bg-neutral-800 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingImage ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload Photos</span>
                    </button>
                    <button
                      type="button"
                      disabled={activeStage.images.length >= 8}
                      onClick={() => setPickerOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4D4D4] text-[11px] font-semibold uppercase tracking-[0.1em] text-black hover:border-black cursor-pointer disabled:opacity-50"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Cloudinary Library</span>
                    </button>
                  </div>
                </div>

                {(uploadingImage || uploadingVideo) && uploadLabel && (
                  <p className="text-[11px] font-mono text-neutral-600 bg-[#F8F8F8] border border-[#E5E5E5] px-3 py-2">
                    {uploadLabel}
                  </p>
                )}

                {activeStage.images.length === 0 ? (
                  <div className="p-6 border border-dashed border-[#D4D4D4] bg-[#FAFAFA] text-center">
                    <ImageIcon className="w-6 h-6 text-neutral-400 mx-auto" />
                    <p className="mt-2 text-xs font-medium text-neutral-700">
                      No real factory photographs attached yet
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500">
                      While empty, the storefront displays a clean numbered architectural placeholder.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeStage.images.map((img, idx) => (
                      <div
                        key={img.id}
                        className="border border-[#E5E5E5] bg-[#FAFAFA] overflow-hidden flex flex-col"
                      >
                        <div className="relative aspect-[4/3] bg-neutral-200 overflow-hidden">
                          <img
                            src={img.url}
                            alt={img.alt || activeStage.title}
                            referrerPolicy="no-referrer"
                            style={{
                              objectPosition: `${img.focalX}% ${img.focalY}%`,
                              transform: img.zoom > 1 ? `scale(${img.zoom})` : undefined,
                            }}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 text-white text-[10px] font-mono">
                            #{idx + 1} · {img.cropRatio}
                          </span>
                        </div>
                        <div className="p-2.5 flex items-center justify-between gap-2 bg-white border-t border-[#E5E5E5]">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveStageImage(activeStage.id, idx, -1)}
                              aria-label="Move photo left"
                              className="p-1.5 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === activeStage.images.length - 1}
                              onClick={() => handleMoveStageImage(activeStage.id, idx, 1)}
                              aria-label="Move photo right"
                              className="p-1.5 border border-[#E5E5E5] hover:border-black disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => setCropEditor({ stageId: activeStage.id, imageId: img.id })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#D4D4D4] text-[10px] font-semibold uppercase tracking-[0.08em] hover:border-black cursor-pointer"
                          >
                            <Crop className="w-3 h-3" />
                            <span>Crop &amp; Focus</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveStageImage(activeStage.id, img)}
                            aria-label="Remove photo"
                            className="p-1.5 text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Stage Video */}
              <div className="space-y-3 pt-4 border-t border-[#EFEFEF]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-[0.1em] text-black flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5" />
                      <span>Optional Stage Video Clip</span>
                    </h4>
                    <p className="text-[11px] text-neutral-500">
                      Attach an MP4/WebM clip (lazy-loaded only when a visitor clicks Video).
                    </p>
                  </div>
                  <div>
                    <input
                      ref={videoInputRef}
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="hidden"
                      onChange={(e) => handleUploadStageVideo(e.target.files)}
                    />
                    <button
                      type="button"
                      disabled={uploadingVideo}
                      onClick={() => videoInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#D4D4D4] text-[11px] font-semibold uppercase tracking-[0.1em] text-black hover:border-black cursor-pointer disabled:opacity-50"
                    >
                      {uploadingVideo ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>Upload MP4/WebM</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={activeStage.videoUrl || ''}
                    onChange={(e) =>
                      updateStage(activeStage.id, (prev) => ({ ...prev, videoUrl: e.target.value }))
                    }
                    placeholder="https://res.cloudinary.com/.../stage-clip.mp4"
                    className="flex-1 px-3 py-2 border border-[#D4D4D4] text-xs font-mono focus:border-black focus:outline-none"
                  />
                  {activeStage.videoUrl && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStageVideo(activeStage)}
                      className="px-3 py-2 border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 cursor-pointer"
                    >
                      Clear Video
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <p className="text-xs text-neutral-500">Select or add a stage to edit.</p>
          )}
        </div>
      </div>

      {/* Built-in Crop & Focal Framing Modal */}
      {activeCropImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Crop and Focal Point Editor"
          className="fixed inset-0 z-[75] bg-black/60 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E5] w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  {activeCropImage.stage.title}
                </p>
                <h3 className="font-display text-base font-semibold text-black">
                  Crop Ratio &amp; Focal Point Editor
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCropEditor(null)}
                className="p-1.5 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-2">
                  Click image to set focal crosshair ({Math.round(activeCropImage.img.focalX)}%,{' '}
                  {Math.round(activeCropImage.img.focalY)}%)
                </p>
                <div
                  onClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const fx = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100));
                    const fy = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100));
                    updateCropImage({ focalX: Math.round(fx), focalY: Math.round(fy) });
                  }}
                  className="relative aspect-[4/3] bg-neutral-100 border border-[#E5E5E5] overflow-hidden cursor-crosshair select-none"
                >
                  <img
                    src={activeCropImage.img.url}
                    alt={activeCropImage.img.alt || 'Stage crop preview'}
                    referrerPolicy="no-referrer"
                    style={{
                      objectPosition: `${activeCropImage.img.focalX}% ${activeCropImage.img.focalY}%`,
                      transform:
                        activeCropImage.img.zoom > 1
                          ? `scale(${activeCropImage.img.zoom})`
                          : undefined,
                    }}
                    className="w-full h-full object-cover"
                  />
                  <span
                    style={{
                      left: `${activeCropImage.img.focalX}%`,
                      top: `${activeCropImage.img.focalY}%`,
                    }}
                    className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white bg-black/50 shadow pointer-events-none"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-2">
                    Crop Aspect Ratio
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CROP_RATIOS.map((ratio) => {
                      const active = activeCropImage.img.cropRatio === ratio.id;
                      return (
                        <button
                          key={ratio.id}
                          type="button"
                          onClick={() => updateCropImage({ cropRatio: ratio.id })}
                          className={`px-2.5 py-2 border text-left text-xs cursor-pointer ${
                            active
                              ? 'bg-black text-white border-black'
                              : 'bg-white text-black border-[#D4D4D4] hover:border-black'
                          }`}
                        >
                          <p className="font-semibold">{ratio.label}</p>
                          <p className={`text-[10px] ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                            {ratio.hint}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-neutral-600 mb-1">
                    <span>Zoom Framing</span>
                    <span>{activeCropImage.img.zoom.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2}
                    step={0.05}
                    value={activeCropImage.img.zoom}
                    onChange={(e) => updateCropImage({ zoom: Number(e.target.value) })}
                    className="w-full accent-black"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-1">
                    Accessible Alt Text
                  </label>
                  <input
                    type="text"
                    value={activeCropImage.img.alt || ''}
                    onChange={(e) => updateCropImage({ alt: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4] text-xs focus:border-black focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => updateCropImage({ focalX: 50, focalY: 50, zoom: 1, cropRatio: 'original' })}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-600 hover:text-black cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Framing</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCropEditor(null)}
                    className="px-4 py-2 bg-black text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Stage Confirmation Modal */}
      {deleteStageTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Stage Deletion"
          className="fixed inset-0 z-[75] bg-black/55 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E5] w-full max-w-md p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-semibold text-black">
              Delete &ldquo;{deleteStageTarget.title}&rdquo;?
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              This removes stage #{deleteStageTarget.stepNumber} from your current draft and renumbers the remaining steps. Previously published storefront content remains live until you click Publish Live.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteStageTarget(null)}
                className="px-4 py-2 border border-[#D4D4D4] text-xs font-semibold uppercase tracking-[0.1em] text-black hover:border-black cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStage}
                className="px-4 py-2 bg-red-600 text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-red-700 cursor-pointer"
              >
                Delete Stage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Factory Showcase Preview"
          className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#E5E5E5] w-full max-w-6xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#EFEFEF] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-neutral-500">
                  Live Storefront Preview (Includes Unsaved Draft Changes)
                </p>
                <p className="text-sm font-semibold text-black">{draft.sectionTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-2 text-neutral-500 hover:text-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto bg-white">
              <FactoryShowcaseSection config={draft} variant="preview" />
            </div>
          </div>
        </div>
      )}

      {/* Cloudinary Library Picker */}
      <CloudinaryImagePickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={handlePickFromLibrary}
        defaultFolder="factory"
        title="Select or Upload Factory Photograph"
        subtitle="Pick an existing factory floor asset from Cloudinary or upload a high-resolution photo."
        banners={banners}
        products={products}
        categories={categories}
        brandSettings={brandSettings}
      />
    </div>
  );
};
