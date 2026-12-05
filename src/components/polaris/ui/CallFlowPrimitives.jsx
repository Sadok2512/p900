import React from 'react';

// Shared signaling geometry for the Analyzer and the live workspace.
export function CallFlowEntity({ x, name, compact = false }) {
  const width = compact ? 78 : 96;
  return <g>
    <title>{name}</title>
    <rect x={x-width/2} y={compact?4:8} width={width} height={24} rx="6" fill="var(--surface-2)" stroke="var(--border)"/>
    <text x={x} y={compact?20:24} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="var(--foreground)">
      {compact&&name.length>12?name.slice(0,11)+'…':name}
    </text>
  </g>;
}

export function CallFlowLifeline({x, top, bottom}) {
  return <line x1={x} x2={x} y1={top} y2={bottom} stroke="var(--border)"/>;
}

export function CallFlowArrow({x1, x2, y, color, selected, compact = false}) {
  const direction=x2>x1?1:-1;
  const weight=selected?(compact?2:2.5):(compact?1.5:1.2);
  if(compact&&x1===x2)return <path d={`M${x1} ${y-8} h14 v8 h-14 l5 -3 m-5 3 l5 3`} fill="none" stroke={color} strokeWidth={weight}/>;
  return <g>
    <line x1={x1} x2={x2-direction*7} y1={y} y2={y} stroke={color} strokeWidth={weight}/>
    <path d={`M${x2},${y} l${-direction*7},-3.5 l0,7 z`} fill={color}/>
  </g>;
}
