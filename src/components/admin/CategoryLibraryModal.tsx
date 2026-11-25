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
import {
  findDuplicateCategory,
  getDefaultSilhouette,
  normalizeSlug,
} from '../../lib/catalogLibraries';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../../lib/cloudinary';
import {
  deleteCategoryFromFirestore,
  saveCategoryToFirestore,
  setDefaultCategoryInFirestore,
} from '../../lib/firestoreService';
import { Category, Product, SilhouetteItem } from '../../types';
import { SearchableLibrarySelect, SearchableOption } from './SearchableLibrarySelect';

interface CategoryLibraryModalProps {
  open: boolean;
  categories: Category[];
  products: Product[];
  silhouettes: SilhouetteItem[];
  onClose: () => void;
  onNotify: (msg: string) => void;
  onSelectCategory?: (category: Category) => void;
}

interface CategoryEditorState {
  isNew: boolean;
  id?: string;
  name: string;
  slug: string;
  shortDesc: string;
  fabricFocus: string;
  moqNote: string;
  silhouette: string;
  swatchHex: string;
  imageUrl: string;
  imagePublicId: string;
  active: boolean;
  visible: boolean;
  isDefault: boolean;
  sortOrder: number;
}

export const CategoryLibraryModal: React.FC<CategoryLibraryModalProps> = ({
  open,
  categories,
  products,
  silhouettes,
  onClose,
  onNotify,
  onSelectCategory,
}) => {
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<CategoryEditorState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Category | null>(null);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [categories]
  );

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sortedCategories;
    return sortedCategories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.slug.toLowerCase().includes(q) ||
        (cat.shortDesc || '').toLowerCase().includes(q)
    );
  }, [sortedCategories, search]);

  const silhouetteOptions = useMemo<SearchableOption[]>(() => {
    const activeSil = silhouettes.filter((s) => s.active);
    const opts: SearchableOption[] = activeSil.map((s) => ({
      value: s.slug,
      label: s.name,
      sublabel: s.slug,
      badge: s.isDefault ? 'Default' : undefined,
      thumbnail: (
        <GarmentVisual
          silhouette={s.slug}
          silhouettePreviewUrl={s.previewImageUrl}
          alt={s.name}
        />
      ),
    }));
    if (editor && editor.silhouette && !opts.some((o) => o.value === editor.silhouette)) {
      const inactiveMatch = silhouettes.find((s) => s.slug === editor.silhouette);
      opts.unshift({
        value: editor.silhouette,
        label: inactiveMatch ? inactiveMatch.name : editor.silhouette,
        sublabel: editor.silhouette,
        badge: inactiveMatch ? 'Inactive · Current' : 'Legacy · Current',
        isLegacy: true,
        thumbnail: (
          <GarmentVisual
            silhouette={editor.silhouette}
            silhouettePreviewUrl={inactiveMatch?.previewImageUrl}
            alt={inactiveMatch?.name || editor.silhouette}
          />
        ),
      });
    }
    return opts;
  }, [silhouettes, editor]);

  if (!open) return null;

  const startAdd = () => {
    const defaultSil = getDefaultSilhouette(silhouettes);
    const nextOrder =
      sortedCategories.length > 0
        ? Math.max(...sortedCategories.map((c) => c.sortOrder || 0)) + 1
        : 1;
    setFormError(null);
    setConfirmDelete(null);
    setEditor({
      isNew: true,
      name: '',
      slug: '',
      shortDesc: '',
      fabricFocus: '',
      moqNote: 'Bulk from 25 units',
      silhouette: defaultSil?.slug || 'formal-blazer',
      swatchHex: '#141414',
      imageUrl: '',
      imagePublicId: '',
      active: true,
      visible: true,
      isDefault: sortedCategories.length === 0,
      sortOrder: nextOrder,
    });
  };

  const startEdit = (cat: Category) => {
    setFormError(null);
    setConfirmDelete(null);
    setEditor({
      isNew: false,
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      shortDesc: cat.shortDesc || '',
      fabricFocus: cat.fabricFocus || '',
      moqNote: cat.moqNote || 'Bulk from 25 units',
      silhouette: cat.silhouette || 'formal-blazer',
      swatchHex: cat.swatchHex || '#141414',
      imageUrl: cat.imageUrl || '',
      imagePublicId: cat.imagePublicId || '',
      active: cat.active !== false,
      visible: cat.visible,
      isDefault: Boolean(cat.isDefault),
      sortOrder: cat.sortOrder,
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;
    const cleanSlug = normalizeSlug(editor.slug || editor.name, 128);
    const dupError = findDuplicateCategory(categories, {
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
      const savedId = await saveCategoryToFirestore(
        {
          id: editor.id,
          name: editor.name.trim(),
          slug: cleanSlug,
          shortDesc: editor.shortDesc.trim(),
          fabricFocus: editor.fabricFocus.trim(),
          moqNote: editor.moqNote.trim() || 'Bulk from 25 units',
          silhouette: editor.silhouette || 'formal-blazer',
          swatchHex: editor.swatchHex || '#141414',
          imageUrl: editor.imageUrl || undefined,
          imagePublicId: editor.imagePublicId || undefined,
          active: editor.active,
          visible: editor.active ? editor.visible : false,
          isDefault: editor.isDefault,
          sortOrder: editor.sortOrder,
        },
        editor.isNew
      );

      if (editor.isDefault) {
        const nextList = editor.isNew
          ? [
              ...categories,
              {
                id: savedId,
                slug: cleanSlug,
                name: editor.name.trim(),
                shortDesc: editor.shortDesc.trim(),
                fabricFocus: editor.fabricFocus.trim(),
                moqNote: editor.moqNote.trim() || 'Bulk from 25 units',
                silhouette: editor.silhouette || 'formal-blazer',
                swatchHex: editor.swatchHex || '#141414',
                active: editor.active,
                visible: editor.active ? editor.visible : false,
                isDefault: true,
                sortOrder: editor.sortOrder,
              },
            ]
          : categories;
        await setDefaultCategoryInFirestore(savedId, nextList);
      }

      if (editor.isNew && onSelectCategory && editor.active) {
        onSelectCategory({
          id: savedId,
          slug: cleanSlug,
          name: editor.name.trim(),
          shortDesc: editor.shortDesc.trim(),
          fabricFocus: editor.fabricFocus.trim(),
          moqNote: editor.moqNote.trim() || 'Bulk from 25 units',
          silhouette: editor.silhouette || 'formal-blazer',
          swatchHex: editor.swatchHex || '#141414',
          imageUrl: editor.imageUrl || undefined,
          imagePublicId: editor.imagePublicId || undefined,
          active: editor.active,
          visible: editor.active ? editor.visible : false,
          isDefault: editor.isDefault,
          sortOrder: editor.sortOrder,
        });
      }

      onNotify(
        editor.isNew
          ? `Added category "${editor.name.trim()}" to Firestore.`
          : `Updated category "${editor.name.trim()}".`
      );
      setEditor(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save category.');
    } finally {
      setBusy(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sortedCategories.length) return;
    const current = sortedCategories[index];
    const swap = sortedCategories[targetIdx];
    const orderA = current.sortOrder;
    const orderB = swap.sortOrder === orderA ? orderA + direction : swap.sortOrder;
    setBusy(`move-${current.id}`);
    try {
      await Promise.all([
        saveCategoryToFirestore({ ...current, sortOrder: Math.max(0, orderB) }, false),
        saveCategoryToFirestore({ ...swap, sortOrder: Math.max(0, orderA) }, false),
      ]);
      onNotify(`Reordered "${current.name}".`);
    } catch {
      onNotify('Unable to reorder categories.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    const nextActive = !(cat.active !== false);
    setBusy(`toggle-active-${cat.id}`);
    try {
      await saveCategoryToFirestore(
        {
          ...cat,
          active: nextActive,
          visible: nextActive ? cat.visible : false,
        },
        false
      );
      onNotify(`"${cat.name}" marked ${nextActive ? 'Active' : 'Inactive'}.`);
    } catch {
      onNotify('Unable to update category status.');
    } finally {
      setBusy(null);
    }
  };

  const handleToggleVisible = async (cat: Category) => {
    const nextVisible = !cat.visible;
    setBusy(`toggle-vis-${cat.id}`);
    try {
      await saveCategoryToFirestore(
        {
          ...cat,
          visible: nextVisible,
          active: nextVisible ? true : cat.active !== false,
        },
        false
      );
      onNotify(
        `"${cat.name}" ${nextVisible ? 'shown on' : 'hidden from'} public storefront.`
      );
    } catch {
      onNotify('Unable to update storefront visibility.');
    } finally {
      setBusy(null);
    }
  };

  const handleSetDefault = async (cat: Category) => {
    setBusy(`default-${cat.id}`);
    try {
      await setDefaultCategoryInFirestore(cat.id, categories);
      onNotify(`"${cat.name}" set as the default product category.`);
    } catch {
      onNotify('Unable to set default category.');
    } finally {
      setBusy(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    const cat = confirmDelete;
    setBusy(`delete-${cat.id}`);
    try {
      if (cat.imagePublicId) {
        try {
          await deleteImageFromCloudinary(cat.imagePublicId);
        } catch {
          // Non-fatal cleanup
        }
      }
      await deleteCategoryFromFirestore(cat.id);
      setConfirmDelete(null);
      onNotify(`Deleted category "${cat.name}". Existing product records were preserved.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete category.');
    } finally {
      setBusy(null);
    }
  };

  const affectedCount = confirmDelete
    ? products.filter(
        (p) => p.categoryId === confirmDelete.id || p.categorySlug === confirmDelete.slug
      ).length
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
                  ? 'Add New Category'
                  : `Edit Category · ${editor.name}`
                : 'Category Library'}
            </h2>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              {editor
                ? 'Configure category details, active assignment status, and storefront visibility.'
                : `${sortedCategories.length} categories in Firestore · changes immediately sync with the product form.`}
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
                Add Category
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Category Library"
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
                  <label className="block font-medium text-black mb-1">Category Name *</label>
                  <input
                    type="text"
                    required
                    value={editor.name}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        name: e.target.value,
                        slug: editor.isNew ? normalizeSlug(e.target.value, 128) : editor.slug,
                      })
                    }
                    placeholder="e.g. Security Uniforms"
                    className="w-full px-3 py-2 border border-[#D4D4D4] focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">Unique Slug / ID *</label>
                  <input
                    type="text"
                    required
                    value={editor.slug}
                    onChange={(e) =>
                      setEditor({ ...editor, slug: normalizeSlug(e.target.value, 128) })
                    }
                    placeholder="security-uniforms"
                    className="w-full px-3 py-2 border border-[#D4D4D4] font-mono focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-black mb-1">
                  Short Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={editor.shortDesc}
                  onChange={(e) => setEditor({ ...editor, shortDesc: e.target.value })}
                  placeholder="Brief editorial summary shown on category cards."
                  className="w-full px-3 py-2 border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block font-medium text-black mb-1">Fabric Focus (Optional)</label>
                  <input
                    type="text"
                    value={editor.fabricFocus}
                    onChange={(e) => setEditor({ ...editor, fabricFocus: e.target.value })}
                    placeholder="e.g. Poly-Cotton Twill"
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-black mb-1">MOQ Note</label>
                  <input
                    type="text"
                    value={editor.moqNote}
                    onChange={(e) => setEditor({ ...editor, moqNote: e.target.value })}
                    className="w-full px-3 py-2 border border-[#D4D4D4]"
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

              <div>
                <label className="block font-medium text-black mb-1">
                  Default Studio Silhouette
                </label>
                <SearchableLibrarySelect
                  value={editor.silhouette}
                  options={silhouetteOptions}
                  searchPlaceholder="Search silhouettes..."
                  onChange={(val) => setEditor({ ...editor, silhouette: val })}
                  ariaLabel="Default category silhouette"
                />
              </div>

              {/* Optional Category Image */}
              <div className="space-y-2 border border-[#EAEAEA] bg-[#FAFAFA] p-3.5">
                <label className="block font-medium text-black">
                  Category Image (Optional · Cloudinary)
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-16 h-20 border border-[#E5E5E5] bg-white shrink-0 overflow-hidden">
                    <GarmentVisual
                      silhouette={editor.silhouette}
                      colorHex={editor.swatchHex}
                      imageUrl={editor.imageUrl || undefined}
                      alt={editor.name || 'Category preview'}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#D4D4D4] hover:border-black cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {busy === 'upload-img'
                          ? 'Uploading...'
                          : editor.imageUrl
                            ? 'Replace Image'
                            : 'Upload Image'}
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
                            const prevPublicId = editor.imagePublicId;
                            const asset = await uploadImageToCloudinary('categories', file);
                            if (prevPublicId && prevPublicId !== asset.publicId) {
                              try {
                                await deleteImageFromCloudinary(prevPublicId);
                              } catch {
                                // non-fatal
                              }
                            }
                            setEditor({
                              ...editor,
                              imageUrl: asset.url,
                              imagePublicId: asset.publicId,
                            });
                            onNotify('Category image uploaded.');
                          } catch (err) {
                            setFormError(
                              err instanceof Error ? err.message : 'Image upload failed.'
                            );
                          } finally {
                            setBusy(null);
                          }
                        }}
                      />
                    </label>
                    {editor.imageUrl && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (editor.imagePublicId) {
                              await deleteImageFromCloudinary(editor.imagePublicId);
                            }
                          } catch {
                            // proceed
                          }
                          setEditor({ ...editor, imageUrl: '', imagePublicId: '' });
                        }}
                        className="text-neutral-500 hover:text-black cursor-pointer"
                      >
                        Remove image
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
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        active: e.target.checked,
                        visible: e.target.checked ? editor.visible : false,
                      })
                    }
                  />
                  <span>Active (available in Product Form)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.visible && editor.active}
                    disabled={!editor.active}
                    onChange={(e) => setEditor({ ...editor, visible: e.target.checked })}
                  />
                  <span className={!editor.active ? 'text-neutral-400' : ''}>
                    Show on public storefront
                  </span>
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
                  <span>Default category for new products</span>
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
                      ? 'Save Category'
                      : 'Update Category'}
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
                        Delete category &ldquo;{confirmDelete.name}&rdquo;?
                      </p>
                      <p className="text-red-800 mt-0.5">
                        {affectedCount > 0
                          ? `${affectedCount} existing product(s) currently reference this category. Deleting removes it from new assignments, while existing products safely keep their stored category info.`
                          : 'This category is not used by any existing products and will be permanently removed.'}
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
                  placeholder="Search categories by name, slug, or description..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#D4D4D4] focus:border-black focus:outline-none"
                />
              </div>

              {filteredCategories.length === 0 ? (
                <div className="py-10 text-center border border-[#EFEFEF] text-xs text-neutral-500">
                  {sortedCategories.length === 0
                    ? 'No categories found in Firestore yet. Click "Add Category" to create one.'
                    : 'No categories match your search.'}
                </div>
              ) : (
                <div className="divide-y divide-[#EFEFEF] border border-[#E5E5E5]">
                  {filteredCategories.map((cat) => {
                    const globalIdx = sortedCategories.findIndex((c) => c.id === cat.id);
                    const count = products.filter(
                      (p) => p.categoryId === cat.id || p.categorySlug === cat.slug
                    ).length;
                    const isActive = cat.active !== false;

                    return (
                      <div
                        key={cat.id}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white hover:bg-[#FAFAFA]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-14 border border-[#EAEAEA] bg-[#F8F8F8] shrink-0 overflow-hidden">
                            <GarmentVisual
                              silhouette={cat.silhouette}
                              colorHex={cat.swatchHex}
                              imageUrl={cat.imageUrl}
                              alt={cat.name}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-xs font-semibold text-black truncate">
                                {cat.name}
                              </p>
                              {cat.isDefault && (
                                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-black text-white">
                                  Default
                                </span>
                              )}
                              <span
                                className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                                  isActive
                                    ? 'border-neutral-300 text-neutral-700 bg-white'
                                    : 'border-amber-300 text-amber-800 bg-amber-50'
                                }`}
                              >
                                {isActive ? 'Active' : 'Inactive'}
                              </span>
                              <span className="px-1.5 py-0.5 text-[10px] font-mono border border-[#E5E5E5] text-neutral-500 bg-[#F8F8F8]">
                                {cat.visible ? 'Storefront: On' : 'Storefront: Off'}
                              </span>
                            </div>
                            <p className="text-[11px] font-mono text-neutral-500 mt-0.5 truncate">
                              /{cat.slug} · {count} products · #{cat.sortOrder}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {onSelectCategory && isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCategory(cat);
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
                              globalIdx >= sortedCategories.length - 1 ||
                              busy !== null
                            }
                            onClick={() => void handleMove(globalIdx, 1)}
                            title="Move down"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-600 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {!cat.isDefault && (
                            <button
                              type="button"
                              disabled={busy !== null}
                              onClick={() => void handleSetDefault(cat)}
                              title="Set as default category"
                              className="p-1.5 border border-[#E5E5E5] text-neutral-600 hover:text-black hover:border-black disabled:opacity-30 cursor-pointer"
                            >
                              <Star className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => void handleToggleActive(cat)}
                            className="px-2 py-1 text-[11px] border border-[#E5E5E5] text-neutral-700 hover:border-black hover:text-black cursor-pointer"
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={busy !== null || !isActive}
                            onClick={() => void handleToggleVisible(cat)}
                            className="px-2 py-1 text-[11px] border border-[#E5E5E5] text-neutral-700 hover:border-black hover:text-black disabled:opacity-40 cursor-pointer"
                          >
                            {cat.visible ? 'Hide' : 'Show'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(cat)}
                            title="Edit category"
                            className="p-1.5 border border-[#E5E5E5] text-neutral-700 hover:text-black hover:border-black cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(cat)}
                            title="Delete category"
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
