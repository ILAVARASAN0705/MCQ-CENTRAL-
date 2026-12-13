import React from 'react';

interface MCQLogoProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
  withSparkle?: boolean;
}

export const MCQLogo: React.FC<MCQLogoProps> = ({ 
  size = 'md', 
  className = '',
  withSparkle = true
}) => {
  // Dimension mapping
  const sizePx = typeof size === 'number' 
    ? size 
    : size === 'xs' 
    ? 24 
    : size === 'sm' 
    ? 32 
    : size === 'md' 
    ? 40 
    : size === 'lg' 
    ? 56 
    : 80;

  return (
    <div 
      className={`relative inline-flex items-center justify-center select-none shrink-0 ${className}`}
      style={{ width: sizePx, height: sizePx }}
    >
      <svg
        viewBox="0 0 200 200"
        width={sizePx}
        height={sizePx}
        className="w-full h-full drop-shadow-md transition-transform hover:scale-[1.03]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          {/* Monochrome Black & White Gradient (ChatGPT Theme) */}
          <linearGradient id="mcqBgGradient" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4a525d" />
            <stop offset="50%" stopColor="#3a4149" />
            <stop offset="100%" stopColor="#2e343b" />
          </linearGradient>

          {/* Top highlight for subtle monochrome bevel */}
          <linearGradient id="mcqHighlight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
            <stop offset="40%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>

          {/* Outer soft monochrome shadow */}
          <filter id="mcqSoftShadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="4" stdDeviation="6" floodColor="#000000" floodOpacity="0.25" />
          </filter>
        </defs>

        {/* Base Rounded Rectangle */}
        <rect
          x="12"
          y="12"
          width="176"
          height="176"
          rx="46"
          ry="46"
          fill="url(#mcqBgGradient)"
          filter="url(#mcqSoftShadow)"
        />

        {/* Inner Top Highlight Bevel */}
        <rect
          x="14"
          y="14"
          width="172"
          height="90"
          rx="44"
          ry="44"
          fill="url(#mcqHighlight)"
        />

        {/* Crisp Border Stroke */}
        <rect
          x="12"
          y="12"
          width="176"
          height="176"
          rx="46"
          ry="46"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeOpacity="0.25"
        />

        {/* Bold Pure White "MCQ" Typography */}
        <text
          x="100"
          y="124"
          textAnchor="middle"
          fill="#FFFFFF"
          fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Plus Jakarta Sans', 'Inter', 'Arial Black', sans-serif"
          fontWeight="900"
          fontSize="68"
          letterSpacing="-1.5"
          style={{
            fontVariationSettings: '"wght" 900',
            textShadow: '0 2px 4px rgba(15, 23, 42, 0.25)'
          }}
        >
          MCQ
        </text>

        {/* Subtle decorative bottom-right sparkle star if enabled */}
        {withSparkle && (
          <path
            d="M 175 168 Q 175 174 181 174 Q 175 174 175 180 Q 175 174 169 174 Q 175 174 175 168 Z"
            fill="#FFFFFF"
            opacity="0.75"
          />
        )}
      </svg>
    </div>
  );
};
