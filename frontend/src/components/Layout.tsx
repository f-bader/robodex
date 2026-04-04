import BottomNav from './BottomNav';
import { SnackbarContainer } from './ui/Snackbar';

interface LayoutProps {
  children: React.ReactNode;
  hideBottomNav?: boolean;
}

export default function Layout({ children, hideBottomNav }: LayoutProps) {
  return (
    <div className="min-h-screen bg-surface">
      {children}
      {!hideBottomNav && <BottomNav />}
      <SnackbarContainer />
      {/* Bottom nav spacing on mobile */}
      {!hideBottomNav && <div className="h-16 lg:hidden" />}
    </div>
  );
}
