/*
 * 2.18.0 — « Trace sur les 3 nodes » (Analyzer 2.67.70-c, C3) :
 * GET /live/traces/:id/e2e. Pure rules, no identity: the API serves
 * pseudonyms only, and this view never shows any subscriber identifier.
 */
import { probeRole, type RoleView } from "../admin/probeRole";

export type TraceBlock = { probeId: string; role: RoleView; keysAdmitted: boolean; members: number; callflowPath: string | null };
export type TraceSession = { id: string; resolvedByControl: string | null; unresolvedReason: string | null; blocks: TraceBlock[] };

const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Strips the served base so the path can be passed to request(). Refuses any other target. */
export function callflowRequestPath(served: unknown): string | null {
  const s = str(served);
  if (!s) return null;
  const rel = s.startsWith("/api/v1/") ? s.slice("/api/v1".length) : s;
  return rel.startsWith("/e2e-sessions/") ? rel : null;
}

export function traceSessions(data: unknown): TraceSession[] {
  const rows = isRec(data) && Array.isArray(data["e2e_sessions"]) ? data["e2e_sessions"] : [];
  return rows.filter(isRec).map(row => {
    const blocks = (Array.isArray(row["blocks"]) ? row["blocks"] : []).filter(isRec).map(b => {
      const keysAdmitted = b["keys_admitted"] === true;
      const role = keysAdmitted && b["node_role"] == null ? probeRole({ node_role: "CONTROL" }) : probeRole({ node_role: b["node_role"] });
      return {
        probeId: str(b["probe_id"]) ?? "?",
        role: b["node_role"] == null && !keysAdmitted ? { ...role, label: "Sans rôle", color: "#878787" } : role,
        keysAdmitted,
        members: typeof b["members"] === "number" ? b["members"] : 0,
        callflowPath: callflowRequestPath(b["callflow"]),
      };
    });
    return {
      id: str(row["e2e_session_id"]) ?? "?",
      resolvedByControl: str(row["resolved_by_control"]),
      unresolvedReason: str(row["unresolved_reason"]),
      blocks,
    };
  });
}

/** One event row of a block call flow, with no payload and no identity. */
export function callflowRows(data: unknown): { key: string; name: string; iface: string; order: string }[] {
  const list = Array.isArray(data) ? data : isRec(data) && Array.isArray(data["events"]) ? data["events"] : [];
  return list.filter(isRec).map((e, i) => ({
    key: str(e["event_id"]) ?? String(i),
    name: str(e["message"]) ?? str(e["message_name"]) ?? str(e["name"]) ?? str(e["procedure"]) ?? "—",
    iface: str(e["interface"]) ?? str(e["protocol"]) ?? "",
    order: `${str(e["capture_id"])?.slice(0, 8) ?? "?"} · ${e["seq"] ?? "?"}`,
  }));
}
