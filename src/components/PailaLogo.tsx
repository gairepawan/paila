import React from 'react';

interface PailaLogoProps {
  size?: number;
  className?: string;
}

export const PailaLogoMark: React.FC<PailaLogoProps> = ({ size = 40, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 128 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="128" height="128" rx="30" fill="#2F5541" />
    <path
      d="M71 53C63 51 54 43 52 30C64 29 73 37 74 49C74.2 51 72.8 53.3 71 53Z"
      fill="#9FC08D"
    />
    <path
      d="M74 52C75 40 84 32 97 32C96 44 88 53 77 54C75.2 54.2 73.8 53.5 74 52Z"
      fill="#DCE6C1"
    />
    <path
      d="M24 91H43C46.3 91 49 88.3 49 85V75C49 71.7 51.7 69 55 69H67C70.3 69 73 66.3 73 63V56C73 53.8 74.8 52 77 52H85"
      stroke="#F7F6F0"
      strokeWidth="9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const PailaWordmark: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-3 select-none">
    <PailaLogoMark size={compact ? 36 : 42} className="shrink-0 shadow-sm rounded-[10px]" />
    <div className="leading-none">
      <div className="text-[20px] font-bold tracking-[-0.03em] text-[#1E352B]">
        Paila<span className="text-[#2F5541]">.</span>
      </div>
      <div className="font-nepali text-[11px] font-medium text-[#5A7263] mt-0.5 tracking-wide">
        पाइला
      </div>
    </div>
  </div>
);
