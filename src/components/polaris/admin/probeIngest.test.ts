import { describe, expect, it } from "vitest";
import {
  ageLabel,
  countdownLabel,
  e2eCount,
  e2eSessionsPath,
  enrollErrorMessage,
  enrollmentFrom,
  ingestView,
  remainingSeconds,
} from "./probeIngest";

describe("ingestView (2.16.0)", () => {
  it("keeps a probe without ingest block as not served, never offline", () => {
    const view = ingestView({ probe_id: "local", ingest: null });
    expect(view.served).toBe(false);
    expect(view.state).toBe("NOT_SERVED");
    expect(view.label).toBe("—");
  });

  it("reads an online remote probe with its last segment and import state", () => {
    const view = ingestView({
      ingest: {
        state: "ONLINE",
        segments_received: 3,
        last_segment: { run: "run1", seq: 2, received_at_ms: 1000 },
        last_refusal: null,
        import: { state: "RUNNING" },
      },
    });
    expect(view).toMatchObject({
      served: true,
      state: "ONLINE",
      label: "En ligne",
      tone: "success",
      segments: 3,
      lastSegmentMs: 1000,
      lastSegmentRef: "run1 · seq 2",
      refusal: null,
      importState: "RUNNING",
      importLabel: "import en cours",
    });
  });

  it("keeps the last refusal as served", () => {
    const view = ingestView({
      ingest: {
        state: "OFFLINE",
        segments_received: 7,
        last_refusal: { status: 422, code: "SEGMENT_SHA256_OR_SIZE_MISMATCH", at_ms: 5 },
      },
    });
    expect(view.tone).toBe("danger");
    expect(view.refusal).toEqual({ status: 422, code: "SEGMENT_SHA256_OR_SIZE_MISMATCH", atMs: 5 });
  });

  it("labels a never-received probe and an unknown state without inventing one", () => {
    expect(ingestView({ ingest: { state: "NEVER_RECEIVED", segments_received: 0 } })).toMatchObject(
      { label: "Jamais reçue", tone: "warning", segments: 0 },
    );
    expect(ingestView({ ingest: { state: "WHATEVER" } })).toMatchObject({
      state: "UNKNOWN",
      label: "WHATEVER",
      tone: "muted",
    });
  });
});

describe("enrollment answer", () => {
  const answer = {
    probe_id: "lab-r1-test",
    certificate_sha256: "ab",
    bundle_url: "/api/v1/probes/lab-r1-test/enroll/bundle?token=t",
    expires_in_seconds: 900,
    single_use: true,
    install_command: "oiran-probe-install.sh enroll --bundle oiran-probe-lab-r1-test-enroll.tar",
  };

  it("reads the served shape", () => {
    expect(enrollmentFrom(answer)).toEqual({
      probeId: "lab-r1-test",
      bundleUrl: answer.bundle_url,
      expiresInSeconds: 900,
      installCommand: answer.install_command,
      certificateSha256: "ab",
    });
  });

  it("refuses a link that leaves the relay", () => {
    expect(enrollmentFrom({ ...answer, bundle_url: "https://example.org/x" })).toBeNull();
    expect(enrollmentFrom({ ...answer, install_command: undefined })).toBeNull();
  });

  it("counts down from the issue time and stops at zero", () => {
    const e = enrollmentFrom(answer)!;
    expect(remainingSeconds(e, 0, 0)).toBe(900);
    expect(remainingSeconds(e, 0, 61_000)).toBe(839);
    expect(remainingSeconds(e, 0, 2_000_000)).toBe(0);
    expect(countdownLabel(839)).toBe("13:59");
  });

  it("explains the served refusals", () => {
    expect(enrollErrorMessage({ code: "PROBE_ALREADY_ENROLLED", status: 409 })).toContain(
      "déjà un certificat",
    );
    expect(enrollErrorMessage({ status: 503 })).toContain("n'est pas configuré");
    expect(enrollErrorMessage({ status: 404 })).toContain("2.67.57");
  });
});

describe("helpers", () => {
  it("formats ages", () => {
    expect(ageLabel(null, 0)).toBeNull();
    expect(ageLabel(0, 30_000)).toBe("il y a 30 s");
    expect(ageLabel(0, 5 * 60_000)).toBe("il y a 5 min");
  });

  it("builds the per-probe e2e path and reads its meta", () => {
    expect(e2eSessionsPath("lab r1")).toBe("/e2e-sessions?probe_id=lab%20r1");
    expect(e2eCount({ matching: 4, total: 30 })).toEqual({
      matching: 4,
      total: 30,
      stale: false,
      computedAt: null,
    });
    expect(
      e2eCount({ matching: 2, total: 9, stale: true, computed_at: "2026-12-15T14:00:00Z" }),
    ).toEqual({ matching: 2, total: 9, stale: true, computedAt: "2026-12-15T14:00:00Z" });
    expect(e2eCount({ total: 30 })).toBeNull();
  });
});

describe("2.16.2 local probe", () => {
  it("shows a local probe as local, never as 'never received'", () => {
    const v = ingestView({ distributed: false, ingest: { state: "NEVER_RECEIVED", segments_received: 0 } });
    expect(v.state).toBe("LOCAL");
    expect(v.served).toBe(false);
    expect(v.label).toMatch(/Locale/);
  });
  it("keeps the ingest state of a distributed probe", () => {
    expect(ingestView({ distributed: true, ingest: { state: "OFFLINE" } }).state).toBe("OFFLINE");
  });
});

describe("2.16.3 heartbeat state", () => {
  it("shows ONLINE_IDLE as online at rest, never as unknown", () => {
    const v = ingestView({ distributed: true, ingest: { state: "ONLINE_IDLE" } });
    expect(v.state).toBe("ONLINE_IDLE");
    expect(v.tone).toBe("success");
    expect(v.label).toBe("En ligne · au repos");
  });
});
