import { useQuery } from '@tanstack/react-query';
import { tagApi } from '@/lib/api';
import { getPhotoUrl, cn } from '@/lib/utils';
import type { ContactWithRelations, Tag } from '@robodex/shared';
import { useMemo } from 'react';

interface TagCloudProps {
  contacts: ContactWithRelations[];
  selectedTagIds: number[];
  onToggleTag: (tagId: number) => void;
}

interface TagWithContacts extends Tag {
  tagContacts: ContactWithRelations[];
}

function MiniAvatar({ contact, index }: { contact: ContactWithRelations; index: number }) {
  const photoUrl = contact.photo_path ? getPhotoUrl(contact.photo_path) : null;
  const initials = contact.lastname
    ? `${contact.firstname[0]}${contact.lastname[0]}`
    : contact.firstname.slice(0, 2);

  return (
    <div
      className={cn(
        'w-5 h-5 rounded-full border-2 border-surface flex-shrink-0 overflow-hidden',
        index > 0 && '-ml-1.5',
      )}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={contact.firstname}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full bg-primary/20 text-primary flex items-center justify-center text-[7px] font-semibold uppercase leading-none">
          {initials}
        </div>
      )}
    </div>
  );
}

export default function TagCloud({ contacts, selectedTagIds, onToggleTag }: TagCloudProps) {
  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagApi.getAll(),
  });

  const tagsWithContacts = useMemo<TagWithContacts[]>(() => {
    if (!tags || !contacts) return [];

    const contactsByTag = new Map<number, ContactWithRelations[]>();
    for (const contact of contacts) {
      if (!contact.tags) continue;
      for (const tag of contact.tags) {
        const list = contactsByTag.get(tag.id);
        if (list) {
          list.push(contact);
        } else {
          contactsByTag.set(tag.id, [contact]);
        }
      }
    }

    return tags
      .map((tag) => ({
        ...tag,
        tagContacts: contactsByTag.get(tag.id) || [],
      }))
      .filter((t) => t.tagContacts.length > 0)
      .sort((a, b) => b.tagContacts.length - a.tagContacts.length);
  }, [tags, contacts]);

  if (!tagsWithContacts.length) return null;

  return (
    <div className="mb-6">
      <div className="flex flex-wrap gap-2">
        {tagsWithContacts.map((tag) => {
          const isSelected = selectedTagIds.includes(tag.id);
          const previewContacts = tag.tagContacts.slice(0, 4);
          const overflow = tag.tagContacts.length - previewContacts.length;

          return (
            <button
              key={tag.id}
              onClick={() => onToggleTag(tag.id)}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-all duration-150 cursor-pointer select-none',
                'hover:shadow-[var(--shadow-elevation-1)]',
                isSelected
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-secondary-container text-on-secondary-container hover:bg-secondary-container/80',
              )}
            >
              {/* Mini photo stack */}
              <div className="flex items-center">
                {previewContacts.map((contact, i) => (
                  <MiniAvatar
                    key={contact.id}
                    contact={contact}
                    index={i}
                  />
                ))}
                {overflow > 0 && (
                  <div
                    className={cn(
                      'w-5 h-5 rounded-full border-2 border-surface -ml-1.5 flex-shrink-0',
                      'flex items-center justify-center text-[7px] font-semibold leading-none',
                      isSelected
                        ? 'bg-on-primary/20 text-on-primary'
                        : 'bg-on-secondary-container/15 text-on-secondary-container',
                    )}
                  >
                    +{overflow}
                  </div>
                )}
              </div>

              {/* Tag name and count */}
              <span>{tag.name}</span>
              <span
                className={cn(
                  'text-xs',
                  isSelected ? 'text-on-primary/70' : 'text-on-secondary-container/60',
                )}
              >
                ({tag.tagContacts.length})
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
