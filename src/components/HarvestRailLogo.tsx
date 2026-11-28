import React from 'react';

interface HarvestRailLogoProps {
  className?: string;
  size?: number;
}

export const HarvestRailLogo: React.FC<HarvestRailLogoProps> = ({
  className = '',
  size = 36,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105 ${className}`}
    >
      <rect
        width="36"
        height="36"
        rx="10"
        className="fill-emerald-700 dark:fill-emerald-600 transition-colors duration-200"
      />
      <path
        d="M7 24.5H29"
        stroke="#A7F3D0"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-0.5"
      />
      <path
        d="M10.5 28.5H25.5"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinecap="round"
        className="transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-x-0.5"
      />
      <g className="origin-[18px_24px] transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-3">
        <path
          d="M18 24.5V11.5"
          stroke="#FFFFFF"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M18 16.5C14.2 16.5 11.2 13.8 11 9.5C15.1 9.7 18 12.6 18 16.5Z"
          fill="#A7F3D0"
        />
        <path
          d="M18 14.5C18 10.4 21.1 7.4 25.5 7.2C25.3 11.7 22.1 14.5 18 14.5Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
};
