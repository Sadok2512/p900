export type TopBarLiveState = "live" | "blocked" | "delayed" | "offline" | "demo";

export type TopBarLiveIndicator = {
  state: TopBarLiveState;
  label: "EN DIRECT" | "BLOQUÉ" | "RETARD" | "HORS LIGNE" | "DÉMO";
  /** Semantic POLARIS token (success/danger/warning/muted-foreground), never a raw colour. */
  tone: "success" | "danger" | "warning" | "muted";
  pulse: boolean;
};

type LiveIndicatorInput = {
  demo: boolean;
  apiReachable: boolean;
  captureState?: string;
  pendingHistory?: readonly number[];
};

const OFFLINE: TopBarLiveIndicator = {
  state: "offline",
  label: "HORS LIGNE",
  tone: "muted",
  pulse: false,
};

export function pendingGrewForThreePolls(history: readonly number[] = []): boolean {
  const recent = history.slice(-4);
  if (recent.length !== 4) return false;
  return recent.every((value, index) => index === 0 || value > (recent[index - 1] ?? value));
}

export function topBarLiveIndicator({
  demo,
  apiReachable,
  captureState,
  pendingHistory = [],
}: LiveIndicatorInput): TopBarLiveIndicator {
  if (demo) return { state: "demo", label: "DÉMO", tone: "muted", pulse: false };
  if (!apiReachable) return OFFLINE;
  if (captureState === "BLOCKED")
    return { state: "blocked", label: "BLOQUÉ", tone: "danger", pulse: false };
  if (pendingGrewForThreePolls(pendingHistory))
    return { state: "delayed", label: "RETARD", tone: "warning", pulse: false };
  if (captureState === "CAPTURING")
    return { state: "live", label: "EN DIRECT", tone: "success", pulse: true };
  return OFFLINE;
}
