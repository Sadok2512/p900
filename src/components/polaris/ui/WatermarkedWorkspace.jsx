import React from 'react';
import './watermarked-workspace.css';

export default function WatermarkedWorkspace({ as: Element = 'div', className = '', children, watermark = true }) {
  return <Element className={`polaris-watermarked-workspace ${className}`}>
    {watermark && <svg aria-hidden="true" focusable="false" className="polaris-workspace-watermark" viewBox="934 34 52 52">
      {/* Cardinal and diagonal paths from the POLARIS Settings artwork. */}
      <path d="M960 34 L963 57 L986 60 L963 63 L960 86 L957 63 L934 60 L957 57 Z" />
      <path d="M960 48 L962 58 L972 60 L962 62 L960 72 L958 62 L948 60 L958 58 Z" transform="rotate(45 960 60)" />
    </svg>}
    <div className="polaris-watermarked-scroll scroll-thin">{children}</div>
  </Element>;
}
