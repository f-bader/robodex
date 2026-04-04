import { cn } from '@/lib/utils';
import { getPhotoUrl } from '@/lib/utils';

interface AvatarProps {
  firstname: string;
  lastname?: string | null;
  photoPath?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-xl',
};

export default function Avatar({ firstname, lastname, photoPath, size = 'md', className }: AvatarProps) {
  const photoUrl = photoPath ? getPhotoUrl(photoPath) : null;
  const initials = lastname
    ? `${firstname[0]}${lastname[0]}`
    : firstname.slice(0, 2);

  return (
    <div
      className={cn(
        'rounded-full flex-shrink-0 overflow-hidden flex items-center justify-center font-medium uppercase',
        sizeClasses[size],
        !photoUrl && 'bg-primary-container text-on-primary-container',
        className
      )}
    >
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={`${firstname} ${lastname || ''}`}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
