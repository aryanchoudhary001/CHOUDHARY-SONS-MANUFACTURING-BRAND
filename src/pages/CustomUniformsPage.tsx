import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  HelpCircle,
  ImagePlus,
  Layers,
  Loader2,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Ruler,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { CustomUniformPreviewCanvas } from '../components/customizer/CustomUniformPreviewCanvas';
import {
  CUSTOM_AUTH_RETURN_KEY,
  CUSTOM_UNIFORM_DRAFT_STORAGE_KEY,
  createInitialCustomUniformDraft,
  normalizeCustomUniformStudioConfig,
} from '../config/customUniformStudio';
import {
  deleteCustomerLogoFromCloudinary,
  uploadCustomerLogoToCloudinary,
} from '../lib/cloudinary';
import { saveUniformDesignToFirestore } from '../lib/firestoreService';
import { validateCustomerLogoFile } from '../lib/imageFileValidation';
import {
  BrandSettings,
  CustomBrandingPlacementItem,
  CustomColorZoneId,
  CustomDesignSnapshot,
  CustomPlacementZoneId,
  CustomerProfile,
  PageRoute,
  SavedUniformDesign,
} from '../types';

export interface CustomUniformEnquiryPayload {
  source: 'Custom Uniforms';
  companyName: string;
  contactPerson: string;
  phone: string;
  email: string;
  industry: string;
  productRequirement: string;
  quantity: string;
  customisationDetails: string;
  timeline: string;
  message: string;
  customerUid?: string | null;
  savedDesignId?: string | null;
  customDesignSnapshot?: CustomDesignSnapshot | null;
}

interface CustomUniformsPageProps {
  brandSettings: BrandSettings;
  customerUser: {
    uid: string;
    displayName: string | null;
    email: string | null;
    phoneNumber?: string | null;
  } | null;
  customerProfile: CustomerProfile | null;
  initialSavedDesign?: SavedUniformDesign | null;
  initialDesignIntent?: 'edit' | 'reorder' | null;
  onClearInitialDesign?: () => void;
  onNavigate: (route: PageRoute) => void;
  onSubmitEnquiry: (payload: CustomUniformEnquiryPayload) => Promise<string>;
}

interface StepDef {
  step: number;
  shortLabel: string;
  title: string;
}

const STUDIO_STEPS: StepDef[] = [
  { step: 1, shortLabel: 'Industry', title: 'Choose Your Industry' },
  { step: 2, shortLabel: 'Uniform', title: 'Explore Uniform Options' },
  { step: 3, shortLabel: 'Fabric', title: 'Choose Fabric' },
  { step: 4, shortLabel: 'Colour', title: 'Choose Colour' },
  { step: 5, shortLabel: 'Brand Logo', title: 'Add Company Branding' },
  { step: 6, shortLabel: 'Print / Stitch', title: 'Printing & Embroidery' },
  { step: 7, shortLabel: 'Sizing', title: 'Sizes & Measurements' },
  { step: 8, shortLabel: 'Review', title: 'Review Customisation' },
  { step: 9, shortLabel: 'Save', title: 'Save Design' },
  { step: 10, shortLabel: 'Quotation', title: 'Request Quotation' },
];

const ZONE_LABELS: Record<CustomColorZoneId, string> = {
  primary: 'Main Body',
  secondary: 'Accent / Yoke',
  collar: 'Collar / Lapel',
  sleeves: 'Sleeves',
  pocket: 'Pockets',
  trim: 'Piping / Trim',
  trouser: 'Trousers',
};

const FONT_CLASS_MAP: Record<string, string> = {
  outfit: "'Outfit', sans-serif",
  'plus-jakarta': "'Plus Jakarta Sans', sans-serif",
  'dm-sans': "'DM Sans', sans-serif",
  manrope: "'Manrope', sans-serif",
  playfair: "'Playfair Display', Georgia, serif",
  cormorant: "'Cormorant Garamond', Georgia, serif",
  'ibm-mono': "'IBM Plex Mono', monospace",
  georgia: 'Georgia, serif',
  'system-sans': 'system-ui, -apple-system, sans-serif',
};

const TEXT_COLOR_SWATCHES = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Obsidian Black', hex: '#111111' },
  { name: 'Metallic Gold', hex: '#D4AF37' },
  { name: 'Silver Thread', hex: '#C0C5CE' },
  { name: 'Midnight Navy', hex: '#1B2838' },
  { name: 'Crimson Red', hex: '#B91C1C' },
  { name: 'Safety Orange', hex: '#EA580C' },
  { name: 'Forest Emerald', hex: '#166534' },
];

export const CustomUniformsPage: React.FC<CustomUniformsPageProps> = ({
  brandSettings,
  customerUser,
  customerProfile,
  initialSavedDesign,
  initialDesignIntent,
  onClearInitialDesign,
  onNavigate,
  onSubmitEnquiry,
}) => {
  const studio = useMemo(
    () => normalizeCustomUniformStudioConfig(brandSettings.customUniformStudio),
    [brandSettings.customUniformStudio]
  );

  const [draft, setDraft] = useState<CustomDesignSnapshot>(() => {
    try {
      const stored = sessionStorage.getItem(CUSTOM_UNIFORM_DRAFT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { snapshot?: CustomDesignSnapshot };
        if (parsed?.snapshot && typeof parsed.snapshot === 'object') {
          return {
            ...createInitialCustomUniformDraft(studio),
            ...parsed.snapshot,
          };
        }
      }
    } catch {
      // Ignore storage error
    }
    return createInitialCustomUniformDraft(studio);
  });

  const [currentStep, setCurrentStep] = useState<number>(() => {
    try {
      const stored = sessionStorage.getItem(CUSTOM_UNIFORM_DRAFT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { step?: number };
        if (typeof parsed?.step === 'number' && parsed.step >= 1 && parsed.step <= 10) {
          return parsed.step;
        }
      }
    } catch {
      // Ignore
    }
    return 1;
  });

  const [editingDesignId, setEditingDesignId] = useState<string | null>(() => {
    try {
      const stored = sessionStorage.getItem(CUSTOM_UNIFORM_DRAFT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { editingDesignId?: string | null };
        return parsed?.editingDesignId || null;
      }
    } catch {
      // Ignore
    }
    return null;
  });

  const [designTitle, setDesignTitle] = useState<string>(() => {
    try {
      const stored = sessionStorage.getItem(CUSTOM_UNIFORM_DRAFT_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { designTitle?: string };
        if (parsed?.designTitle) return parsed.designTitle;
      }
    } catch {
      // Ignore
    }
    return '';
  });

  const [previewView, setPreviewView] = useState<'front' | 'back'>('front');
  const [industrySearch, setIndustrySearch] = useState('');
  const [showAllGarments, setShowAllGarments] = useState(false);
  const [showAllFabrics, setShowAllFabrics] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [activeColorZone, setActiveColorZone] = useState<CustomColorZoneId>('primary');
  const [activePlacementId, setActivePlacementId] = useState<string | null>(null);
  const [measureGuideOpen, setMeasureGuideOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(studio.faqs[0]?.id || null);

  // Logo upload state
  const logoInputRef = useRef<HTMLInputElement>(null);
  const lastLogoFileRef = useRef<File | null>(null);
  const [logoUploadState, setLogoUploadState] = useState<{
    status: 'idle' | 'uploading' | 'error' | 'success';
    percent: number;
    message: string;
  }>({ status: 'idle', percent: 0, message: '' });

  // Save Design state
  const [savingDesign, setSavingDesign] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
    savedId?: string;
  } | null>(null);

  // Quotation form state
  const [contactForm, setContactForm] = useState({
    companyName: '',
    contactPerson: customerProfile?.name || customerUser?.displayName || '',
    email: customerProfile?.email || customerUser?.email || '',
    phone: customerProfile?.phone || customerUser?.phoneNumber || '',
    timeline: '3–4 Weeks',
    repeatOrder: false,
    notes: '',
  });
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [submittedEnquiryId, setSubmittedEnquiryId] = useState<string | null>(null);

  // Section refs for smooth scroll when clicking stepper or vertical banners
  const builderSectionRef = useRef<HTMLDivElement>(null);
  const sizingSectionRef = useRef<HTMLDivElement>(null);

  // Load initialSavedDesign passed from Customer Account (Edit / Reorder)
  useEffect(() => {
    if (!initialSavedDesign) return;
    setDraft({
      industryId: initialSavedDesign.industryId,
      industryName: initialSavedDesign.industryName,
      otherIndustry: initialSavedDesign.otherIndustry || '',
      garmentId: initialSavedDesign.garmentId,
      garmentName: initialSavedDesign.garmentName,
      silhouette: initialSavedDesign.silhouette,
      fabricId: initialSavedDesign.fabricId,
      fabricName: initialSavedDesign.fabricName,
      fabricComposition: initialSavedDesign.fabricComposition || '',
      fabricGsm: initialSavedDesign.fabricGsm || '',
      colors: initialSavedDesign.colors,
      logoUrl: initialSavedDesign.logoUrl || '',
      logoPublicId: initialSavedDesign.logoPublicId || '',
      brandingMethod: initialSavedDesign.brandingMethod,
      placements: initialSavedDesign.placements || [],
      measurementMode: initialSavedDesign.measurementMode || 'standard',
      unit: initialSavedDesign.unit || 'in',
      standardSizes: initialSavedDesign.standardSizes || {},
      customMeasurements: initialSavedDesign.customMeasurements || {},
      fitNotes: initialSavedDesign.fitNotes || '',
      totalUnits: initialSavedDesign.totalUnits || 0,
      notes: initialSavedDesign.notes || '',
      deliveryTimeline: initialSavedDesign.deliveryTimeline || '',
      repeatOrder: Boolean(initialSavedDesign.repeatOrder),
    });
    setEditingDesignId(initialSavedDesign.designId || initialSavedDesign.id);
    setDesignTitle(initialSavedDesign.title);
    setSaveFeedback(null);
    setSubmittedEnquiryId(null);
    if (initialDesignIntent === 'reorder') {
      setCurrentStep(10);
      setContactForm((prev) => ({
        ...prev,
        repeatOrder: true,
        timeline: initialSavedDesign.deliveryTimeline || prev.timeline,
        notes: initialSavedDesign.notes || prev.notes,
      }));
      setTimeout(() => {
        builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      setCurrentStep(2);
      setTimeout(() => {
        builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
    onClearInitialDesign?.();
  }, [initialSavedDesign, initialDesignIntent, onClearInitialDesign]);

  // Pre-fill contact details cleanly once customer profile finishes loading
  useEffect(() => {
    setContactForm((prev) => ({
      ...prev,
      contactPerson: prev.contactPerson || customerProfile?.name || customerUser?.displayName || '',
      email: prev.email || customerProfile?.email || customerUser?.email || '',
      phone: prev.phone || customerProfile?.phone || customerUser?.phoneNumber || '',
    }));
  }, [customerProfile, customerUser]);

  // Persist draft safely to sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(
        CUSTOM_UNIFORM_DRAFT_STORAGE_KEY,
        JSON.stringify({
          snapshot: draft,
          step: currentStep,
          editingDesignId,
          designTitle,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [draft, currentStep, editingDesignId, designTitle]);

  const activeIndustries = useMemo(
    () =>
      [...studio.industries]
        .filter((i) => i.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [studio.industries]
  );

  const filteredIndustries = useMemo(() => {
    const q = industrySearch.trim().toLowerCase();
    if (!q) return activeIndustries;
    return activeIndustries.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.subtitle.toLowerCase().includes(q)
    );
  }, [activeIndustries, industrySearch]);

  const visibleVerticalBanners = useMemo(
    () =>
      [...studio.verticalBanners]
        .filter((b) => b.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .slice(0, 2),
    [studio.verticalBanners]
  );

  const activeGarments = useMemo(
    () =>
      [...studio.garments]
        .filter((g) => g.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [studio.garments]
  );

  const selectedIndustry = useMemo(
    () => activeIndustries.find((i) => i.id === draft.industryId) || activeIndustries[0],
    [activeIndustries, draft.industryId]
  );

  const recommendedGarments = useMemo(() => {
    if (!selectedIndustry) return activeGarments;
    const rec = activeGarments.filter(
      (g) =>
        g.industryIds.includes(selectedIndustry.id) ||
        selectedIndustry.recommendedGarmentIds.includes(g.id)
    );
    return rec.length > 0 ? rec : activeGarments;
  }, [activeGarments, selectedIndustry]);

  const displayedGarments = showAllGarments ? activeGarments : recommendedGarments;

  const selectedGarment = useMemo(
    () => activeGarments.find((g) => g.id === draft.garmentId) || activeGarments[0],
    [activeGarments, draft.garmentId]
  );

  const activeFabrics = useMemo(
    () =>
      [...studio.fabrics]
        .filter((f) => f.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [studio.fabrics]
  );

  const compatibleFabrics = useMemo(() => {
    if (!selectedGarment) return activeFabrics;
    const filtered = activeFabrics.filter(
      (f) =>
        selectedGarment.compatibleFabricIds.includes(f.id) ||
        f.compatibleGarmentIds.includes(selectedGarment.id)
    );
    return filtered.length > 0 ? filtered : activeFabrics;
  }, [activeFabrics, selectedGarment]);

  const displayedFabrics = showAllFabrics ? activeFabrics : compatibleFabrics;

  const selectedFabric = useMemo(
    () => activeFabrics.find((f) => f.id === draft.fabricId) || compatibleFabrics[0] || activeFabrics[0],
    [activeFabrics, compatibleFabrics, draft.fabricId]
  );

  const activeColors = useMemo(
    () =>
      [...studio.colors]
        .filter((c) => c.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [studio.colors]
  );

  const zoneCompatibleColors = useMemo(() => {
    const base = activeColors.filter((c) => c.zones.includes(activeColorZone));
    if (showAllColors || !selectedGarment || selectedGarment.compatibleColorIds.length === 0) {
      return base.length > 0 ? base : activeColors;
    }
    const scoped = base.filter(
      (c) =>
        selectedGarment.compatibleColorIds.includes(c.id) ||
        activeColorZone === 'trim' ||
        activeColorZone === 'secondary'
    );
    return scoped.length > 0 ? scoped : base;
  }, [activeColors, activeColorZone, showAllColors, selectedGarment]);

  const activeBrandingMethods = useMemo(
    () =>
      [...studio.brandingMethods]
        .filter((m) => m.active)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [studio.brandingMethods]
  );

  const availablePlacementZones = useMemo(() => {
    const enabledZones = studio.placementZones.filter((z) => z.enabled);
    if (!selectedGarment || selectedGarment.supportedPlacements.length === 0) {
      return enabledZones;
    }
    const filtered = enabledZones.filter((z) => selectedGarment.supportedPlacements.includes(z.id));
    return filtered.length > 0 ? filtered : enabledZones;
  }, [studio.placementZones, selectedGarment]);

  const measurementFields = useMemo(() => {
    const allFields = studio.measurementGuide.fields;
    if (!selectedGarment || selectedGarment.measurementFieldIds.length === 0) {
      return allFields;
    }
    const scoped = allFields.filter((f) => selectedGarment.measurementFieldIds.includes(f.id));
    return scoped.length > 0 ? scoped : allFields;
  }, [studio.measurementGuide.fields, selectedGarment]);

  const computedTotalUnits = useMemo(() => {
    return Object.values(draft.standardSizes).reduce((acc, qty) => acc + (Number(qty) || 0), 0);
  }, [draft.standardSizes]);

  // Keep draft totalUnits aligned cleanly when standard sizes change
  useEffect(() => {
    if (draft.totalUnits !== computedTotalUnits && draft.measurementMode !== 'custom') {
      setDraft((prev) => ({ ...prev, totalUnits: computedTotalUnits }));
    }
  }, [computedTotalUnits, draft.measurementMode, draft.totalUnits]);

  const goToStep = (stepNumber: number) => {
    const clamped = Math.max(1, Math.min(10, stepNumber));
    setCurrentStep(clamped);
    if (clamped >= 2 && builderSectionRef.current) {
      builderSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectIndustry = (industryId: string) => {
    const ind = activeIndustries.find((i) => i.id === industryId);
    if (!ind) return;
    const recGarment =
      activeGarments.find((g) => ind.recommendedGarmentIds.includes(g.id)) ||
      activeGarments.find((g) => g.industryIds.includes(ind.id)) ||
      selectedGarment;
    const nextFabric =
      recGarment && !recGarment.compatibleFabricIds.includes(draft.fabricId)
        ? activeFabrics.find((f) => recGarment.compatibleFabricIds.includes(f.id)) || selectedFabric
        : selectedFabric;

    setDraft((prev) => ({
      ...prev,
      industryId: ind.id,
      industryName: ind.name,
      otherIndustry: ind.slug === 'custom-industry' ? prev.otherIndustry : '',
      ...(recGarment
        ? {
            garmentId: recGarment.id,
            garmentName: recGarment.name,
            silhouette: recGarment.silhouette,
          }
        : {}),
      ...(nextFabric
        ? {
            fabricId: nextFabric.id,
            fabricName: nextFabric.name,
            fabricComposition: nextFabric.composition,
            fabricGsm: nextFabric.gsm,
          }
        : {}),
    }));
    setShowAllGarments(false);
    setCurrentStep(2);
    builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectGarment = (garmentId: string) => {
    const g = activeGarments.find((item) => item.id === garmentId);
    if (!g) return;
    const nextFabric =
      g.compatibleFabricIds.includes(draft.fabricId)
        ? selectedFabric
        : activeFabrics.find((f) => g.compatibleFabricIds.includes(f.id)) || selectedFabric;
    if (!g.supportedColorZones.includes(activeColorZone)) {
      setActiveColorZone(g.supportedColorZones[0] || 'primary');
    }
    setDraft((prev) => ({
      ...prev,
      garmentId: g.id,
      garmentName: g.name,
      silhouette: g.silhouette,
      ...(nextFabric
        ? {
            fabricId: nextFabric.id,
            fabricName: nextFabric.name,
            fabricComposition: nextFabric.composition,
            fabricGsm: nextFabric.gsm,
          }
        : {}),
    }));
  };

  const handleSelectFabric = (fabricId: string) => {
    const f = activeFabrics.find((item) => item.id === fabricId);
    if (!f) return;
    setDraft((prev) => ({
      ...prev,
      fabricId: f.id,
      fabricName: f.name,
      fabricComposition: f.composition,
      fabricGsm: f.gsm,
    }));
  };

  const handleSelectZoneColor = (zone: CustomColorZoneId, colorName: string, hex: string) => {
    setDraft((prev) => ({
      ...prev,
      colors: {
        ...prev.colors,
        [zone]: { name: colorName, hex },
      },
    }));
  };

  const handleUploadLogoFile = async (file: File) => {
    lastLogoFileRef.current = file;
    setLogoUploadState({ status: 'uploading', percent: 8, message: 'Verifying file integrity...' });

    const validation = await validateCustomerLogoFile(file);
    if (!validation.valid) {
      setLogoUploadState({
        status: 'error',
        percent: 0,
        message: validation.error || 'Invalid logo file.',
      });
      return;
    }

    try {
      const previousPublicId = draft.logoPublicId;
      const uploaded = await uploadCustomerLogoToCloudinary(file, (prog) => {
        setLogoUploadState({
          status: 'uploading',
          percent: prog.percent,
          message: prog.label,
        });
      });

      if (previousPublicId && previousPublicId !== uploaded.publicId && customerUser) {
        void deleteCustomerLogoFromCloudinary(previousPublicId);
      }

      setDraft((prev) => {
        const hasLogoPlacement = prev.placements.some((p) => p.type === 'logo');
        const defaultZone = availablePlacementZones[0]?.id || 'left-chest';
        const defaultMethod = activeBrandingMethods[0];
        const nextPlacements = hasLogoPlacement
          ? prev.placements
          : [
              ...prev.placements,
              {
                id: `plc-${Date.now()}`,
                type: 'logo' as const,
                zone: defaultZone,
                methodId: defaultMethod?.id || 'method-embroidery',
                methodName: prev.brandingMethod || defaultMethod?.name || 'Precision Machine Embroidery',
                sizePreset: studio.logoSizePresets[1] || 'Standard Chest (3.5 in)',
              },
            ];
        return {
          ...prev,
          logoUrl: uploaded.url,
          logoPublicId: uploaded.publicId,
          placements: nextPlacements,
        };
      });

      setLogoUploadState({
        status: 'success',
        percent: 100,
        message: `Uploaded "${file.name}" securely.`,
      });
    } catch (err) {
      setLogoUploadState({
        status: 'error',
        percent: 0,
        message: err instanceof Error ? err.message : 'Unable to upload logo right now. Please try again.',
      });
    }
  };

  const handleRemoveLogo = async () => {
    const prevId = draft.logoPublicId;
    setDraft((prev) => ({ ...prev, logoUrl: '', logoPublicId: '' }));
    setLogoUploadState({ status: 'idle', percent: 0, message: '' });
    if (prevId && customerUser) {
      await deleteCustomerLogoFromCloudinary(prevId);
    }
  };

  const handleAddPlacement = (type: 'logo' | 'text') => {
    const zoneDef =
      availablePlacementZones.find(
        (z) => !draft.placements.some((existing) => existing.zone === z.id)
      ) || availablePlacementZones[0];
    const zoneId: CustomPlacementZoneId = zoneDef?.id || 'left-chest';
    if (zoneDef) {
      setPreviewView(zoneDef.view);
    }
    const defaultMethod = activeBrandingMethods[0];
    const newItem: CustomBrandingPlacementItem = {
      id: `plc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      zone: zoneId,
      methodId: defaultMethod?.id || 'method-embroidery',
      methodName: draft.brandingMethod || defaultMethod?.name || 'Precision Machine Embroidery',
      sizePreset: studio.logoSizePresets[1] || 'Standard Chest (3.5 in)',
      ...(type === 'text'
        ? {
            textContent: contactForm.companyName || 'TEAM NAME',
            fontId: studio.approvedFonts[0]?.id || 'sans-modern',
            fontSizePx: 14,
            textColorHex: '#FFFFFF',
            alignment: 'center' as const,
            lineSpacing: 'normal' as const,
          }
        : {}),
    };
    setDraft((prev) => ({
      ...prev,
      placements: [...prev.placements, newItem],
    }));
    setActivePlacementId(newItem.id);
  };

  const handleUpdatePlacement = (id: string, patch: Partial<CustomBrandingPlacementItem>) => {
    if (patch.zone) {
      const z = studio.placementZones.find((item) => item.id === patch.zone);
      if (z) setPreviewView(z.view);
    }
    setDraft((prev) => ({
      ...prev,
      placements: prev.placements.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const handleRemovePlacement = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      placements: prev.placements.filter((item) => item.id !== id),
    }));
    if (activePlacementId === id) setActivePlacementId(null);
  };

  const handleSizeQuantityChange = (size: string, val: string) => {
    const parsed = Math.max(0, Math.min(50000, parseInt(val || '0', 10) || 0));
    setDraft((prev) => {
      const nextSizes = { ...prev.standardSizes, [size]: parsed };
      const sum = Object.values(nextSizes).reduce((acc, q) => acc + (Number(q) || 0), 0);
      return {
        ...prev,
        standardSizes: nextSizes,
        totalUnits: sum,
      };
    });
  };

  const applySizeBatchPreset = (preset: 'clear' | 'pack30' | 'batch60') => {
    const nextSizes: Record<string, number> = {};
    studio.standardSizes.forEach((sz) => {
      if (preset === 'clear') nextSizes[sz] = 0;
      else if (preset === 'pack30') {
        nextSizes[sz] = sz === 'M' || sz === 'L' ? 10 : sz === 'S' || sz === 'XL' ? 5 : 0;
      } else {
        nextSizes[sz] = sz === 'M' || sz === 'L' ? 20 : sz === 'S' || sz === 'XL' ? 10 : 0;
      }
    });
    const sum = Object.values(nextSizes).reduce((acc, q) => acc + q, 0);
    setDraft((prev) => ({ ...prev, standardSizes: nextSizes, totalUnits: sum }));
  };

  const handleGuestAuthRedirect = (route: 'login' | 'register') => {
    try {
      sessionStorage.setItem(CUSTOM_AUTH_RETURN_KEY, 'custom-uniforms');
      sessionStorage.setItem(
        CUSTOM_UNIFORM_DRAFT_STORAGE_KEY,
        JSON.stringify({
          snapshot: draft,
          step: 9,
          editingDesignId,
          designTitle,
          updatedAt: Date.now(),
        })
      );
    } catch {
      // Ignore storage error
    }
    onNavigate(route);
  };

  const handleSaveDesignToAccount = async (saveAsNewCopy = false) => {
    if (!customerUser) {
      handleGuestAuthRedirect('login');
      return;
    }
    setSavingDesign(true);
    setSaveFeedback(null);
    const effectiveTitle =
      designTitle.trim() ||
      `${contactForm.companyName.trim() || draft.otherIndustry?.trim() || draft.industryName} — ${draft.garmentName}`;
    try {
      const targetId = saveAsNewCopy ? undefined : editingDesignId || undefined;
      const savedId = await saveUniformDesignToFirestore({
        designId: targetId,
        customerUid: customerUser.uid,
        title: saveAsNewCopy ? `${effectiveTitle} (Copy)` : effectiveTitle,
        snapshot: {
          ...draft,
          totalUnits: Math.max(draft.totalUnits, computedTotalUnits),
          deliveryTimeline: contactForm.timeline,
          repeatOrder: contactForm.repeatOrder,
          notes: contactForm.notes,
        },
        isNew: !targetId,
      });
      setEditingDesignId(savedId);
      setDesignTitle(saveAsNewCopy ? `${effectiveTitle} (Copy)` : effectiveTitle);
      setSaveFeedback({
        type: 'success',
        message: saveAsNewCopy
          ? `Saved a new copy "${effectiveTitle} (Copy)" to your account.`
          : editingDesignId
            ? `Updated saved design "${effectiveTitle}" in your account.`
            : `Saved design "${effectiveTitle}" to your account.`,
        savedId,
      });
    } catch (err) {
      setSaveFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save design to your account.',
      });
    } finally {
      setSavingDesign(false);
    }
  };

  const buildSpecSummary = () => {
    const industryDisplay =
      draft.otherIndustry?.trim() ? `${draft.industryName} (${draft.otherIndustry.trim()})` : draft.industryName;
    const zoneColorParts = (selectedGarment?.supportedColorZones || ['primary', 'collar', 'trim'])
      .map((z) => `${ZONE_LABELS[z]}: ${draft.colors[z]?.name || draft.colors.primary.name}`)
      .join(', ');
    const sizeBreakdown = Object.entries(draft.standardSizes)
      .filter(([, q]) => q > 0)
      .map(([s, q]) => `${s}:${q}`)
      .join(', ');
    const customMeasureSummary = Object.entries(draft.customMeasurements)
      .filter(([, v]) => String(v).trim().length > 0)
      .map(([k, v]) => `${k}:${v}${draft.unit}`)
      .join(', ');
    const placementsSummary =
      draft.placements.length > 0
        ? draft.placements
            .map((p) => {
              const zoneLabel = studio.placementZones.find((z) => z.id === p.zone)?.label || p.zone;
              return p.type === 'text'
                ? `${zoneLabel} [Text: "${p.textContent || ''}" via ${p.methodName}]`
                : `${zoneLabel} [Logo via ${p.methodName}, ${p.sizePreset}]`;
            })
            .join('; ')
        : 'No logo/text placements added';

    return {
      industryDisplay,
      zoneColorParts,
      sizeBreakdown,
      customMeasureSummary,
      placementsSummary,
    };
  };

  const handleSubmitQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuoteError(null);

    if (!contactForm.companyName.trim() || !contactForm.contactPerson.trim() || !contactForm.email.trim()) {
      setQuoteError('Please enter your Company / Organization Name, Contact Person, and Email address.');
      return;
    }

    setSubmittingQuote(true);
    try {
      const spec = buildSpecSummary();
      const effectiveTotal = Math.max(draft.totalUnits, computedTotalUnits);
      const snapshotToSend: CustomDesignSnapshot = {
        ...draft,
        totalUnits: effectiveTotal,
        deliveryTimeline: contactForm.timeline,
        repeatOrder: contactForm.repeatOrder,
        notes: contactForm.notes.trim(),
      };

      const messageLines = [
        `Custom Uniform Quotation Request`,
        `Industry: ${spec.industryDisplay}`,
        `Garment: ${draft.garmentName} (${draft.silhouette})`,
        `Fabric: ${draft.fabricName}${draft.fabricGsm ? ` (${draft.fabricGsm})` : ''}${draft.fabricComposition ? ` — ${draft.fabricComposition}` : ''}`,
        `Zone Colours: ${spec.zoneColorParts}`,
        `Primary Branding Method: ${draft.brandingMethod}`,
        `Logo & Text Placements: ${spec.placementsSummary}`,
        draft.logoUrl ? `Logo Asset: ${draft.logoUrl}` : 'Logo Asset: Not uploaded yet',
        `Measurement Mode: ${draft.measurementMode} (${draft.unit})`,
        spec.sizeBreakdown ? `Size Breakdown: ${spec.sizeBreakdown} (Total ${effectiveTotal} pcs)` : '',
        spec.customMeasureSummary ? `Custom Measurements (${draft.unit}): ${spec.customMeasureSummary}` : '',
        draft.fitNotes ? `Fit Notes: ${draft.fitNotes}` : '',
        contactForm.repeatOrder ? 'Repeat Batch: Yes (Requested recurring specification archive)' : '',
        contactForm.notes.trim() ? `Customer Notes: ${contactForm.notes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const enquiryId = await onSubmitEnquiry({
        source: 'Custom Uniforms',
        companyName: contactForm.companyName.trim(),
        contactPerson: contactForm.contactPerson.trim(),
        phone: contactForm.phone.trim() || 'Not provided',
        email: contactForm.email.trim(),
        industry: spec.industryDisplay,
        productRequirement: `Custom ${draft.garmentName} — ${draft.fabricName}`,
        quantity:
          effectiveTotal > 0
            ? `${effectiveTotal} pcs (${draft.measurementMode})`
            : 'Custom Sizing / To be confirmed',
        customisationDetails: `${draft.brandingMethod} · ${draft.placements.length} placement(s)`.slice(0, 480),
        timeline: contactForm.timeline,
        message: messageLines.slice(0, 3900),
        customerUid: customerUser?.uid || null,
        savedDesignId: editingDesignId || null,
        customDesignSnapshot: snapshotToSend,
      });

      setSubmittedEnquiryId(enquiryId);
    } catch (err) {
      setQuoteError(
        err instanceof Error ? err.message : 'Unable to submit custom quotation enquiry. Please try again.'
      );
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleVerticalBannerAction = (banner: (typeof visibleVerticalBanners)[number]) => {
    if (banner.linkType === 'section') {
      if (banner.linkTarget === 'studio-measurements') {
        setCurrentStep(7);
        sizingSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        setCurrentStep(5);
        builderSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    if (banner.linkType === 'external' && banner.linkTarget.startsWith('https://')) {
      window.location.href = banner.linkTarget;
      return;
    }
    if (banner.linkType === 'route') {
      onNavigate((banner.linkTarget as PageRoute) || 'bulk-orders');
    }
  };

  const specSummary = buildSpecSummary();

  return (
    <div className="bg-white min-h-screen pb-24 lg:pb-16">
      {/* Top Studio Header & 10-Step Progress Bar */}
      <section className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-3xl">
              <p className="text-[11px] font-mono uppercase tracking-[0.24em] text-neutral-500">
                {studio.heroKicker}
              </p>
              <h1 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-[-0.025em] text-black">
                {studio.heroTitle}
              </h1>
              <p className="mt-3 text-sm sm:text-base text-neutral-600 leading-relaxed">
                {studio.heroSubtitle}
              </p>
            </div>
            <div className="flex flex-col items-start sm:items-end gap-2">
              {editingDesignId && (
                <div className="px-3 py-1.5 bg-white border border-black text-[11px] font-mono uppercase tracking-[0.12em] text-black flex items-center gap-2">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Editing: {designTitle || editingDesignId}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(createInitialCustomUniformDraft(studio));
                    setEditingDesignId(null);
                    setDesignTitle('');
                    setSaveFeedback(null);
                    setSubmittedEnquiryId(null);
                    setCurrentStep(1);
                  }}
                  className="px-3.5 py-2 border border-[#DCDCDC] bg-white hover:border-black text-[11px] font-mono uppercase tracking-[0.12em] text-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('bulk-orders')}
                  className="px-3.5 py-2 border border-[#DCDCDC] bg-white hover:border-black text-[11px] font-mono uppercase tracking-[0.12em] text-black cursor-pointer"
                >
                  Quick Bulk Form
                </button>
              </div>
            </div>
          </div>

          {/* Non-Blocking 10-Step Progress Bar */}
          <div className="mt-7">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-500 mb-2">
              <span>Step {currentStep} of 10 · {STUDIO_STEPS[currentStep - 1]?.title}</span>
              <span className="hidden sm:inline">Move freely between steps anytime</span>
            </div>
            <div className="grid grid-cols-5 lg:grid-cols-10 gap-1.5">
              {STUDIO_STEPS.map((s) => {
                const isActive = currentStep === s.step;
                const isPassed = currentStep > s.step;
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => goToStep(s.step)}
                    className={`px-2 py-2 border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'bg-black text-white border-black'
                        : isPassed
                          ? 'bg-white text-black border-neutral-400 hover:border-black'
                          : 'bg-white text-neutral-500 border-[#E5E5E5] hover:border-neutral-400 hover:text-black'
                    }`}
                  >
                    <span className="block text-[9px] font-mono opacity-75">
                      {String(s.step).padStart(2, '0')}
                    </span>
                    <span className="block text-[10px] sm:text-[11px] font-medium truncate">
                      {s.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 1 — DESIGNED FOR YOUR INDUSTRY */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12 border-b border-[#E5E5E5]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              Step 01 · Sector Alignment
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black">
              {studio.industrySectionTitle}
            </h2>
            <p className="mt-1 text-sm text-neutral-600">
              {studio.industrySectionSubtitle}
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={industrySearch}
              onChange={(e) => setIndustrySearch(e.target.value)}
              placeholder="Search industry or department..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {filteredIndustries.map((ind) => {
            const isSelected = draft.industryId === ind.id;
            return (
              <button
                key={ind.id}
                type="button"
                onClick={() => handleSelectIndustry(ind.id)}
                className={`group text-left border transition-all duration-200 cursor-pointer flex flex-col justify-between overflow-hidden ${
                  isSelected
                    ? 'border-black bg-black text-white shadow-sm'
                    : 'border-[#E5E5E5] bg-white text-black hover:border-black hover:-translate-y-0.5'
                }`}
              >
                {ind.imageUrl && (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-neutral-100 border-b border-black/10">
                    <img
                      src={ind.imageUrl}
                      alt={ind.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                )}
                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs sm:text-sm font-semibold leading-snug">
                        {ind.name}
                      </h3>
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />}
                    </div>
                    <p
                      className={`mt-1 text-[11px] leading-snug line-clamp-2 ${
                        isSelected ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {ind.subtitle}
                    </p>
                  </div>
                  <span
                    className={`mt-2.5 inline-flex items-center gap-1 text-[10px] font-mono uppercase tracking-[0.12em] ${
                      isSelected ? 'text-neutral-200' : 'text-neutral-500 group-hover:text-black'
                    }`}
                  >
                    <span>Select</span>
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Custom / Other Industry specification input */}
        {(selectedIndustry?.slug === 'custom-industry' || draft.otherIndustry) && (
          <div className="mt-4 p-4 border border-[#DCDCDC] bg-[#FAFAFA] max-w-xl">
            <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-black mb-1.5">
              Specify Custom Industry or Department Name
            </label>
            <input
              type="text"
              value={draft.otherIndustry || ''}
              onChange={(e) => setDraft((prev) => ({ ...prev, otherIndustry: e.target.value }))}
              placeholder="e.g., Aviation Ground Crew, Diagnostic Labs, University Athletics..."
              className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
            />
          </div>
        )}
      </section>

      {/* SECTION 2 — TWO VERTICAL PROMOTIONAL BANNERS SIDE-BY-SIDE */}
      {visibleVerticalBanners.length > 0 && (
        <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-10 border-b border-[#E5E5E5]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {visibleVerticalBanners.map((banner) => {
              const titleSizeClass =
                banner.fontSize === 'lg'
                  ? 'text-2xl sm:text-3xl'
                  : banner.fontSize === 'sm'
                    ? 'text-lg sm:text-xl'
                    : 'text-xl sm:text-2xl';
              const fontFamilyCss = FONT_CLASS_MAP[banner.fontFamily] || "'Outfit', sans-serif";

              return (
                <div
                  key={banner.id}
                  style={{
                    backgroundColor: banner.backgroundColor || '#0A0A0A',
                    color: banner.textColor || '#FFFFFF',
                    fontFamily: fontFamilyCss,
                  }}
                  className="relative border border-[#E5E5E5] min-h-[260px] sm:min-h-[300px] overflow-hidden flex flex-col justify-end p-6 sm:p-8 group"
                >
                  {banner.imageUrl && (
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      className="absolute inset-0 w-full h-full object-cover opacity-35 group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div className="relative z-10 max-w-lg space-y-3">
                    {banner.kicker && (
                      <p className="text-[10px] font-mono uppercase tracking-[0.2em] opacity-75">
                        {banner.kicker}
                      </p>
                    )}
                    <h3 className={`font-display font-semibold tracking-[-0.02em] leading-snug ${titleSizeClass}`}>
                      {banner.title}
                    </h3>
                    {banner.description && (
                      <p className="text-xs sm:text-sm opacity-85 leading-relaxed">
                        {banner.description}
                      </p>
                    )}
                    {banner.buttonLabel && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => handleVerticalBannerAction(banner)}
                          className="px-4 py-2 border border-current text-[11px] font-mono uppercase tracking-[0.14em] hover:opacity-80 transition-opacity inline-flex items-center gap-2 cursor-pointer"
                        >
                          <span>{banner.buttonLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* SECTION 3 — BUILD YOUR CUSTOM UNIFORM (INTERACTIVE STUDIO) */}
      <section
        ref={builderSectionRef}
        id="studio-builder"
        className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-12"
      >
        <div className="mb-8">
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
            Interactive Design Workspace
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black">
            {studio.builderSectionTitle}
          </h2>
          <p className="mt-1 text-sm text-neutral-600">{studio.builderSectionSubtitle}</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* LEFT: Step-by-Step Interactive Configurator */}
          <div className="lg:col-span-7 space-y-6">
            {/* STEP 2: UNIFORM OPTIONS (GARMENT TYPE) */}
            <div className={`border ${currentStep === 2 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    02
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      Uniform Silhouette &amp; Garment Type
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Showing options aligned with {draft.industryName}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllGarments((prev) => !prev)}
                  className="text-[11px] font-mono uppercase tracking-[0.12em] underline text-neutral-600 hover:text-black cursor-pointer"
                >
                  {showAllGarments ? 'Filter by Industry' : `View All (${activeGarments.length})`}
                </button>
              </div>

              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                {displayedGarments.map((g) => {
                  const active = g.id === draft.garmentId;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        handleSelectGarment(g.id);
                        setCurrentStep(3);
                      }}
                      className={`p-3.5 border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        active
                          ? 'border-black bg-black text-white'
                          : 'border-[#E5E5E5] bg-white text-black hover:border-black'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold">{g.name}</span>
                          {active && <Check className="w-4 h-4 shrink-0" />}
                        </div>
                        <p className={`mt-1 text-[11px] leading-snug ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                          {g.subtitle}
                        </p>
                      </div>
                      {g.moqNote && (
                        <p className={`mt-2.5 text-[10px] font-mono ${active ? 'text-neutral-400' : 'text-neutral-500'}`}>
                          {g.moqNote}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 3: CHOOSE FABRIC */}
            <div className={`border ${currentStep === 3 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    03
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      Fabric &amp; Mill Weight
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Recommended weaves for {selectedGarment?.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllFabrics((prev) => !prev)}
                  className="text-[11px] font-mono uppercase tracking-[0.12em] underline text-neutral-600 hover:text-black cursor-pointer"
                >
                  {showAllFabrics ? 'Compatible Only' : `View All (${activeFabrics.length})`}
                </button>
              </div>

              <div className="p-5 space-y-2.5">
                {displayedFabrics.map((f) => {
                  const active = f.id === draft.fabricId;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        handleSelectFabric(f.id);
                        setCurrentStep(4);
                      }}
                      className={`w-full p-3.5 border text-left transition-all cursor-pointer flex items-start gap-3.5 ${
                        active
                          ? 'border-black bg-black text-white'
                          : 'border-[#E5E5E5] bg-white text-black hover:border-black'
                      }`}
                    >
                      <div className="w-11 h-11 shrink-0 border border-black/20 overflow-hidden bg-neutral-100">
                        {f.swatchImageUrl ? (
                          <img src={f.swatchImageUrl} alt={f.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full" style={{ backgroundColor: f.swatchColorHex || '#1B2838' }} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-semibold">{f.name}</span>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-mono border ${
                              active ? 'border-white/30 text-neutral-200' : 'border-[#E5E5E5] text-neutral-600'
                            }`}
                          >
                            {f.gsm}
                          </span>
                        </div>
                        <p className={`mt-0.5 text-[11px] font-mono ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                          {f.composition}
                        </p>
                        <p className={`mt-1 text-xs leading-snug ${active ? 'text-neutral-200' : 'text-neutral-600'}`}>
                          {f.description}
                        </p>
                        {f.indicativeDeltaNote && (
                          <p className={`mt-1.5 text-[10px] font-mono ${active ? 'text-neutral-300' : 'text-neutral-500'}`}>
                            Note: {f.indicativeDeltaNote}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 4: MULTI-ZONE COLOUR SELECTION */}
            <div className={`border ${currentStep === 4 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    04
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      Multi-Zone Colour Palette
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Click a garment zone, then pick its shade
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllColors((prev) => !prev)}
                  className="text-[11px] font-mono uppercase tracking-[0.12em] underline text-neutral-600 hover:text-black cursor-pointer"
                >
                  {showAllColors ? 'Garment Palette' : 'Show All Shades'}
                </button>
              </div>

              <div className="p-5 space-y-4">
                {/* Zone Tabs */}
                <div className="flex flex-wrap gap-1.5">
                  {(selectedGarment?.supportedColorZones || ['primary', 'collar', 'trim']).map((zone) => {
                    const isZoneActive = activeColorZone === zone;
                    const chosen = draft.colors[zone];
                    return (
                      <button
                        key={zone}
                        type="button"
                        onClick={() => {
                          setActiveColorZone(zone);
                          setCurrentStep(4);
                        }}
                        className={`px-3 py-1.5 border text-xs inline-flex items-center gap-2 cursor-pointer transition-colors ${
                          isZoneActive
                            ? 'border-black bg-black text-white'
                            : 'border-[#DCDCDC] bg-white text-black hover:border-black'
                        }`}
                      >
                        <span
                          className="w-3 h-3 border border-black/30 shrink-0"
                          style={{ backgroundColor: chosen?.hex || '#1B2838' }}
                        />
                        <span>{ZONE_LABELS[zone]}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Swatch Grid for Active Zone */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {zoneCompatibleColors.map((col) => {
                    const isSelected = draft.colors[activeColorZone]?.hex === col.hex;
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => handleSelectZoneColor(activeColorZone, col.name, col.hex)}
                        className={`p-2 border text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                          isSelected
                            ? 'border-black bg-[#F7F7F6] ring-1 ring-black'
                            : 'border-[#E5E5E5] bg-white hover:border-black'
                        }`}
                      >
                        <span
                          className="w-6 h-6 border border-black/20 shrink-0"
                          style={{ backgroundColor: col.hex }}
                        />
                        <div className="min-w-0">
                          <p className="text-[11px] font-medium text-black truncate">{col.name}</p>
                          <p className="text-[9px] font-mono text-neutral-500 uppercase">{col.hex}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#EFEFEF] text-[11px] text-neutral-500">
                  <span>
                    Active {ZONE_LABELS[activeColorZone]}: <strong className="text-black">{draft.colors[activeColorZone]?.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentStep(5)}
                    className="font-mono uppercase tracking-[0.12em] text-black hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next: Company Logo</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* STEP 5: MAKE IT YOUR BRAND — LOGO UPLOAD */}
            <div className={`border ${currentStep === 5 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    05
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      MAKE IT YOUR BRAND — Upload Company Logo
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      PNG, JPG, WEBP or clean SVG up to 5 MB · Real preview overlay
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadLogoFile(file);
                    e.target.value = '';
                  }}
                />

                {!draft.logoUrl ? (
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file) void handleUploadLogoFile(file);
                    }}
                    className="border-2 border-dashed border-[#D4D4D4] hover:border-black transition-colors p-6 text-center bg-[#FAFAFA]"
                  >
                    <Upload className="w-7 h-7 mx-auto text-neutral-400" />
                    <p className="mt-2.5 text-sm font-medium text-black">
                      Drag &amp; drop your company emblem or click to select
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      Supports PNG (transparent preferred), SVG, JPG, and WEBP up to 5 MB
                    </p>
                    <button
                      type="button"
                      disabled={logoUploadState.status === 'uploading'}
                      onClick={() => logoInputRef.current?.click()}
                      className="mt-4 px-5 py-2.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                    >
                      {logoUploadState.status === 'uploading' ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Uploading {logoUploadState.percent}%...</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>Choose Logo File</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="p-4 border border-[#DCDCDC] bg-[#FAFAFA] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 bg-white border border-[#E5E5E5] p-1.5 flex items-center justify-center">
                        <img
                          src={draft.logoUrl}
                          alt="Uploaded company logo"
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-black flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                          <span>Company Logo Ready</span>
                        </p>
                        <p className="mt-0.5 text-[11px] text-neutral-500">
                          Visible live on the garment preview canvas. Adjust placements below.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="px-3 py-1.5 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.1em] transition-colors cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveLogo()}
                        className="px-3 py-1.5 border border-[#DCDCDC] text-neutral-600 hover:border-red-600 hover:text-red-700 text-[11px] font-mono uppercase tracking-[0.1em] transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                )}

                {logoUploadState.status === 'uploading' && (
                  <div className="space-y-1">
                    <div className="w-full h-1.5 bg-[#EAEAEA] overflow-hidden">
                      <div
                        className="h-full bg-black transition-all duration-200"
                        style={{ width: `${logoUploadState.percent}%` }}
                      />
                    </div>
                    <p className="text-[11px] font-mono text-neutral-500">{logoUploadState.message}</p>
                  </div>
                )}

                {logoUploadState.status === 'error' && (
                  <div className="p-3 border border-red-300 bg-red-50 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-red-800 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{logoUploadState.message}</span>
                    </p>
                    {lastLogoFileRef.current && (
                      <button
                        type="button"
                        onClick={() => {
                          if (lastLogoFileRef.current) void handleUploadLogoFile(lastLogoFileRef.current);
                        }}
                        className="px-2.5 py-1 bg-red-800 text-white text-[10px] font-mono uppercase tracking-[0.1em] cursor-pointer"
                      >
                        Retry
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* STEP 6: PRINTING / EMBROIDERY & PLACEMENTS */}
            <div className={`border ${currentStep === 6 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    06
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      Printing, Embroidery &amp; Placements
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Add multiple logo positions or custom department/role lettering
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Primary Branding Method Grid */}
                <div>
                  <label className="block text-[11px] font-mono uppercase tracking-[0.12em] text-neutral-600 mb-2">
                    Primary Application Method
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeBrandingMethods.map((m) => {
                      const selected = draft.brandingMethod === m.name;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              brandingMethod: m.name,
                            }))
                          }
                          className={`p-3 border text-left cursor-pointer transition-colors ${
                            selected
                              ? 'border-black bg-black text-white'
                              : 'border-[#E5E5E5] bg-white text-black hover:border-black'
                          }`}
                        >
                          <p className="text-xs font-semibold">{m.name}</p>
                          <p className={`mt-1 text-[11px] ${selected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                            {m.description}
                          </p>
                          <p className={`mt-1.5 text-[10px] font-mono ${selected ? 'text-neutral-400' : 'text-neutral-500'}`}>
                            Best for: {m.bestFor}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Multi-Placement Toolbar */}
                <div className="pt-4 border-t border-[#EFEFEF]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-black">
                      Active Placements ({draft.placements.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleAddPlacement('logo')}
                        className="px-3 py-1.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.1em] hover:bg-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Logo Placement</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddPlacement('text')}
                        className="px-3 py-1.5 border border-black text-black text-[11px] font-mono uppercase tracking-[0.1em] hover:bg-black hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Type className="w-3.5 h-3.5" />
                        <span>Add Custom Text</span>
                      </button>
                    </div>
                  </div>

                  {draft.placements.length === 0 ? (
                    <div className="p-4 border border-[#E5E5E5] bg-[#FAFAFA] text-xs text-neutral-500 text-center">
                      No placements added yet. Click <strong>Add Logo Placement</strong> or <strong>Add Custom Text</strong> to place branding on Front or Back zones.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {draft.placements.map((plc, idx) => (
                        <div
                          key={plc.id}
                          onClick={() => setActivePlacementId(plc.id)}
                          className={`p-3.5 border transition-colors ${
                            activePlacementId === plc.id ? 'border-black bg-[#FAFAFA]' : 'border-[#E5E5E5] bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="text-[11px] font-mono uppercase tracking-[0.12em] text-black font-semibold">
                              #{idx + 1} · {plc.type === 'logo' ? 'Logo Artwork' : 'Custom Text'}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemovePlacement(plc.id);
                              }}
                              className="text-neutral-400 hover:text-red-700 cursor-pointer p-1"
                              aria-label="Remove placement"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                            <div>
                              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                Placement Zone
                              </label>
                              <select
                                value={plc.zone}
                                onChange={(e) =>
                                  handleUpdatePlacement(plc.id, {
                                    zone: e.target.value as CustomPlacementZoneId,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                              >
                                {availablePlacementZones.map((z) => (
                                  <option key={z.id} value={z.id}>
                                    {z.label} ({z.view})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                Method
                              </label>
                              <select
                                value={plc.methodId}
                                onChange={(e) => {
                                  const m = activeBrandingMethods.find((item) => item.id === e.target.value);
                                  handleUpdatePlacement(plc.id, {
                                    methodId: e.target.value,
                                    methodName: m?.name || plc.methodName,
                                  });
                                }}
                                className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                              >
                                {activeBrandingMethods.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                Width Preset
                              </label>
                              <select
                                value={plc.sizePreset}
                                onChange={(e) =>
                                  handleUpdatePlacement(plc.id, { sizePreset: e.target.value })
                                }
                                className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                              >
                                {studio.logoSizePresets.map((preset) => (
                                  <option key={preset} value={preset}>
                                    {preset}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          {plc.type === 'text' && (
                            <div className="mt-3 pt-3 border-t border-[#EFEFEF] space-y-2.5">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Text / Company / Dept Label
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={80}
                                    value={plc.textContent || ''}
                                    onChange={(e) =>
                                      handleUpdatePlacement(plc.id, { textContent: e.target.value })
                                    }
                                    placeholder="e.g., SECURITY / SERVICE CREW"
                                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Approved Font Style
                                  </label>
                                  <select
                                    value={plc.fontId || studio.approvedFonts[0]?.id}
                                    onChange={(e) =>
                                      handleUpdatePlacement(plc.id, { fontId: e.target.value })
                                    }
                                    className="w-full px-2.5 py-1.5 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                                  >
                                    {studio.approvedFonts.map((f) => (
                                      <option key={f.id} value={f.id}>
                                        {f.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-4 text-xs">
                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Size ({plc.fontSizePx || 14}px)
                                  </label>
                                  <input
                                    type="range"
                                    min={10}
                                    max={28}
                                    value={plc.fontSizePx || 14}
                                    onChange={(e) =>
                                      handleUpdatePlacement(plc.id, {
                                        fontSizePx: Number(e.target.value),
                                      })
                                    }
                                    className="w-28 accent-black"
                                  />
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Alignment
                                  </label>
                                  <div className="inline-flex border border-[#DCDCDC]">
                                    {(['left', 'center', 'right'] as const).map((al) => (
                                      <button
                                        key={al}
                                        type="button"
                                        onClick={() => handleUpdatePlacement(plc.id, { alignment: al })}
                                        className={`px-2 py-1 text-[10px] font-mono uppercase cursor-pointer ${
                                          (plc.alignment || 'center') === al
                                            ? 'bg-black text-white'
                                            : 'bg-white text-neutral-600'
                                        }`}
                                      >
                                        {al}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-mono uppercase text-neutral-500 mb-1">
                                    Letter Colour
                                  </label>
                                  <div className="flex items-center gap-1">
                                    {TEXT_COLOR_SWATCHES.map((sw) => (
                                      <button
                                        key={sw.hex}
                                        type="button"
                                        title={sw.name}
                                        onClick={() =>
                                          handleUpdatePlacement(plc.id, { textColorHex: sw.hex })
                                        }
                                        style={{ backgroundColor: sw.hex }}
                                        className={`w-5 h-5 border cursor-pointer ${
                                          plc.textColorHex === sw.hex
                                            ? 'border-black ring-1 ring-black'
                                            : 'border-black/25'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          <div className="mt-2.5">
                            <input
                              type="text"
                              maxLength={140}
                              value={plc.notes || ''}
                              onChange={(e) =>
                                handleUpdatePlacement(plc.id, { notes: e.target.value })
                              }
                              placeholder="Optional stitch/ink note (e.g., match Pantone 289C thread)..."
                              className="w-full px-2.5 py-1.5 text-[11px] border border-[#EAEAEA] bg-white focus:border-black focus:outline-none"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* STEP 7: SIZES & MEASUREMENTS */}
            <div
              ref={sizingSectionRef}
              id="studio-measurements"
              className={`border ${currentStep === 7 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}
            >
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex flex-wrap items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    07
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-black">
                      Sizes &amp; Tailored Measurements
                    </h3>
                    <p className="text-[11px] text-neutral-500">
                      Choose standard team size breakdown, custom pattern measurements, or both
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMeasureGuideOpen(true)}
                  className="px-3 py-1.5 border border-[#DCDCDC] bg-white hover:border-black text-[11px] font-mono uppercase tracking-[0.1em] text-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>Measurement Guide</span>
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Mode Toggle */}
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'standard', label: 'Standard Size Matrix' },
                      { id: 'custom', label: 'Custom Measurements' },
                      { id: 'both', label: 'Standard + Custom' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, measurementMode: mode.id }))
                      }
                      className={`py-2 px-3 border text-xs font-medium cursor-pointer transition-colors ${
                        draft.measurementMode === mode.id
                          ? 'border-black bg-black text-white'
                          : 'border-[#DCDCDC] bg-white text-black hover:border-black'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Standard Size Matrix */}
                {(draft.measurementMode === 'standard' || draft.measurementMode === 'both') && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-black">
                        Size Quantity Matrix · Total: <span className="underline">{computedTotalUnits} pcs</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => applySizeBatchPreset('pack30')}
                          className="px-2 py-1 border border-[#DCDCDC] hover:border-black text-[10px] font-mono cursor-pointer"
                        >
                          Sample 30 pcs
                        </button>
                        <button
                          type="button"
                          onClick={() => applySizeBatchPreset('batch60')}
                          className="px-2 py-1 border border-[#DCDCDC] hover:border-black text-[10px] font-mono cursor-pointer"
                        >
                          Batch 60 pcs
                        </button>
                        <button
                          type="button"
                          onClick={() => applySizeBatchPreset('clear')}
                          className="px-2 py-1 border border-[#DCDCDC] hover:border-black text-[10px] font-mono text-neutral-500 cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                      {studio.standardSizes.map((sz) => (
                        <div key={sz} className="border border-[#DCDCDC] p-2 bg-[#FAFAFA]">
                          <label className="block text-[11px] font-mono font-semibold text-black text-center mb-1">
                            {sz}
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={50000}
                            value={draft.standardSizes[sz] ?? 0}
                            onChange={(e) => handleSizeQuantityChange(sz, e.target.value)}
                            className="w-full px-1.5 py-1 text-xs font-mono text-center border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Custom Measurements */}
                {(draft.measurementMode === 'custom' || draft.measurementMode === 'both') && (
                  <div className="space-y-3 pt-2 border-t border-[#EFEFEF]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-mono uppercase tracking-[0.12em] text-black">
                        Garment Pattern Dimensions
                      </p>
                      <div className="inline-flex border border-[#DCDCDC]">
                        {(['in', 'cm'] as const).map((u) => (
                          <button
                            key={u}
                            type="button"
                            onClick={() => setDraft((prev) => ({ ...prev, unit: u }))}
                            className={`px-3 py-1 text-[11px] font-mono uppercase cursor-pointer ${
                              draft.unit === u ? 'bg-black text-white' : 'bg-white text-neutral-600'
                            }`}
                          >
                            {u === 'in' ? 'Inches (in)' : 'Centimetres (cm)'}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {measurementFields.map((field) => (
                        <div key={field.id}>
                          <label className="block text-xs font-medium text-black mb-1">
                            {field.label} ({draft.unit})
                            <span className="ml-1.5 text-[10px] text-neutral-500 font-normal">
                              — {field.hint}
                            </span>
                          </label>
                          <input
                            type="text"
                            maxLength={40}
                            value={draft.customMeasurements[field.id] || ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                customMeasurements: {
                                  ...prev.customMeasurements,
                                  [field.id]: e.target.value,
                                },
                              }))
                            }
                            placeholder={`Enter ${field.label.toLowerCase()} in ${draft.unit}`}
                            className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Fit &amp; Tailoring Notes (Optional)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={500}
                    value={draft.fitNotes || ''}
                    onChange={(e) => setDraft((prev) => ({ ...prev, fitNotes: e.target.value }))}
                    placeholder="e.g., Relaxed industrial ease, ladies & gents cut split, tall sleeve grading..."
                    className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* STEP 8: REVIEW CUSTOMISATION */}
            <div className={`border ${currentStep === 8 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center justify-between gap-2 bg-[#FAFAFA]">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                    08
                  </span>
                  <h3 className="font-display text-base font-semibold text-black">
                    Review Customisation Specification
                  </h3>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA]">
                    <dt className="text-[10px] font-mono uppercase text-neutral-500">Industry</dt>
                    <dd className="mt-1 font-medium text-black">{specSummary.industryDisplay}</dd>
                  </div>
                  <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA]">
                    <dt className="text-[10px] font-mono uppercase text-neutral-500">Garment &amp; Fabric</dt>
                    <dd className="mt-1 font-medium text-black">
                      {draft.garmentName} · {draft.fabricName} ({draft.fabricGsm})
                    </dd>
                  </div>
                  <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA]">
                    <dt className="text-[10px] font-mono uppercase text-neutral-500">Zone Colourway</dt>
                    <dd className="mt-1 text-black leading-relaxed">{specSummary.zoneColorParts}</dd>
                  </div>
                  <div className="p-3 bg-[#FAFAFA] border border-[#EAEAEA]">
                    <dt className="text-[10px] font-mono uppercase text-neutral-500">Branding &amp; Placements</dt>
                    <dd className="mt-1 text-black leading-relaxed">{specSummary.placementsSummary}</dd>
                  </div>
                  <div className="sm:col-span-2 p-3 bg-[#FAFAFA] border border-[#EAEAEA]">
                    <dt className="text-[10px] font-mono uppercase text-neutral-500">Sizes &amp; Measurements</dt>
                    <dd className="mt-1 text-black leading-relaxed">
                      Mode: <strong className="uppercase">{draft.measurementMode}</strong>
                      {specSummary.sizeBreakdown ? ` · Matrix: ${specSummary.sizeBreakdown} (Total ${computedTotalUnits} pcs)` : ''}
                      {specSummary.customMeasureSummary ? ` · Measurements: ${specSummary.customMeasureSummary}` : ''}
                    </dd>
                  </div>
                </dl>

                <div className="p-3.5 border border-black bg-[#FAFAFA] flex items-start gap-2.5 text-xs text-black">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Final pricing will be confirmed after quotation review.</p>
                    <p className="mt-0.5 text-neutral-600">
                      Unit rates depend on total batch volume, fabric mill GSM, stitch count, and delivery schedule.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* STEP 9: SAVE DESIGN TO ACCOUNT */}
            <div className={`border ${currentStep === 9 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center gap-2.5 bg-[#FAFAFA]">
                <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                  09
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-black">
                    Save Design for Repeat Orders
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    Archive fabric, colourways, logo artwork &amp; sizing inside your customer account
                  </p>
                </div>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-black mb-1">
                    Design Name / Reference Label
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={designTitle}
                    onChange={(e) => setDesignTitle(e.target.value)}
                    placeholder={`${contactForm.companyName || draft.industryName} — ${draft.garmentName}`}
                    className="w-full px-3 py-2 text-xs border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                  />
                </div>

                {customerUser ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={savingDesign}
                      onClick={() => void handleSaveDesignToAccount(false)}
                      className="px-5 py-2.5 bg-black text-white text-[11px] font-mono uppercase tracking-[0.14em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                    >
                      {savingDesign ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{editingDesignId ? 'Update Saved Design' : 'Save Design to Account'}</span>
                    </button>
                    {editingDesignId && (
                      <button
                        type="button"
                        disabled={savingDesign}
                        onClick={() => void handleSaveDesignToAccount(true)}
                        className="px-4 py-2.5 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.14em] transition-colors cursor-pointer"
                      >
                        Save as New Copy
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('account')}
                      className="px-4 py-2.5 border border-[#DCDCDC] hover:border-black text-black text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer"
                    >
                      View My Saved Designs
                    </button>
                  </div>
                ) : (
                  <div className="p-4 border border-[#DCDCDC] bg-[#FAFAFA] space-y-3">
                    <p className="text-xs text-neutral-700 leading-relaxed flex items-start gap-2">
                      <Lock className="w-4 h-4 shrink-0 mt-0.5 text-neutral-500" />
                      <span>
                        Sign in or create an account to save this design permanently. Your current design selections, uploaded logo, and measurements are automatically preserved when you return.
                      </span>
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleGuestAuthRedirect('login')}
                        className="px-4 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.12em] hover:bg-neutral-800 cursor-pointer"
                      >
                        Sign In &amp; Save Design
                      </button>
                      <button
                        type="button"
                        onClick={() => handleGuestAuthRedirect('register')}
                        className="px-4 py-2 border border-black text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer"
                      >
                        Create Account
                      </button>
                    </div>
                  </div>
                )}

                {saveFeedback && (
                  <div
                    className={`p-3 border text-xs flex items-center gap-2 ${
                      saveFeedback.type === 'success'
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-red-300 bg-red-50 text-red-900'
                    }`}
                  >
                    {saveFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{saveFeedback.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* STEP 10: REQUEST QUOTATION / BULK ORDER */}
            <div className={`border ${currentStep === 10 ? 'border-black' : 'border-[#E5E5E5]'} bg-white`}>
              <div className="px-5 py-4 border-b border-[#E5E5E5] flex items-center gap-2.5 bg-[#FAFAFA]">
                <span className="w-6 h-6 bg-black text-white text-[11px] font-mono inline-flex items-center justify-center">
                  10
                </span>
                <div>
                  <h3 className="font-display text-base font-semibold text-black">
                    Request Formal Quotation / Bulk Order
                  </h3>
                  <p className="text-[11px] text-neutral-500">
                    Submits your exact customisation specification directly to CHOUDHARY &amp; SONS
                  </p>
                </div>
              </div>

              <div className="p-5">
                {submittedEnquiryId ? (
                  <div className="p-6 border border-black bg-[#FAFAFA] space-y-4">
                    <div className="flex items-start gap-3">
                      <FileCheck2 className="w-6 h-6 text-black shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-[0.15em] text-neutral-500">
                          Custom Quotation Enquiry Recorded
                        </p>
                        <h4 className="mt-1 font-display text-xl font-semibold text-black">
                          Reference ID: {submittedEnquiryId}
                        </h4>
                        <p className="mt-2 text-xs sm:text-sm text-neutral-700 leading-relaxed">
                          Our institutional uniform desk has received your full garment, fabric, colour, branding placement, and sizing specifications. Final pricing will be confirmed after quotation review.
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5 pt-2">
                      {customerUser && (
                        <button
                          type="button"
                          onClick={() => onNavigate('account')}
                          className="px-4 py-2 bg-black text-white text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer"
                        >
                          Track in My Account
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setSubmittedEnquiryId(null)}
                        className="px-4 py-2 border border-black text-black text-[11px] font-mono uppercase tracking-[0.12em] cursor-pointer"
                      >
                        Modify &amp; Send Another Quote
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuotation} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
                      <div>
                        <label className="block font-medium text-black mb-1">
                          Company / Organization Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.companyName}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, companyName: e.target.value }))
                          }
                          placeholder="e.g., Apex Motors Pvt Ltd"
                          className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-black mb-1">
                          Contact Person *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactForm.contactPerson}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, contactPerson: e.target.value }))
                          }
                          placeholder="Full name"
                          className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-black mb-1">
                          Work Email *
                        </label>
                        <input
                          type="email"
                          required
                          value={contactForm.email}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, email: e.target.value }))
                          }
                          placeholder="procurement@company.com"
                          className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-black mb-1">
                          Phone / WhatsApp
                        </label>
                        <input
                          type="tel"
                          value={contactForm.phone}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, phone: e.target.value }))
                          }
                          placeholder="+91 98XXX XXXXX"
                          className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-black mb-1">
                          Target Delivery Schedule
                        </label>
                        <select
                          value={contactForm.timeline}
                          onChange={(e) =>
                            setContactForm((p) => ({ ...p, timeline: e.target.value }))
                          }
                          className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                        >
                          <option value="Urgent (2–3 Weeks)">Urgent (2–3 Weeks)</option>
                          <option value="3–4 Weeks">Standard (3–4 Weeks)</option>
                          <option value="4–6 Weeks">Institutional Batch (4–6 Weeks)</option>
                          <option value="Flexible / Phased Rollout">Flexible / Phased Rollout</option>
                        </select>
                      </div>
                      <div className="flex items-end pb-1.5">
                        <label className="inline-flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={contactForm.repeatOrder}
                            onChange={(e) =>
                              setContactForm((p) => ({ ...p, repeatOrder: e.target.checked }))
                            }
                            className="w-4 h-4 accent-black"
                          />
                          <span className="text-xs text-black">
                            Archive specs for repeat annual reorders
                          </span>
                        </label>
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="block font-medium text-black mb-1">
                        Additional Delivery, Packaging, or Sampling Notes
                      </label>
                      <textarea
                        rows={3}
                        maxLength={1000}
                        value={contactForm.notes}
                        onChange={(e) =>
                          setContactForm((p) => ({ ...p, notes: e.target.value }))
                        }
                        placeholder="Mention multi-location dispatch, individual employee polybags, pre-production sample request, etc."
                        className="w-full px-3 py-2 border border-[#DCDCDC] bg-white focus:border-black focus:outline-none"
                      />
                    </div>

                    {quoteError && (
                      <div className="p-3 border border-red-300 bg-red-50 text-xs text-red-800 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{quoteError}</span>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <p className="text-[11px] text-neutral-500">
                        Final pricing will be confirmed after quotation review.
                      </p>
                      <button
                        type="submit"
                        disabled={submittingQuote}
                        className="px-6 py-3 bg-black text-white text-xs font-mono uppercase tracking-[0.16em] hover:bg-neutral-800 disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
                      >
                        {submittingQuote ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>{submittingQuote ? 'Submitting Enquiry…' : 'Submit Quotation Request'}</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Live Preview Canvas & Summary Card */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
            {selectedGarment && (
              <CustomUniformPreviewCanvas
                garment={selectedGarment}
                colors={draft.colors}
                logoUrl={draft.logoUrl}
                placements={draft.placements}
                placementZones={studio.placementZones}
                approvedFonts={studio.approvedFonts}
                view={previewView}
                onViewChange={setPreviewView}
                activePlacementId={activePlacementId}
                onSelectPlacement={(id) => {
                  setActivePlacementId(id);
                  setCurrentStep(6);
                }}
                fabricName={draft.fabricName}
                fabricGsm={draft.fabricGsm}
              />
            )}

            {/* Quick Spec Card */}
            <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E5E5E5]">
                <span className="text-[11px] font-mono uppercase tracking-[0.14em] text-black font-semibold">
                  Configuration Summary
                </span>
                <span className="text-xs font-mono font-semibold text-black">
                  {computedTotalUnits > 0 ? `${computedTotalUnits} pcs` : 'Custom Fit'}
                </span>
              </div>
              <ul className="space-y-1.5 text-xs text-neutral-700">
                <li className="flex justify-between gap-3">
                  <span className="text-neutral-500">Industry</span>
                  <span className="font-medium text-black text-right">{specSummary.industryDisplay}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span className="text-neutral-500">Garment</span>
                  <span className="font-medium text-black text-right">{draft.garmentName}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span className="text-neutral-500">Fabric</span>
                  <span className="font-medium text-black text-right">{draft.fabricName}</span>
                </li>
                <li className="flex justify-between gap-3">
                  <span className="text-neutral-500">Branding</span>
                  <span className="font-medium text-black text-right">
                    {draft.brandingMethod} ({draft.placements.length})
                  </span>
                </li>
              </ul>

              <p className="text-[11px] text-neutral-500 pt-2 border-t border-[#E5E5E5]">
                Final pricing will be confirmed after quotation review.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => goToStep(9)}
                  className="py-2.5 px-3 border border-black bg-white text-black hover:bg-black hover:text-white text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer"
                >
                  Save Design
                </button>
                <button
                  type="button"
                  onClick={() => goToStep(10)}
                  className="py-2.5 px-3 bg-black text-white hover:bg-neutral-800 text-[11px] font-mono uppercase tracking-[0.12em] transition-colors cursor-pointer"
                >
                  Request Quote
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4 — MANUFACTURING WORKFLOW, PRIVACY & FAQS */}
      <section className="border-t border-[#E5E5E5] bg-[#FAFAFA] py-12 sm:py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-12">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              Factory Direct Workflow
            </p>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-black">
              From Digital Spec to Bulk Dispatch
            </h2>
            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              {[
                { step: '01', title: 'Spec Review', desc: 'Production desk validates garment, mill fabric & artwork.' },
                { step: '02', title: 'Formal Quotation', desc: 'Receive tiered unit pricing and batch schedule.' },
                { step: '03', title: 'Swatch & Proof', desc: 'Approve fabric cuttings & stitch/print placement proof.' },
                { step: '04', title: 'Pattern Grading', desc: 'Size matrices & custom dimensions drafted in CAD.' },
                { step: '05', title: 'Bulk Tailoring', desc: 'In-house cutting, stitching & multi-head branding.' },
                { step: '06', title: 'QC & Dispatch', desc: 'Piece-by-piece inspection & institutional packaging.' },
              ].map((w) => (
                <div key={w.step} className="p-4 bg-white border border-[#E5E5E5]">
                  <span className="text-[11px] font-mono text-neutral-400">{w.step}</span>
                  <h3 className="mt-1 text-sm font-semibold text-black">{w.title}</h3>
                  <p className="mt-1 text-xs text-neutral-600 leading-relaxed">{w.desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-2">
              <h3 className="font-display text-xl font-semibold text-black flex items-center gap-2 mb-3">
                <HelpCircle className="w-5 h-5" />
                <span>Custom Uniform FAQs</span>
              </h3>
              {studio.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <div key={faq.id} className="border border-[#E5E5E5] bg-white">
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span className="text-xs sm:text-sm font-semibold text-black">{faq.question}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 shrink-0 text-neutral-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 shrink-0 text-neutral-500" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 text-xs text-neutral-600 leading-relaxed border-t border-[#F0F0F0] pt-3">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-5 p-6 bg-white border border-[#E5E5E5] space-y-3">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-neutral-500">
                Asset &amp; Data Protection
              </p>
              <h3 className="font-display text-lg font-semibold text-black">
                Private Brand Artwork &amp; Account Archiving
              </h3>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Uploaded logos, measurement tables, and saved uniform specifications are tied strictly to your customer account for uniform review and repeat manufacturing batches. No payment is processed in the browser prior to official quotation sign-off.
              </p>
              {studio.garments.some((g) => g.frontMockupUrl || g.backMockupUrl) && (
                <p className="text-[11px] font-mono text-neutral-500">
                  Studio mockups &amp; mill guides managed directly by CHOUDHARY &amp; SONS.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Mobile Sticky Action Bar (Compact, Single Row) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-black px-4 py-2.5 flex items-center justify-between gap-2 shadow-lg">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-black truncate">{draft.garmentName}</p>
          <p className="text-[10px] font-mono text-neutral-500 truncate">
            {computedTotalUnits > 0 ? `${computedTotalUnits} pcs` : 'Custom fit'} · {draft.colors.primary.name}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => goToStep(9)}
            className="px-3 py-2 border border-black text-black text-[10px] font-mono uppercase tracking-[0.1em] cursor-pointer"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => goToStep(10)}
            className="px-3 py-2 bg-black text-white text-[10px] font-mono uppercase tracking-[0.1em] cursor-pointer"
          >
            Quote
          </button>
        </div>
      </div>

      {/* Measurement Guide Modal */}
      {measureGuideOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMeasureGuideOpen(false)}
        >
          <div
            className="bg-white border border-black max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#E5E5E5] pb-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-neutral-500">
                  Pattern Reference
                </p>
                <h3 className="font-display text-xl font-semibold text-black">
                  {studio.measurementGuide.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMeasureGuideOpen(false)}
                className="p-1 text-neutral-500 hover:text-black cursor-pointer"
                aria-label="Close measurement guide"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {studio.measurementGuide.guideImageUrl && (
              <div className="border border-[#E5E5E5] bg-[#FAFAFA] p-2">
                <img
                  src={studio.measurementGuide.guideImageUrl}
                  alt={studio.measurementGuide.title}
                  className="w-full max-h-72 object-contain mx-auto"
                />
              </div>
            )}

            <div className="text-xs sm:text-sm text-neutral-700 leading-relaxed whitespace-pre-line">
              {studio.measurementGuide.instructions}
            </div>

            <div className="border-t border-[#E5E5E5] pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setMeasureGuideOpen(false)}
                className="px-5 py-2 bg-black text-white text-xs font-mono uppercase tracking-[0.12em] cursor-pointer"
              >
                Close Guide
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
