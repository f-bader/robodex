import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { contactApi } from '@/lib/api';
import { Input } from '@/components/ui/input';

interface ContactAutocompleteProps {
  excludeContactIds?: number[];
  onSelect: (contactId: number) => void;
  disabled?: boolean;
}

export default function ContactAutocomplete({
  excludeContactIds = [],
  onSelect,
  disabled,
}: ContactAutocompleteProps) {
  const [inputValue, setInputValue] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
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

  const handleSelectContact = (contactId: number) => {
    onSelect(contactId);
    setInputValue('');
    inputRef.current?.focus();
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

  if (disabled) return null;

  if (isLoading) {
    return <div className="text-sm text-muted-foreground">Loading contacts...</div>;
  }

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        type="text"
        value={inputValue}
        onChange={handleInputChange}
        onFocus={handleInputFocus}
        onBlur={handleInputBlur}
        placeholder="Search contacts to add..."
        className="w-full"
      />

      {showSuggestions && filteredSuggestions.length > 0 && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
          <ul className="py-1">
            {filteredSuggestions.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelectContact(contact.id);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none flex items-center gap-3"
                >
                  <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium flex-shrink-0">
                    {contact.lastname
                      ? `${contact.firstname[0]}${contact.lastname[0]}`.toUpperCase()
                      : contact.firstname.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {contact.firstname} {contact.lastname}
                    </div>
                    {contact.company && (
                      <div className="text-sm text-muted-foreground truncate">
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
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg">
          <div className="px-4 py-3 text-sm text-muted-foreground">
            No matching contacts found
          </div>
        </div>
      )}
    </div>
  );
}
