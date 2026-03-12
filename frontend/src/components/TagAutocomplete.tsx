import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tagApi } from '@/lib/api';
import { Input } from '@/components/ui/input';
import type { Tag } from '@robodex/shared';

interface TagAutocompleteProps {
  selectedTags: number[];
  onTagsChange: (tagIds: number[]) => void;
  disabled?: boolean;
}

export default function TagAutocomplete({ selectedTags, onTagsChange, disabled }: TagAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const queryClient = useQueryClient();

  const { data: allTags, isLoading } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagApi.getAll(),
  });

  const createTagMutation = useMutation({
    mutationFn: (name: string) => tagApi.create(name),
    onSuccess: (newTag) => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      onTagsChange([...selectedTags, newTag.id]);
      setInputValue('');
    },
  });

  const selectedTagObjects = allTags?.filter((tag) => selectedTags.includes(tag.id)) || [];
  const unselectedTags = allTags?.filter((tag) => !selectedTags.includes(tag.id)) || [];

  const filteredSuggestions = inputValue.trim()
    ? unselectedTags.filter((tag) =>
        tag.name.toLowerCase().includes(inputValue.toLowerCase())
      )
    : unselectedTags;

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
      const exactMatch = unselectedTags.find(
        (tag) => tag.name.toLowerCase() === inputValue.trim().toLowerCase()
      );

      if (exactMatch) {
        // Add existing tag
        onTagsChange([...selectedTags, exactMatch.id]);
        setInputValue('');
      } else {
        // Create new tag
        createTagMutation.mutate(inputValue.trim());
      }
      setShowSuggestions(false);
    }
  };

  const handleSelectTag = (tag: Tag) => {
    onTagsChange([...selectedTags, tag.id]);
    setInputValue('');
    inputRef.current?.focus();
  };

  const handleRemoveTag = (tagId: number) => {
    onTagsChange(selectedTags.filter((id) => id !== tagId));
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
    return <div className="text-sm text-muted-foreground">Loading tags...</div>;
  }

  return (
    <div className="space-y-2">
      {/* Selected Tags */}
      {selectedTagObjects.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {selectedTagObjects.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1 px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded-full"
            >
              {tag.name}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag.id)}
                  className="ml-1 hover:text-red-600 focus:outline-none"
                  aria-label={`Remove ${tag.name}`}
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      ) : disabled ? (
        <p className="text-sm text-muted-foreground">No tags</p>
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
            placeholder="Add tag..."
            className="w-full"
          />

          {/* Suggestions Dropdown */}
          {showSuggestions && (filteredSuggestions.length > 0 || inputValue.trim()) && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
              {filteredSuggestions.length > 0 ? (
                <ul className="py-1">
                  {filteredSuggestions.map((tag) => (
                    <li key={tag.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault(); // Prevent input blur
                          handleSelectTag(tag);
                        }}
                        className="w-full text-left px-4 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                      >
                        {tag.name}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}

              {/* Create new tag option */}
              {inputValue.trim() &&
                !unselectedTags.some(
                  (tag) => tag.name.toLowerCase() === inputValue.trim().toLowerCase()
                ) && (
                  <div className="border-t border-gray-200">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault(); // Prevent input blur
                        createTagMutation.mutate(inputValue.trim());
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
