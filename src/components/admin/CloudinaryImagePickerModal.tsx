import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { BrandSettings, Category, HeroBanner, Product } from '../../types';
import {
  CloudinaryFolder,
  CloudinaryResourceItem,
  fetchCloudinaryResources,
  uploadImageToCloudinary,
} from '../../lib/cloudinary';

interface CloudinaryImagePickerModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (asset: { url: string; publicId: string }) => void;
  defaultFolder?: CloudinaryFolder;
  title?: string;
  subtitle?: string;
  banners?: HeroBanner[];
  products?: Product[];
  categories?: Category[];
  brandSettings?: BrandSettings;
}

type PickerTab = 'upload' | 'cloudinary' | 'storefront';

const FOLDER_OPTIONS: { value: CloudinaryFolder | 'all'; label: string }[] = [
  { value: 'all', label: 'All Folders' },
  { value: 'banners', label: 'Banners' },
  { value: 'menu-banners', label: 'Menu Banners' },
  { value: 'factory', label: 'Factory Stages' },
  { value: 'products', label: 'Products' },
  { value: 'categories', label: 'Categories' },
  { value: 'branding', label: 'Branding' },
  { value: 'custom-studio', label: 'Custom Studio' },
];

export const CloudinaryImagePickerModal: React.FC<CloudinaryImagePickerModalProps> = ({
  open,
  onClose,
  onSelect,
  defaultFolder = 'banners',
  title = 'Select or Upload Image',
  subtitle = 'Choose from existing Cloudinary assets, active storefront photography, or upload a new photo.',
  banners = [],
  products = [],
  categories = [],
  brandSettings,
}) => {
  const [activeTab, setActiveTab] = useState<PickerTab>('upload');
  const [uploadFolder, setUploadFolder] = useState<CloudinaryFolder>(defaultFolder);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cloudFolder, setCloudFolder] = useState<CloudinaryFolder | 'all'>('all');
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [cloudItems, setCloudItems] = useState<CloudinaryResourceItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!open) return;
    setUploadFolder(defaultFolder);
    setUploadError('');
    setCloudError('');
  }, [open, defaultFolder]);

  const loadCloudinaryLibrary = async (folderToLoad = cloudFolder) => {
    setCloudLoading(true);
    setCloudError('');
    try {
      const res = await fetchCloudinaryResources(folderToLoad, 60);
      setCloudItems(res.resources);
    } catch (err) {
      setCloudError(
        err instanceof Error
          ? err.message
          : 'Unable to load Cloudinary library. You can still upload directly or pick from Storefront Media.'
      );
      setCloudItems([]);
    } finally {
      setCloudLoading(false);
    }
  };

  useEffect(() => {
    if (open && activeTab === 'cloudinary' && cloudItems.length === 0 && !cloudLoading && !cloudError) {
      void loadCloudinaryLibrary(cloudFolder);
    }
  }, [open, activeTab]);

  // Index existing media already saved in Firestore (zero network call, instant fallback)
  const storefrontMedia = useMemo(() => {
    const map = new Map<string, { url: string; publicId: string; label: string; source: string }>();
    const addAsset = (url: string | undefined | null, publicId: string | undefined, label: string, source: string) => {
      const clean = (url || '').trim();
      if (!clean || map.has(clean)) return;
      map.set(clean, { url: clean, publicId: publicId || '', label, source });
    };

    banners.forEach((b) => {
      addAsset(b.imageUrl, b.imagePublicId, b.headline || b.kicker || 'Banner Image', 'Banner');
      addAsset(b.mobileImageUrl, b.mobileImagePublicId, `${b.headline || 'Banner'} (Mobile)`, 'Banner Mobile');
      addAsset(b.bannerConfig?.tabletImageUrl, b.bannerConfig?.tabletImagePublicId, `${b.headline || 'Banner'} (Tablet)`, 'Banner Tablet');
      b.bannerConfig?.panels?.forEach((p, idx) => {
        addAsset(p.imageUrl, p.imagePublicId, p.title || `Panel ${idx + 1}`, 'Banner Panel');
      });
    });

    categories.forEach((c) => {
      addAsset(c.imageUrl, c.imagePublicId, c.name, 'Category');
    });

    products.forEach((p) => {
      p.images?.forEach((imgUrl, idx) => {
        addAsset(imgUrl, p.imagePublicIds?.[idx], `${p.name} (#${idx + 1})`, 'Product');
      });
    });

    if (brandSettings?.homepageLayout) {
      const hl = brandSettings.homepageLayout;
      addAsset(hl.customUniformBanner?.imageUrl, hl.customUniformBanner?.imagePublicId, 'Custom Uniform Promo Banner', 'Homepage');
      addAsset(hl.campaignBanner2?.imageUrl, hl.campaignBanner2?.imagePublicId, 'Campaign Banner 2', 'Homepage');
      hl.promoCards?.items?.forEach((card) => {
        addAsset(card.imageUrl, card.imagePublicId, card.title, 'Promo Card');
      });
    }

    return Array.from(map.values());
  }, [banners, products, categories, brandSettings]);

  const filteredCloudItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return cloudItems;
    return cloudItems.filter(
      (item) =>
        item.publicId.toLowerCase().includes(q) ||
        item.folder.toLowerCase().includes(q)
    );
  }, [cloudItems, searchQuery]);

  const filteredStorefrontMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return storefrontMedia;
    return storefrontMedia.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q)
    );
  }, [storefrontMedia, searchQuery]);

  const handleFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    setUploadProgress(5);
    try {
      const result = await uploadImageToCloudinary(uploadFolder, file, (info) =>
        setUploadProgress(info.percent)
      );
      onSelect({ url: result.url, publicId: result.publicId });
      onClose();
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Cloudinary upload failed. Please try again.'
      );
    } finally {
      setUploading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-white border border-black/15 w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-black/10 flex items-start justify-between gap-4 bg-white">
          <div>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-neutral-500">
              CLOUDINARY MEDIA PICKER
            </p>
            <h3 className="font-display text-lg font-bold tracking-tight text-black mt-0.5">
              {title}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 border border-black/15 inline-flex items-center justify-center text-neutral-600 hover:bg-black hover:text-white transition-colors cursor-pointer"
            aria-label="Close media picker"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Tabs */}
        <div className="px-6 py-3 bg-[#FAFAFA] border-b border-black/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                activeTab === 'upload'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-black/15 hover:bg-neutral-100'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload New Photo
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('cloudinary');
                if (cloudItems.length === 0 && !cloudLoading) {
                  void loadCloudinaryLibrary(cloudFolder);
                }
              }}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                activeTab === 'cloudinary'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-black/15 hover:bg-neutral-100'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Cloudinary Library
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('storefront')}
              className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2 border cursor-pointer transition-colors ${
                activeTab === 'storefront'
                  ? 'bg-black text-white border-black'
                  : 'bg-white text-black border-black/15 hover:bg-neutral-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Active Website Media ({storefrontMedia.length})
            </button>
          </div>

          {activeTab !== 'upload' && (
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search images..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-black/15 focus:outline-none focus:border-black"
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-white">
          {activeTab === 'upload' && (
            <div className="max-w-xl mx-auto space-y-5 py-4">
              <div>
                <label className="block text-[11px] font-mono uppercase tracking-[0.14em] text-neutral-500 mb-2">
                  Destination Cloudinary Folder
                </label>
                <div className="flex flex-wrap gap-2">
                  {(['banners', 'products', 'categories', 'branding', 'custom-studio'] as CloudinaryFolder[]).map(
                    (f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setUploadFolder(f)}
                        className={`px-3 py-1.5 text-xs font-mono uppercase tracking-wider border cursor-pointer ${
                          uploadFolder === f
                            ? 'bg-black text-white border-black'
                            : 'bg-white text-neutral-700 border-black/15 hover:border-black'
                        }`}
                      >
                        {f}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`border-2 border-dashed p-10 text-center transition-colors ${
                  uploading
                    ? 'border-black/20 bg-neutral-50 cursor-wait'
                    : 'border-black/25 hover:border-black bg-[#FAFAFA] cursor-pointer'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0])}
                />
                {uploading ? (
                  <div className="space-y-3">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-black" />
                    <p className="text-sm font-medium text-black">
                      Uploading to Cloudinary ({uploadFolder})... {uploadProgress}%
                    </p>
                    <div className="w-full max-w-xs mx-auto h-1.5 bg-neutral-200 overflow-hidden">
                      <div
                        className="h-full bg-black transition-all"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <Upload className="w-8 h-8 mx-auto text-neutral-500" />
                    <p className="text-sm font-semibold text-black">
                      Click to choose a photo from your device
                    </p>
                    <p className="text-xs text-neutral-500">
                      JPG, PNG, WEBP, or AVIF · Signed direct upload to Cloudinary CDN
                    </p>
                  </div>
                )}
              </div>

              {uploadError && (
                <div className="p-3.5 border border-red-200 bg-red-50 text-red-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'cloudinary' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/10">
                <div className="flex flex-wrap gap-1.5">
                  {FOLDER_OPTIONS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => {
                        setCloudFolder(f.value);
                        void loadCloudinaryLibrary(f.value);
                      }}
                      className={`px-3 py-1 text-[11px] font-mono uppercase tracking-wider border cursor-pointer ${
                        cloudFolder === f.value
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-neutral-700 border-black/15 hover:border-black'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void loadCloudinaryLibrary(cloudFolder)}
                  disabled={cloudLoading}
                  className="px-3 py-1.5 border border-black/15 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-50 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${cloudLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {cloudError && (
                <div className="p-4 border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Cloudinary Library Unavailable</p>
                    <p className="mt-0.5 text-amber-800">{cloudError}</p>
                    <p className="mt-1 text-amber-800">
                      Tip: Switch to the <strong>Active Website Media</strong> tab or upload a new photo.
                    </p>
                  </div>
                </div>
              )}

              {cloudLoading ? (
                <div className="py-16 text-center">
                  <Loader2 className="w-7 h-7 animate-spin mx-auto text-neutral-500" />
                  <p className="text-xs font-mono uppercase tracking-[0.16em] text-neutral-500 mt-3">
                    Loading Cloudinary Assets...
                  </p>
                </div>
              ) : filteredCloudItems.length === 0 && !cloudError ? (
                <div className="py-14 text-center text-xs text-neutral-500 border border-dashed border-black/15">
                  No images found in this Cloudinary folder. Upload a photo or switch folders.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredCloudItems.map((asset) => (
                    <button
                      key={asset.publicId}
                      type="button"
                      onClick={() => {
                        onSelect({ url: asset.url, publicId: asset.publicId });
                        onClose();
                      }}
                      className="group border border-black/10 hover:border-black bg-[#FAFAFA] overflow-hidden text-left cursor-pointer transition-all"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100 relative">
                        <img
                          src={asset.url}
                          alt={asset.publicId}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <span className="px-2.5 py-1 bg-white text-black text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                            <Check className="w-3 h-3" /> Select
                          </span>
                        </div>
                      </div>
                      <div className="p-2">
                        <p className="text-[10px] font-mono text-neutral-500 uppercase truncate">
                          {asset.folder || 'choudhary-sons'}
                        </p>
                        <p className="text-[11px] font-medium text-black truncate mt-0.5">
                          {asset.publicId.split('/').pop()}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'storefront' && (
            <div className="space-y-4">
              {filteredStorefrontMedia.length === 0 ? (
                <div className="py-14 text-center text-xs text-neutral-500 border border-dashed border-black/15">
                  No matching images found in active storefront records.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {filteredStorefrontMedia.map((item) => (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => {
                        onSelect({ url: item.url, publicId: item.publicId });
                        onClose();
                      }}
                      className="group border border-black/10 hover:border-black bg-[#FAFAFA] overflow-hidden text-left cursor-pointer transition-all"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-100 relative">
                        <img
                          src={item.url}
                          alt={item.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                          <span className="px-2.5 py-1 bg-white text-black text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                            <Check className="w-3 h-3" /> Use Photo
                          </span>
                        </div>
                      </div>
                      <div className="p-2">
                        <p className="text-[10px] font-mono text-neutral-500 uppercase truncate">
                          {item.source}
                        </p>
                        <p className="text-[11px] font-medium text-black truncate mt-0.5">
                          {item.label}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
