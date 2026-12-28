'use client';

interface BrandLogoProps {
  /** Square icon size matching the old CC / GraduationCap icon boxes */
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-7 h-7 rounded-lg',
  sm: 'w-9 h-9 rounded-xl',
  md: 'w-10 h-10 rounded-xl',
  lg: 'w-12 h-12 rounded-2xl',
};

export default function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden shadow-xs shrink-0 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/campusconnect-icon.png"
        alt="CampusConnect icon"
        className="w-full h-full object-cover scale-[1.12] select-none pointer-events-none"
        draggable={false}
      />
    </span>
  );
}
