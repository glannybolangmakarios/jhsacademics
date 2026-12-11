import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';

export interface MultiSelectOption {
  value: string;
  label: string;
  count: number;
}

interface ExcelMultiSelectProps {
  label: string;
  placeholder: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
}

export const ExcelMultiSelect: React.FC<ExcelMultiSelectProps> = ({
  label,
  placeholder,
  options,
  selected,
  onChange,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const selectAllVisible = () => {
    const merged = new Set([...selected, ...filteredOptions.map((o) => o.value)]);
    onChange(Array.from(merged));
  };

  const clearAll = () => {
    onChange([]);
  };

  const buttonSummary =
    selected.length === 0
      ? placeholder
      : selected.length === 1
      ? options.find((o) => o.value === selected[0])?.label || '1 dipilih'
      : `${selected.length} dipilih`;

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
        {label}
      </label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
          selected.length > 0
            ? 'bg-amber-50/70 border-amber-300 text-slate-900'
            : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
        }`}
      >
        <span className="truncate">{buttonSummary}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {selected.length > 0 && (
            <span className="font-mono-tabular text-[11px] font-bold px-1.5 py-0.5 rounded bg-[#FFC800] text-slate-950">
              {selected.length}
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden min-w-[230px]">
          <div className="p-2 border-b border-slate-100">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-slate-400"
              />
            </div>
            <div className="flex items-center justify-between mt-2 px-0.5 text-[11px]">
              <button
                type="button"
                onClick={selectAllVisible}
                className="font-semibold text-amber-700 hover:text-amber-900 cursor-pointer"
              >
                Pilih Semua
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Bersihkan
              </button>
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1.5 space-y-0.5">
            {filteredOptions.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">Tidak ditemukan</p>
            ) : (
              filteredOptions.map((opt) => {
                const isChecked = selected.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleValue(opt.value)}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors cursor-pointer ${
                      isChecked
                        ? 'bg-amber-50 text-slate-900 font-medium'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                          isChecked
                            ? 'bg-[#FFC800] border-[#FFC800] text-slate-950'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </span>
                      <span className="truncate">{opt.label}</span>
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                      {opt.count}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
