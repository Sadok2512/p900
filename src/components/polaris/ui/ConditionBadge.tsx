import { interfaceName, interfaceProtocolLabel } from '@/lib/polaris-ui/interfaceProtocol';
import { interfaceBackground, interfaceInk, interfaceLine } from '@/lib/polaris-ui/interfaceColors';
import type { CSSProperties } from 'react';
import type { ReactNode } from "react";
import { conditionTone } from "@/lib/polaris-ui/conditionTone";

type Props = { field: string; value: string; op?: string; size?: "sm" | "md"; className?: string; children?: ReactNode };

/** Shared query-condition chip; colour follows the condition category (not operational status). */
export function ConditionBadge({ field, value, op = "=", size = "sm", className = "", children }: Props) {
  const shown = field.toLowerCase()==='interface' ? interfaceProtocolLabel(value) : value;
  const label = `${field} ${op} ${shown}`;
  // Interface chips reuse the Ladder / Live Trace family tokens; orange stays reserved for alerts.
  const ifc = field.toLowerCase()==='interface' ? interfaceName(value) : '';
  const style = ifc ? ({ '--cond-bg': interfaceBackground(ifc), '--cond-fg': interfaceInk(ifc), '--cond-line': interfaceLine(ifc) } as CSSProperties) : undefined;
  const h = size === "md" ? "h-8 text-[12.5px] px-2.5" : "h-[22px] text-[11.5px] px-2";
  return (
    <span data-cond={conditionTone(field, value)} style={style} title={label} className={`polaris-cond inline-flex items-center gap-1 max-w-full rounded-md border whitespace-nowrap ${h} ${className}`}>
      <span className="opacity-75">{field}</span><span className="opacity-60">{op}</span><span className="font-medium truncate">{shown}</span>
      {children}
    </span>
  );
}
