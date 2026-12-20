/*
 * 2.17.0 — probe role (architecture r206): two fixed nodes per site, CONTROL and
 * SESSION, then ADDITIONAL probes per interface. The Analyzer serves `node_role`
 * from 2.67.70 (C0); until then the role is derived from the probe's interfaces
 * and marked as derived, never presented as served.
 */
export type ProbeRole = "CONTROL" | "SESSION" | "COMBINED" | "ADDITIONAL";
export type RoleView = { role: ProbeRole; source: "served" | "derived"; label: string; color: string; order: number };

const STYLE: Record<ProbeRole, { label: string; color: string; order: number }> = {
  CONTROL: { label: "Contrôle", color: "#7F77DD", order: 0 },
  SESSION: { label: "Session", color: "#1D9E75", order: 1 },
  COMBINED: { label: "Contrôle + Session", color: "#D85A30", order: 2 },
  ADDITIONAL: { label: "Additionnelle", color: "#BA7517", order: 3 },
};

const CONTROL_IF = new Set(["N2", "S1-MME", "S1MME", "N1"]);
const SESSION_IF = new Set(["N4", "S11", "SXA", "SXB"]);

const norm = (v: unknown) => String(v ?? "").trim().toUpperCase().replace(/\s+/g, "");

function served(raw: unknown): ProbeRole | null {
  const list = (Array.isArray(raw) ? raw : raw == null ? [] : [raw]).map(norm);
  const c = list.includes("CONTROL"), s = list.includes("SESSION");
  if (c && s) return "COMBINED";
  if (c) return "CONTROL";
  if (s) return "SESSION";
  if (list.includes("ADDITIONAL")) return "ADDITIONAL";
  return null;
}

export function probeRole(probe: { node_role?: unknown; interfaces?: unknown[] } | null | undefined): RoleView {
  const fromApi = served(probe?.node_role);
  let role: ProbeRole;
  let source: RoleView["source"];
  if (fromApi) {
    role = fromApi;
    source = "served";
  } else {
    const ifs = (probe?.interfaces ?? []).map(norm);
    const c = ifs.some(i => CONTROL_IF.has(i)), s = ifs.some(i => SESSION_IF.has(i));
    role = c && s ? "COMBINED" : c ? "CONTROL" : s ? "SESSION" : "ADDITIONAL";
    source = "derived";
  }
  return { role, source, ...STYLE[role] };
}

export const ROLE_LEGEND = (["CONTROL", "SESSION", "ADDITIONAL", "COMBINED"] as ProbeRole[]).map(r => ({ role: r, ...STYLE[r] }));
