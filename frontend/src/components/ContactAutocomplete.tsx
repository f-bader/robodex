import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { contactApi } from '@/lib/api';
import Avatar from '@/components/ui/Avatar';

interface ContactAutocompleteProps {
  excludeContactIds?: number[];
  onSelect: (contactId: number, contactName: string) => void;
  disabled?: boolean;
}

export default function ContactAutocomplete({
  excludeContactIds = [],
  onSelect,
  disabled,
}: ContactAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const { data: allContacts, isLoading } = useQuery({
    queryKey: ['contacts'],
    queryFn: () => contactApi.getAll(),
  });

  const availableContacts = allContacts?.filter(
    (c) => !excludeContactIds.includes(c.id)
  ) || [];

  const filteredSuggestions = inputValue.trim()
    ? availableContacts.filter((c) => {
        const query = inputValue.toLowerCase();
        return (
          c.firstname.toLowerCase().includes(query) ||
          (c.lastname?.toLowerCase().includes(query) ?? false) ||
          (c.company?.toLowerCase().includes(query) ?? false)
        );
      })
    : availableContacts;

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

  const handleSelectContact = (contactId: number, contactName: string) => {
    onSelect(contactId, contactName);
    setInputValue('');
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

  if (disabled) return null;

  if (isLoading) {
    return <div className="text-sm text-on-surface-variant">Loading contacts...</div>;
  }

  return (
    <div className="relative" ref={containerRef}>
      <input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleInputFocus}
        onBlur={handleInputBlur}
        placeholder="Search contacts to add..."
        className="w-full h-10 px-3 rounded-[var(--radius-xs)] border border-outline text-sm bg-surface text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-colors"
      />

      {showSuggestions && filteredSuggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] max-h-60 overflow-y-auto border border-outline-variant/50">
          <ul className="py-1">
            {filteredSuggestions.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectContact(contact.id, `${contact.firstname} ${contact.lastname || ''}`.trim());
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-on-surface/8 focus:bg-on-surface/8 focus:outline-none flex items-center gap-3 transition-colors cursor-pointer"
                >
                  <Avatar
                    firstname={contact.firstname}
                    lastname={contact.lastname}
                    size="xs"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-on-surface truncate">
                      {contact.firstname} {contact.lastname}
                    </div>
                    {contact.company && (
                      <div className="text-xs text-on-surface-variant truncate">
                        {contact.company}
                      </div>
                    )}
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {showSuggestions && inputValue.trim() && filteredSuggestions.length === 0 && (
        <div className="absolute z-10 w-full mt-1 bg-surface-container rounded-[var(--radius-sm)] shadow-[var(--shadow-elevation-2)] border border-outline-variant/50">
          <div className="px-4 py-3 text-sm text-on-surface-variant">
            No matching contacts found
          </div>
        </div>
      )}
    </div>
  );
}
