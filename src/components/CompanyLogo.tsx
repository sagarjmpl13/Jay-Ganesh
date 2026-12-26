import React from 'react';

export const COMPANY_LOGO_SRC = '/assets/aistudio/image_53586be7.png';

interface CompanyLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CompanyLogoProps['size']>, string> = {
  xs: 'h-6 w-6 rounded-md p-0.5',
  sm: 'h-8 w-8 rounded-lg p-0.5',
  md: 'h-9 w-9 rounded-lg p-0.5',
  lg: 'h-14 w-14 rounded-xl p-1',
  xl: 'h-20 w-20 rounded-2xl p-1.5',
};

export const CompanyLogo: React.FC<CompanyLogoProps> = ({ size = 'md', className = '' }) => {
  return (
    <span
      className={`qr-scan-surface inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-xs ring-1 ring-slate-200/80 ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src={COMPANY_LOGO_SRC}
        alt="Jay Ganesh Manohar Pvt. Ltd. Logo"
        className="h-full w-full object-contain"
      />
    </span>
  );
};
