import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { SearchIcon } from './ui/icons';
import { useState } from 'react';

const desktopNavItems = [
  { path: '/', label: 'Home' },
  { path: '/contacts', label: 'Contacts' },
  { path: '/network', label: 'Network' },
  { path: '/events', label: 'Events' },
  { path: '/insights', label: 'Insights' },
  { path: '/settings', label: 'Settings' },
];

interface AppBarProps {
  title?: string;
  showBack?: boolean;
  onBack?: () => void;
  showSearch?: boolean;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  actions?: React.ReactNode;
}

export default function AppBar({
  title,
  showBack,
  onBack,
  showSearch = false,
  searchQuery,
  onSearchChange,
  actions,
}: AppBarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <header className="sticky top-0 z-30 bg-surface-container-low border-b border-outline-variant/50">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center h-16 px-4 gap-3">
          {/* Left side: back or logo */}
          {showBack ? (
            <button
              onClick={onBack || (() => navigate(-1))}
              className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-on-surface/8 transition-colors text-on-surface cursor-pointer -ml-2"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </button>
          ) : (
            <button
              onClick={() => navigate('/')}
              className="text-lg font-semibold text-primary tracking-tight hover:opacity-80 transition-opacity cursor-pointer select-none flex-shrink-0"
            >
              {title || 'Robodex'}
            </button>
          )}

          {showBack && title && (
            <h1 className="text-lg font-medium text-on-surface truncate">
              {title}
            </h1>
          )}

          {/* Desktop navigation */}
          <nav className="hidden lg:flex items-center gap-1 ml-6">
            {desktopNavItems.map(({ path, label }) => (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={cn(
                  'px-4 h-9 rounded-full text-sm font-medium transition-colors cursor-pointer select-none',
                  isActive(path)
                    ? 'bg-secondary-container text-on-secondary-container'
                    : 'text-on-surface-variant hover:bg-on-surface/8'
                )}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Desktop search */}
          {showSearch && onSearchChange && (
            <div className="hidden sm:flex items-center max-w-md flex-1">
              <div className="relative w-full">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" size={18} />
                <input
                  type="text"
                  value={searchQuery || ''}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search..."
                  className="w-full h-10 pl-10 pr-4 rounded-full bg-surface-container-highest/60 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:bg-surface-container-highest transition-colors"
                />
              </div>
            </div>
          )}

          {/* Mobile search toggle */}
          {showSearch && onSearchChange && (
            <button
              onClick={() => setMobileSearchOpen(true)}
              className="sm:hidden flex items-center justify-center w-10 h-10 rounded-full hover:bg-on-surface/8 text-on-surface-variant cursor-pointer"
            >
              <SearchIcon size={20} />
            </button>
          )}

          {/* Actions */}
          {actions}
        </div>
      </div>

      {/* Mobile search overlay */}
      {mobileSearchOpen && showSearch && onSearchChange && (
        <div className="sm:hidden fixed inset-0 z-50 bg-surface">
          <div className="flex items-center h-16 px-4 gap-3 border-b border-outline-variant/50">
            <button
              onClick={() => setMobileSearchOpen(false)}
              className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-on-surface/8 text-on-surface cursor-pointer"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </button>
            <input
              type="text"
              autoFocus
              value={searchQuery || ''}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search..."
              className="flex-1 h-10 bg-transparent text-base text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-on-surface/8 text-on-surface-variant cursor-pointer"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
