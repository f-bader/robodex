import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { attributeApi } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import type { PersonalAttribute } from '@robodex/shared';

interface AttributeAutocompleteProps {
  selectedAttributes: number[];
  onAttributesChange: (attributeIds: number[]) => void;
  disabled?: boolean;
}

export default function AttributeAutocomplete({ selectedAttributes, onAttributesChange, disabled }: AttributeAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: allAttributes, isLoading } = useQuery({
    queryKey: ['attributes'],
    queryFn: () => attributeApi.getAll(),
  });

  const createAttributeMutation = useMutation({
    mutationFn: (name: string) => attributeApi.create(name),
    onSuccess: (newAttribute) => {
      queryClient.invalidateQueries({ queryKey: ['attributes'] });
      onAttributesChange([...selectedAttributes, newAttribute.id]);
      setInputValue('');
    },
  });

  const selectedAttributeObjects = allAttributes?.filter((attr) => selectedAttributes.includes(attr.id)) || [];
  const unselectedAttributes = allAttributes?.filter((attr) => !selectedAttributes.includes(attr.id)) || [];

  const filteredSuggestions = inputValue.trim()
    ? unselectedAttributes.filter((attr) =>
        attr.name.toLowerCase().includes(inputValue.toLowerCase())
      )
    : unselectedAttributes;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
    setShowSuggestions(true);
  };

  const handleInputFocus = () => {
    setShowSuggestions(true);
  };

  const handleInputBlur = () => {
    setTimeout(() => setShowSuggestions(false), 250);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();

      const exactMatch = unselectedAttributes.find(
        (attr) => attr.name.toLowerCase() === inputValue.trim().toLowerCase()
      );

      if (exactMatch) {
        onAttributesChange([...selectedAttributes, exactMatch.id]);
        setInputValue('');
      } else {
        createAttributeMutation.mutate(inputValue.trim());
      }
      setShowSuggestions(false);
    }
  };

  const handleSelectAttribute = (attr: PersonalAttribute) => {
    onAttributesChange([...selectedAttributes, attr.id]);
    setInputValue('');
    inputRef.current?.focus();
  };

  const handleRemoveAttribute = (attrId: number) => {
    onAttributesChange(selectedAttributes.filter((id) => id !== attrId));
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

  if (isLoading) {
    return <div className="text-sm text-on-surface-variant">Loading attributes...</div>;
  }

  return (
    <div className="space-y-2" ref={containerRef}>
      {/* Selected Attributes */}
      {selectedAttributeObjects.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedAttributeObjects.map((attr) => (
            <Chip
              key={attr.id}
              label={attr.name}
              variant="outlined"
              size="sm"
              onRemove={!disabled ? () => handleRemoveAttribute(attr.id) : undefined}
            />
          ))}
        </div>
      ) : disabled ? (
        <p className="text-sm text-on-surface-variant">No attributes</p>
      ) : null}

      {/* Input Field */}
      {!disabled && (
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            onKeyDown={handleKeyDown}
            placeholder="Add personal attribute..."
            className="w-full h-10 px-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
          />

          {/* Suggestions Dropdown */}
          {showSuggestions && (filteredSuggestions.length > 0 || inputValue.trim()) && (
            <div className="absolute z-10 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] max-h-60 overflow-y-auto border border-outline-variant/50">
              {filteredSuggestions.length > 0 && (
                <ul className="py-1">
                  {filteredSuggestions.map((attr) => (
                    <li key={attr.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectAttribute(attr);
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm text-on-surface hover:bg-on-surface/8 focus:bg-on-surface/8 focus:outline-none transition-colors cursor-pointer"
                      >
                        {attr.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Create new attribute option */}
              {inputValue.trim() &&
                !unselectedAttributes.some(
                  (attr) => attr.name.toLowerCase() === inputValue.trim().toLowerCase()
                ) && (
                  <div className="border-t border-outline-variant/50">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        createAttributeMutation.mutate(inputValue.trim());
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-sm text-primary hover:bg-primary/8 focus:bg-primary/8 focus:outline-none transition-colors cursor-pointer"
                    >
                      Create "{inputValue.trim()}"
                    </button>
                  </div>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
