import type { ReactNode } from 'react';

export type StatusTone = 'success' | 'warning' | 'danger' | 'muted';

export default function StatusIndicator({children,tone,active=false,title}:{
  children:ReactNode;tone:StatusTone;active?:boolean;title?:string;
}) {
  return <span className="polaris-status-indicator" data-status-tone={tone} title={title}>
    <span className="polaris-status-dot" data-active={active&&tone==='success'} aria-hidden="true"/>
    <span className="polaris-status-indicator-label">{children}</span>
  </span>;
}
