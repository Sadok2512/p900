export type TopBarLiveState = "live" | "delayed" | "offline" | "demo";

export type TopBarLiveIndicator = {
  state: TopBarLiveState;
  label: "LIVE" | "RETARD" | "HORS LIGNE" | "DÉMO";
  /** Semantic POLARIS token (success/danger/warning/muted-foreground), never a raw colour. */
  tone: "success" | "danger" | "warning" | "muted";
  pulse: boolean;
};

type LiveIndicatorInput = {
  demo: boolean;
  apiReachable: boolean;
  pendingHistory?: readonly number[];
};

const OFFLINE: TopBarLiveIndicator = {
  state: "offline",
  label: "HORS LIGNE",
  tone: "danger",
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
  pendingHistory = [],
}: LiveIndicatorInput): TopBarLiveIndicator {
  if (demo) return { state: "demo", label: "DÉMO", tone: "muted", pulse: false };
  if (!apiReachable) return OFFLINE;
  if (pendingGrewForThreePolls(pendingHistory))
    return { state: "delayed", label: "RETARD", tone: "warning", pulse: false };
  return { state: "live", label: "LIVE", tone: "success", pulse: true };
}
