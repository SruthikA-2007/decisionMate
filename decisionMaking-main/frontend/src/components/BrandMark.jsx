import React from 'react';

export function BrandMark({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#EBC4A5" />
      <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" stroke="#9D6B53" strokeOpacity="0.35" strokeWidth="1.5" />
      <circle cx="20" cy="17" r="7.5" fill="#D58B70" />
      <path d="M8 25.5H32" stroke="#59443B" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M20 11V29.5" stroke="#59443B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M14.5 29.5H25.5" stroke="#59443B" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="11.5" cy="22" r="2.3" fill="#59443B" />
      <circle cx="28.5" cy="22" r="2.3" fill="#9D6B53" />
    </svg>
  );
}
