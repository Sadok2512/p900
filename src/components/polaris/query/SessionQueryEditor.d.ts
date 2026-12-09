import type { ComponentType } from "react";
import type { CriteriaValue } from "./criteria-values";
export const SESSION_QUERY_BASE_COLUMN_KEYS: string[];
export const SESSION_QUERY_INTERFACE_COLUMNS: Record<string, [string, string][]>;
export function defaultVariableColumns(interfaces: string[]): string[];
export function defaultQueryColumns(interfaces: string[]): string[];
declare const SessionQueryEditor: ComponentType<{
  draft: Record<string, unknown>;
  setDraft: (draft: Record<string, unknown>) => void;
  dirty: boolean;
  run: () => void;
  save: () => void;
  cancel: () => void;
  sessionRows?: Record<string, unknown>[];
  onKpi?: (mode: 'display' | 'save', draft: Record<string, unknown>) => void;
}>;
export default SessionQueryEditor;

export type ProtocolMessage = {interface:string;protocol:string;name:string;observed?:boolean|undefined;params:{param_path:string;type?:string;observed?:boolean|undefined}[]};
export function catalogMessages(catalog:unknown):ProtocolMessage[];
export const Card: ComponentType<{title:string;children:import('react').ReactNode}>;
export const NetworkScope: ComponentType<{rat:string;nodes:string[];observedNodes:string[];onRat?:(value:string)=>void;onNode?:(value:string)=>void;disabled?:boolean;note?:string}>;
export const BuilderName: ComponentType<{label:string;placeholder:string;value:string;onChange:(value:string)=>void}>;
export const BuilderFooter: ComponentType<{label:string;summary:import('react').ReactNode;children:import('react').ReactNode}>;
export const ApplyCriteria: ComponentType<{disabled:boolean;onClick:()=>void;label?:string}>;
export const ProtocolExplorer: ComponentType<{
  d:{rat:string;conds:string[][]};up:(patch:{conds:string[][]})=>void;messages:ProtocolMessage[];demo?:boolean;queryApiEnabled?:boolean;appliedCriteria:string[][];reserveHeight?:number;english?:boolean;
  initial?:{interface:string;protocol:string;message:string;attribute?:string};
  attributePick?:{selected:string|null;onPick:(item:ProtocolMessage,path:string)=>void;onContext?:(context:{interface:string|null;protocol:string|null;message:string|null})=>void}|null;
  source?:{maxValues?:number;initial?:{interface:string;protocol:string;message:string};onMessage:(item:ProtocolMessage,whole?:boolean)=>void;valuesOf:(item:ProtocolMessage,path:string)=>string[];onValues:(item:ProtocolMessage,path:string,values:string[])=>void;renderAttribute:(item:ProtocolMessage,path:string,render:(values:CriteriaValue[],loading:boolean,truncated?:boolean)=>import('react').ReactNode)=>import('react').ReactNode};
}>;
export const CriteriaBar: ComponentType<{label:string;count:string;children:import('react').ReactNode;actions:import('react').ReactNode}>;
