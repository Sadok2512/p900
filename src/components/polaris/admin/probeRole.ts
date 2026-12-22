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

/**
 * 2.17.1 — fixed roles must be unique per site (r206): one CONTROL, one SESSION.
 * Returns the ids of probes whose role duplicates another probe of the same site.
 * COMBINED counts as both. Probes without a site share the "" site.
 */
export function duplicateRoleIds(probes: { id: string; site?: unknown; role: RoleView }[]): Set<string> {
  const seen: Record<string, string[]> = {};
  for (const p of probes) {
    const site = String(p.site ?? "");
    const roles = p.role.role === "COMBINED" ? ["CONTROL", "SESSION"] : [p.role.role];
    for (const r of roles) {
      if (r !== "CONTROL" && r !== "SESSION") continue;
      (seen[`${site}|${r}`] ??= []).push(p.id);
    }
  }
  const dup = new Set<string>();
  for (const ids of Object.values(seen)) if (ids.length > 1) ids.forEach(i => dup.add(i));
  return dup;
}

/**
 * 2.19.0 — every site has its two fixed nodes (r209). Returns, per site seen in the
 * registry, the fixed roles nobody holds, so the Node Manager can show them as
 * « manquante ». COMBINED holds both. Sites listed in order of first appearance.
 */
export function missingFixedNodes(probes: { site?: unknown; role: RoleView }[]): { site: string; role: "CONTROL" | "SESSION" }[] {
  const sites: string[] = [];
  const held = new Set<string>();
  for (const p of probes) {
    const site = String(p.site ?? "");
    if (!sites.includes(site)) sites.push(site);
    const roles = p.role.role === "COMBINED" ? ["CONTROL", "SESSION"] : [p.role.role];
    roles.forEach(r => held.add(`${site}|${r}`));
  }
  const out: { site: string; role: "CONTROL" | "SESSION" }[] = [];
  for (const site of sites) for (const role of ["CONTROL", "SESSION"] as const) if (!held.has(`${site}|${role}`)) out.push({ site, role });
  return out;
}

/** 2.19.0 — Node Manager order: fixed nodes first (CONTROL, SESSION, COMBINED), then additional; site, then role order. */
export function fixedFirstCompare(a: { site?: unknown; role: RoleView }, b: { site?: unknown; role: RoleView }): number {
  const fa = a.role.role === "ADDITIONAL" ? 1 : 0, fb = b.role.role === "ADDITIONAL" ? 1 : 0;
  if (fa !== fb) return fa - fb;
  const sa = String(a.site ?? ""), sb = String(b.site ?? "");
  if (sa !== sb) return sa < sb ? -1 : 1;
  return a.role.order - b.role.order;
}
