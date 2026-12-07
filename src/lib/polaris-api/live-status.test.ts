import { describe, expect, it } from "vitest";
import { topBarLiveIndicator } from "./live-status";

describe("top bar live connection", () => {
  it.each([
    ["reachable", {demo:false,apiReachable:true,pendingHistory:[4,4,3,3]}, "live", "LIVE", "success", true],
    ["degraded", {demo:false,apiReachable:true,pendingHistory:[4,5,6,7]}, "delayed", "RETARD", "warning", false],
    ["offline", {demo:false,apiReachable:false}, "offline", "HORS LIGNE", "danger", false],
    ["demo", {demo:true,apiReachable:true}, "demo", "DÉMO", "muted", false],
  ] as const)("%s", (_name,input,state,label,tone,pulse) => {
    expect(topBarLiveIndicator(input)).toEqual({state,label,tone,pulse});
  });
});
