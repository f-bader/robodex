import { cn } from '@/lib/utils';

interface TabsProps {
  tabs: { id: string; label: string; icon?: React.ReactNode }[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export default function Tabs({ tabs, activeTab, onChange, className }: TabsProps) {
  return (
    <div className={cn('flex border-b border-outline-variant', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={tab.id === activeTab}
          onClick={() => onChange(tab.id)}
          className={cn(
            'flex items-center justify-center gap-2 px-4 h-12 text-sm font-medium transition-colors relative select-none cursor-pointer',
            tab.id === activeTab
              ? 'text-primary'
              : 'text-on-surface-variant hover:text-on-surface hover:bg-on-surface/4'
          )}
        >
          {tab.icon}
          <span>{tab.label}</span>
          {tab.id === activeTab && (
            <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary rounded-t-full" />
          )}
        </button>
      ))}
    </div>
  );
}
