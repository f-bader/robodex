import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tagApi } from '@/lib/api';
import Chip from '@/components/ui/Chip';
import type { Tag } from '@robodex/shared';

interface TagAutocompleteProps {
  selectedTags: number[];
  onTagsChange: (tagIds: number[]) => void;
  disabled?: boolean;
}

export default function TagAutocomplete({ selectedTags, onTagsChange, disabled }: TagAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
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
    setTimeout(() => setShowSuggestions(false), 250);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && inputValue.trim()) {
      e.preventDefault();

      const exactMatch = unselectedTags.find(
        (tag) => tag.name.toLowerCase() === inputValue.trim().toLowerCase()
      );

      if (exactMatch) {
        onTagsChange([...selectedTags, exactMatch.id]);
        setInputValue('');
      } else {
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
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (isLoading) {
    return <div className="text-sm text-on-surface-variant">Loading tags...</div>;
  }

  return (
    <div className="space-y-2" ref={containerRef}>
      {/* Selected Tags */}
      {selectedTagObjects.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {selectedTagObjects.map((tag) => (
            <Chip
              key={tag.id}
              label={tag.name}
              variant="tonal"
              size="sm"
              onRemove={!disabled ? () => handleRemoveTag(tag.id) : undefined}
            />
          ))}
        </div>
      ) : disabled ? (
        <p className="text-sm text-on-surface-variant">No tags</p>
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
            placeholder="Add tag..."
            className="w-full h-10 px-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
          />

          {/* Suggestions Dropdown */}
          {showSuggestions && (filteredSuggestions.length > 0 || inputValue.trim()) && (
            <div className="absolute z-10 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] max-h-60 overflow-y-auto border border-outline-variant/50">
              {filteredSuggestions.length > 0 && (
                <ul className="py-1">
                  {filteredSuggestions.map((tag) => (
                    <li key={tag.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectTag(tag);
                        }}
                        className="w-full text-left px-4 py-2.5 text-sm text-on-surface hover:bg-on-surface/8 focus:bg-on-surface/8 focus:outline-none transition-colors cursor-pointer"
                      >
                        {tag.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Create new tag option */}
              {inputValue.trim() &&
                !unselectedTags.some(
                  (tag) => tag.name.toLowerCase() === inputValue.trim().toLowerCase()
                ) && (
                  <div className="border-t border-outline-variant/50">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        createTagMutation.mutate(inputValue.trim());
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
