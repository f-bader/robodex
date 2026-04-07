import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { contactApi } from '@/lib/api';
import { BuildingIcon } from '@/components/ui/icons';

interface CompanyAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export default function CompanyAutocomplete({ value, onChange, disabled }: CompanyAutocompleteProps) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: companies } = useQuery({
    queryKey: ['companies'],
    queryFn: () => contactApi.getCompanies(),
  });

  const filteredSuggestions = value.trim()
    ? (companies || []).filter(
        (company) =>
          company.toLowerCase().includes(value.toLowerCase()) &&
          company.toLowerCase() !== value.toLowerCase()
      )
    : [];

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
    setShowSuggestions(true);
  };

  const handleInputFocus = () => {
    if (value.trim()) {
      setShowSuggestions(true);
    }
  };

  const handleInputBlur = () => {
    setTimeout(() => setShowSuggestions(false), 250);
  };

  const handleSelectCompany = (company: string) => {
    onChange(company);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <label className="block text-sm font-medium text-on-surface-variant mb-1.5">
        Company
      </label>
      <div className="relative">
        <BuildingIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          placeholder="Company"
          disabled={disabled}
          className="w-full h-10 pl-9 pr-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-transparent text-on-surface ring-offset-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors disabled:cursor-not-allowed disabled:opacity-38"
        />
      </div>

      {/* Suggestions Dropdown */}
      {showSuggestions && filteredSuggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] max-h-60 overflow-y-auto border border-outline-variant/50">
          <ul className="py-1">
            {filteredSuggestions.map((company) => (
              <li key={company}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectCompany(company);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-on-surface hover:bg-on-surface/8 focus:bg-on-surface/8 focus:outline-none transition-colors cursor-pointer flex items-center gap-2"
                >
                  <BuildingIcon size={14} className="text-on-surface-variant flex-shrink-0" />
                  {company}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
