import { useNavigate, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { HomeIcon, PeopleIcon, NetworkIcon, EventIcon, InsightsIcon, SettingsIcon } from './ui/icons';

const navItems = [
  { path: '/', label: 'Home', icon: HomeIcon },
  { path: '/contacts', label: 'Contacts', icon: PeopleIcon },
  { path: '/network', label: 'Network', icon: NetworkIcon },
  { path: '/events', label: 'Events', icon: EventIcon },
  { path: '/insights', label: 'Insights', icon: InsightsIcon },
  { path: '/settings', label: 'Settings', icon: SettingsIcon },
];

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-surface-container border-t border-outline-variant lg:hidden safe-area-bottom">
      <div className="flex items-center justify-around h-16">
        {navItems.map(({ path, label, icon: Icon }) => {
          const active = isActive(path);
          return (
            <button
              key={path}
              onClick={() => navigate(path)}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 w-full h-full transition-colors select-none cursor-pointer',
                active ? 'text-primary' : 'text-on-surface-variant'
              )}
            >
              <div className={cn(
                'flex items-center justify-center w-16 h-8 rounded-full transition-colors',
                active && 'bg-secondary-container'
              )}>
                <Icon size={20} />
              </div>
              <span className="text-xs font-medium">{label}</span>
            </button>
          );
        })}
      </div>
      {/* Safe area padding for notch devices */}
      <div className="h-[env(safe-area-inset-bottom,0px)] bg-surface-container" />
    </nav>
  );
}
