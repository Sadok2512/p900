import type { ComponentType } from "react";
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
}>;
export default SessionQueryEditor;
