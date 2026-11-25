import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Edit3,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GarmentVisual } from '../GarmentVisual';
import { findDuplicateSilhouette, normalizeSlug } from '../../lib/catalogLibraries';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import {
  deleteSilhouetteFromFirestore,
  reorderSilhouettesInFirestore,
  saveSilhouetteToFirestore,
  setDefaultSilhouetteInFirestore,
} from '../../lib/firestoreService';
import { Product, SilhouetteItem } from '../../types';

interface SilhouetteLibraryModalProps {
  open: boolean;
  silhouettes: SilhouetteItem[];
  hasLiveSilhouettes: boolean;
  products: Product[];
  onClose: () => void;
  onNotify: (msg: string) => void;
  onSelectSilhouette?: (slug: string) => void;
}

interface SilhouetteEditorState {
  isNew: boolean;
  id?: string;
  name: string;
  slug: string;
  description: string;
  previewImageUrl: string;
  previewImagePublicId: string;
  active: boolean;
  isDefault: boolean;
  sortOrder: number;
}

export const SilhouetteLibraryModal: React.FC<SilhouetteLibraryModalProps> = ({
  open,
  silhouettes,
  hasLiveSilhouettes,
  products,
  onClose,
  onNotify,
  onSelectSilhouette,
}) => {
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<SilhouetteEditorState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<SilhouetteItem | null>(null);

  const sortedSilhouettes = useMemo(
    () =>
      [...silhouettes].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [silhouettes]
  );

  const filteredSilhouettes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedSilhouettes;
    return sortedSilhouettes.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
    );
  }, [sortedSilhouettes, search]);

  if (!open) return null;

  const startAdd = () => {
    const nextOrder =
      sortedSilhouettes.length > 0
        ? Math.max(...sortedSilhouettes.map((s) => s.sortOrder || 0)) + 1
        : 1;
    setFormError(null);
    setConfirmDelete(null);
    setEditor({
      isNew: true,
      name: '',
      slug: '',
      description: '',
      previewImageUrl: '',
      previewImagePublicId: '',
      active: true,
      isDefault: sortedSilhouettes.length === 0,
      sortOrder: nextOrder,
    });
  };

  const startEdit = (sil: SilhouetteItem) => {
    setFormError(null);
    setConfirmDelete(null);
    setEditor({
      isNew: false,
      id: sil.id,
      name: sil.name,
      slug: sil.slug,
      description: sil.description || '',
      previewImageUrl: sil.previewImageUrl || '',
      previewImagePublicId: sil.previewImagePublicId || '',
      active: sil.active,
      isDefault: Boolean(sil.isDefault),
      sortOrder: sil.sortOrder,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const cleanSlug = normalizeSlug(editor.slug || editor.name, 60);
    const dupError = findDuplicateSilhouette(silhouettes, {
      id: editor.id,
      name: editor.name,
      slug: cleanSlug,
    });
    if (dupError) {
      setFormError(dupError);
      return;
    }

    setFormError(null);
    setBusy('save');
    try {
      await saveSilhouetteToFirestore(
        {
          id: editor.id,
          name: editor.name.trim(),
          slug: cleanSlug,
          description: editor.description.trim(),
          previewImageUrl: editor.previewImageUrl || undefined,
          previewImagePublicId: editor.previewImagePublicId || undefined,
          active: editor.active,
          isDefault: editor.isDefault,
          sortOrder: editor.sortOrder,
        },
        editor.isNew,
        {
          hasLiveDocs: hasLiveSilhouettes,
          allSilhouettes: silhouettes,
        }
      );

      if (editor.isNew && onSelectSilhouette && editor.active) {
        onSelectSilhouette(cleanSlug);
      }

      onNotify(
        editor.isNew
          ? `Added silhouette "${editor.name.trim()}" to Silhouette Library.`
          : `Updated silhouette "${editor.name.trim()}".`
      );
      setEditor(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save silhouette.');
    } finally {
      setBusy(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedSilhouettes.length) return;
    const current = sortedSilhouettes[index];
    const swap = sortedSilhouettes[targetIdx];
    const orderA = current.sortOrder;
    const orderB = swap.sortOrder === orderA ? orderA + direction : swap.sortOrder;
    setBusy(`move-${current.id}`);
    try {
      await reorderSilhouettesInFirestore(current, orderB, swap, orderA, {
        hasLiveDocs: hasLiveSilhouettes,
      });
      onNotify(`Reordered "${current.name}".`);
    } catch {
      onNotify('Unable to update silhouette order.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleActive = async (sil: SilhouetteItem) => {
    const nextActive = !sil.active;
    setBusy(`toggle-${sil.id}`);
    try {
      await saveSilhouetteToFirestore(
        {
          ...sil,
          active: nextActive,
        },
        false,
        { hasLiveDocs: hasLiveSilhouettes }
      );
      onNotify(`"${sil.name}" ${nextActive ? 'enabled' : 'disabled'}.`);
    } catch {
      onNotify('Unable to update silhouette status.');
    } finally {
      setBusy(null);
    }
  };

  const handleSetDefault = async (sil: SilhouetteItem) => {
    setBusy(`default-${sil.id}`);
    try {
      await setDefaultSilhouetteInFirestore(sil.id, silhouettes, {
        hasLiveDocs: hasLiveSilhouettes,
      });
      onNotify(`"${sil.name}" set as the default studio fallback silhouette.`);
    } catch {
      onNotify('Unable to set default silhouette.');
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const sil = confirmDelete;
    setBusy(`delete-${sil.id}`);
    try {
      if (sil.previewImagePublicId) {
        try {
          await deleteImageFromCloudinary(sil.previewImagePublicId);
        } catch {
          // Non-fatal cleanup
        }
      }
      await deleteSilhouetteFromFirestore(sil.id, { hasLiveDocs: hasLiveSilhouettes });
      setConfirmDelete(null);
      onNotify(
        `Deleted silhouette "${sil.name}". Existing products retain their stored silhouette assignments.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete silhouette.');
    } finally {
      setBusy(null);
    }
  };

  const affectedCount = confirmDelete
    ? products.filter((p) => p.silhouette === confirmDelete.slug).length
    : 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-black/65">
      <div className="fixed inset-0" onClick={onClose} />
      <div className="relative z-10 w-full max-w-3xl bg-white border border-black/20 shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#EFEFEF] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-display text-lg font-semibold text-black">
              {editor
                ? editor.isNew
                  ? 'Add New Silhouette'
                  : `Edit Silhouette · ${editor.name}`
                : 'Studio Fallback Silhouette Library'}
            </h2>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {editor
                ? 'Define reusable studio fallback silhouettes with optional custom preview imagery.'
                : `${sortedSilhouettes.length} silhouettes · reusable across all products and categories.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!editor && (
              <button
                type="button"
                onClick={startAdd}
                className="px-3 py-1.5 bg-black text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-neutral-800 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Silhouette
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Silhouette Library"
              className="w-8 h-8 inline-flex items-center justify-center text-neutral-600 hover:text-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {editor ? (
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {formError && (
                <div className="p-3 border border-red-200 bg-red-50 text-red-700 text-xs">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block font-medium text-black mb-1">Silhouette Name *</label>
                  <input
                    type="text"
                    required
                    value={editor.name}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        name: e.target.value,
                        slug: editor.isNew ? normalizeSlug(e.target.value, 60) : editor.slug,
                      })
                    }
                    placeholder="e.g. Women's Blazer, Kurti / Tunic"
                    className="w-full px-3 py-2 border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">Unique ID / Slug *</label>
                  <input
                    type="text"
                    required
                    value={editor.slug}
                    onChange={(e) =>
                      setEditor({ ...editor, slug: normalizeSlug(e.target.value, 60) })
                    }
                    placeholder="womens-blazer"
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-black mb-1">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={editor.description}
                    onChange={(e) => setEditor({ ...editor, description: e.target.value })}
                    placeholder="Short internal description of garment cut or use case"
                    className="w-full px-3 py-2 border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">Display Order</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={editor.sortOrder}
                    onChange={(e) =>
                      setEditor({ ...editor, sortOrder: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono"
                  />
                </div>
              </div>

              {/* Optional Preview Image */}
              <div className="space-y-2 border border-[#EAEAEA] bg-[#FAFAFA] p-3.5">
                <label className="block font-medium text-black">
                  Studio Fallback Preview Image (Optional · Cloudinary)
                </label>
                <p className="text-[11px] text-neutral-500">
                  Shown automatically whenever a product assigned this silhouette has no product photography. Leave empty to use the built-in studio vector illustration.
                </p>
                <div className="flex items-center gap-4 pt-1">
                  <div className="w-16 h-20 border border-[#E5E5E5] bg-white shrink-0 overflow-hidden">
                    <GarmentVisual
                      silhouette={editor.slug || 'formal-blazer'}
                      silhouettePreviewUrl={editor.previewImageUrl || undefined}
                      alt={editor.name || 'Silhouette preview'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D4D4D4] hover:border-black cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {busy === 'upload-img'
                          ? 'Uploading...'
                          : editor.previewImageUrl
                            ? 'Replace Preview'
                            : 'Upload Preview Image'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={busy === 'upload-img'}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setBusy('upload-img');
                          try {
                            const prevPublicId = editor.previewImagePublicId;
                            const asset = await uploadImageToCloudinary('products', file);
                            if (prevPublicId && prevPublicId !== asset.publicId) {
                              try {
                                await deleteImageFromCloudinary(prevPublicId);
                              } catch {
                                // non-fatal
                              }
                            }
                            setEditor({
                              ...editor,
                              previewImageUrl: asset.url,
                              previewImagePublicId: asset.publicId,
                            });
                            onNotify('Silhouette preview image uploaded.');
                          } catch (err) {
                            setFormError(
                              err instanceof Error ? err.message : 'Preview upload failed.'
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      />
                    </label>
                    {editor.previewImageUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editor.previewImagePublicId) {
                              await deleteImageFromCloudinary(editor.previewImagePublicId);
                            }
                          } catch {
                            // proceed
                          }
                          setEditor({
                            ...editor,
                            previewImageUrl: '',
                            previewImagePublicId: '',
                          });
                        }}
                        className="text-neutral-500 hover:text-black cursor-pointer"
                      >
                        Remove preview
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Status Toggles */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.active}
                    onChange={(e) => setEditor({ ...editor, active: e.target.checked })}
                  />
                  <span>Active (enabled for new product assignments)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.isDefault}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        isDefault: e.target.checked,
                        active: e.target.checked ? true : editor.active,
                      })
                    }
                  />
                  <span>Set as Default Silhouette</span>
                </label>
              </div>

              <div className="pt-4 border-t border-[#EFEFEF] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditor(null);
                    setFormError(null);
                  }}
                  className="px-4 py-2 border border-[#D4D4D4] hover:border-black cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy !== null}
                  className="px-5 py-2 bg-black text-white font-medium hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  {busy === 'save'
                    ? 'Saving...'
                    : editor.isNew
                      ? 'Save Silhouette'
                      : 'Update Silhouette'}
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Inline Delete Confirmation */}
              {confirmDelete && (
                <div className="p-4 border border-red-300 bg-red-50 space-y-2.5 text-xs">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-900">
                        Delete silhouette &ldquo;{confirmDelete.name}&rdquo;?
                      </p>
                      <p className="text-red-800 mt-0.5">
                        {affectedCount > 0
                          ? `${affectedCount} existing product(s) currently use this silhouette. Deleting removes it from future selections, while existing products safely keep their current silhouette value.`
                          : 'This silhouette is not currently assigned to any products and will be permanently removed.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="px-3 py-1.5 bg-white border border-[#D4D4D4] text-black hover:border-black cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handleConfirmDelete()}
                      className="px-3.5 py-1.5 bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                    >
                      {busy === `delete-${confirmDelete.id}` ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                  </div>
                </div>
              )}

              {/* Search */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search silhouettes by name, ID, or description..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              {filteredSilhouettes.length === 0 ? (
                <div className="py-10 text-center border border-[#EFEFEF] text-xs text-neutral-500">
                  No silhouettes match your search.
                </div>
              ) : (
                <div className="divide-y divide-[#EFEFEF] border border-[#E5E5E5]">
                  {filteredSilhouettes.map((sil) => {
                    const globalIdx = sortedSilhouettes.findIndex((s) => s.id === sil.id);
                    const usageCount = products.filter((p) => p.silhouette === sil.slug).length;

                    return (
                      <div
                        key={sil.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-[#FAFAFA]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-14 border border-[#EAEAEA] bg-[#F8F8F8] shrink-0 overflow-hidden">
                            <GarmentVisual
                              silhouette={sil.slug}
                              silhouettePreviewUrl={sil.previewImageUrl}
                              alt={sil.name}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-black truncate">
                                {sil.name}
                              </p>
                              {sil.isDefault && (
                                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-black text-white">
                                  Default
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                                  sil.active
                                    ? 'border-neutral-300 text-neutral-700 bg-white'
                                    : 'border-amber-300 text-amber-800 bg-amber-50'
                                }`}
                              >
                                {sil.active ? 'Active' : 'Disabled'}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-neutral-500 mt-0.5 truncate">
                              {sil.slug} · {usageCount} products · #{sil.sortOrder}
                            </p>
                            {sil.description && (
                              <p className="text-[11px] text-neutral-500 truncate mt-0.5">
                                {sil.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {onSelectSilhouette && sil.active && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectSilhouette(sil.slug);
                                onClose();
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium bg-black text-white hover:bg-neutral-800 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              Use
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={globalIdx <= 0 || busy !== null}
                            onClick={() => void handleMove(globalIdx, -1)}
                            title="Move up"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-600 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              globalIdx < 0 ||
                              globalIdx >= sortedSilhouettes.length - 1 ||
                              busy !== null
                            }
                            onClick={() => void handleMove(globalIdx, 1)}
                            title="Move down"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-600 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {!sil.isDefault && (
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => void handleSetDefault(sil)}
                              title="Set as default silhouette"
                              className="p-1.5 border border-[#E5E5E5] text-neutral-600 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void handleToggleActive(sil)}
                            className="px-2 py-1 text-[11px] border border-[#E5E5E5] text-neutral-700 hover:border-black hover:text-black cursor-pointer"
                          >
                            {sil.active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(sil)}
                            title="Edit silhouette"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-700 hover:text-black hover:border-black cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(sil)}
                            title="Delete silhouette"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-500 hover:text-red-600 hover:border-red-300 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
