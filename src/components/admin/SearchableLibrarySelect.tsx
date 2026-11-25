import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Settings2 } from 'lucide-react';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  isLegacy?: boolean;
  thumbnail?: React.ReactNode;
}

interface SearchableLibrarySelectProps {
  value: string;
  options: SearchableOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  manageLabel?: string;
  onChange: (value: string) => void;
  onOpenManage?: () => void;
  ariaLabel?: string;
}

export const SearchableLibrarySelect: React.FC<SearchableLibrarySelectProps> = ({
  value,
  options,
  placeholder = 'Select an option...',
  searchPlaceholder = 'Search...',
  emptyText = 'No matching options found.',
  manageLabel,
  onChange,
  onOpenManage,
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.sublabel || '').toLowerCase().includes(q)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="w-full px-3 py-2 border border-[#D4D4D4] bg-white hover:border-black focus:border-black focus:outline-none flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.thumbnail && (
            <span className="w-5 h-6 shrink-0 border border-[#EAEAEA] bg-[#F8F8F8] overflow-hidden">
              {selectedOption.thumbnail}
            </span>
          )}
          <span className="truncate text-black font-medium">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.badge && (
            <span
              className={`shrink-0 px-1.5 py-0.5 text-[10px] font-mono border ${
                selectedOption.isLegacy
                  ? 'border-amber-300 bg-amber-50 text-amber-800'
                  : 'border-[#E5E5E5] bg-[#F5F5F5] text-neutral-600'
              }`}
            >
              {selectedOption.badge}
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-neutral-500 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1 z-40 bg-white border border-black/20 shadow-xl">
          <div className="p-2 border-b border-[#EFEFEF] flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full text-xs focus:outline-none bg-transparent"
            />
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-[#F5F5F5]">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-4 text-center text-[11px] text-neutral-500">{emptyText}</p>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setQuery('');
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-black text-white'
                        : 'hover:bg-[#F5F5F5] text-black'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 flex-1">
                      {opt.thumbnail && (
                        <span className="w-6 h-7 shrink-0 border border-[#E5E5E5] bg-[#F8F8F8] overflow-hidden">
                          {opt.thumbnail}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{opt.label}</span>
                        {opt.sublabel && (
                          <span
                            className={`block truncate text-[10px] font-mono ${
                              isSelected ? 'text-neutral-300' : 'text-neutral-500'
                            }`}
                          >
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span
                          className={`px-1.5 py-0.5 text-[10px] font-mono border ${
                            isSelected
                              ? 'border-white/30 bg-white/10 text-white'
                              : opt.isLegacy
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-[#E5E5E5] bg-[#F5F5F5] text-neutral-600'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {onOpenManage && manageLabel && (
            <div className="p-2 border-t border-[#EFEFEF] bg-[#FAFAFA]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setQuery('');
                  onOpenManage();
                }}
                className="w-full px-2.5 py-1.5 text-[11px] font-medium text-black border border-[#DCDCDC] bg-white hover:border-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Settings2 className="w-3 h-3" />
                {manageLabel}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
