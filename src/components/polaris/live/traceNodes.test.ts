import { describe, expect, it } from "vitest";
import { callflowRequestPath, callflowRows, traceSessions } from "./traceNodes";

const sample = {
  trace_id: "t1",
  e2e_sessions: [{
    e2e_session_id: "e2e-1",
    subscriber_pseudonyms: ["p-abc"],
    resolved_by_control: "lab-r1-test-ran",
    unresolved_reason: null,
    blocks: [
      { probe_id: "lab-r1-test-ran", node_role: ["CONTROL"], keys_admitted: true, members: 9, callflow: "/api/v1/e2e-sessions/e2e-1/callflow?probe_id=lab-r1-test-ran" },
      { probe_id: "lab-r1-test-b", node_role: ["SESSION"], keys_admitted: false, members: 2, callflow: "/api/v1/e2e-sessions/e2e-1/callflow?probe_id=lab-r1-test-b" },
      { probe_id: "old", node_role: null, keys_admitted: false, members: 1, callflow: "https://evil/x" },
    ],
  }],
};

describe("2.18.0 trace on the three nodes", () => {
  it("keeps the served block order and maps roles", () => {
    const s = traceSessions(sample)[0]!;
    expect(s.blocks.map(b => b.role.role)).toEqual(["CONTROL", "SESSION", "ADDITIONAL"]);
    expect(s.blocks[2]!.role.label).toBe("Sans rôle");
    expect(s.resolvedByControl).toBe("lab-r1-test-ran");
  });
  it("only follows call flow links of the API", () => {
    expect(callflowRequestPath("/api/v1/e2e-sessions/e2e-1/callflow?probe_id=x")).toBe("/e2e-sessions/e2e-1/callflow?probe_id=x");
    expect(callflowRequestPath("https://evil/x")).toBeNull();
    expect(traceSessions(sample)[0]!.blocks[2]!.callflowPath).toBeNull();
  });
  it("never carries the subscriber pseudonyms into the view", () => {
    expect(JSON.stringify(traceSessions(sample))).not.toContain("p-abc");
  });
  it("reads call flow rows in the served order", () => {
    const rows = callflowRows({ events: [{ event_id: "a", message: "InitialUEMessage", interface: "N2", capture_id: "abcdef123456", seq: 1 }, { event_id: "b", name: "PFCP Session Establishment", protocol: "PFCP", capture_id: "ffff0000", seq: 7 }] });
    expect(rows.map(r => r.name)).toEqual(["InitialUEMessage", "PFCP Session Establishment"]);
    expect(rows[0]!.order).toBe("abcdef12 · 1");
  });
});
