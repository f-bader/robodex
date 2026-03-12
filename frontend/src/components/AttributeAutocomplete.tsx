import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { attributeApi } from '@/lib/api';
import { Input } from '@/components/ui/input';
import type { PersonalAttribute } from '@robodex/shared';

interface AttributeAutocompleteProps {
  selectedAttributes: number[];
  onAttributesChange: (attributeIds: number[]) => void;
  disabled?: boolean;
}

export default function AttributeAutocomplete({ selectedAttributes, onAttributesChange, disabled }: AttributeAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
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
    // Delay to allow click on suggestions
    setTimeout(() => setShowSuggestions(false), 250);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();
      
      // Check if exact match exists
      const exactMatch = unselectedAttributes.find(
        (attr) => attr.name.toLowerCase() === inputValue.trim().toLowerCase()
      );

      if (exactMatch) {
        // Add existing attribute
        onAttributesChange([...selectedAttributes, exactMatch.id]);
        setInputValue('');
      } else {
        // Create new attribute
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
      if (inputRef.current && !inputRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Loading attributes...</div>;
  }

  return (
    <div className="space-y-2">
      {/* Selected Attributes */}
      {selectedAttributeObjects.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selectedAttributeObjects.map((attr) => (
            <span
              key={attr.id}
              className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-full"
            >
              {attr.name}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveAttribute(attr.id)}
                  className="ml-1 hover:text-red-600 focus:outline-none"
                  aria-label={`Remove ${attr.name}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      ) : disabled ? (
        <p className="text-sm text-muted-foreground">No attributes</p>
      ) : null}

      {/* Input Field */}
      {!disabled && (
        <div className="relative">
          <Input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={handleInputChange}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            onKeyDown={handleKeyDown}
            placeholder="Add personal attribute..."
            className="w-full"
          />

          {/* Suggestions Dropdown */}
          {showSuggestions && (filteredSuggestions.length > 0 || inputValue.trim()) && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
              {filteredSuggestions.length > 0 ? (
                <ul className="py-1">
                  {filteredSuggestions.map((attr) => (
                    <li key={attr.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault(); // Prevent input blur
                          handleSelectAttribute(attr);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                      >
                        {attr.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* Create new attribute option */}
              {inputValue.trim() &&
                !unselectedAttributes.some(
                  (attr) => attr.name.toLowerCase() === inputValue.trim().toLowerCase()
                ) && (
                  <div className="border-t border-gray-200">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault(); // Prevent input blur
                        createAttributeMutation.mutate(inputValue.trim());
                        setShowSuggestions(false);
                      }}
                      className="w-full text-left px-4 py-2 text-sm text-primary hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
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
