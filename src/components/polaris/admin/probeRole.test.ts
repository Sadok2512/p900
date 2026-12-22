import { describe, expect, it } from "vitest";
import { probeRole } from "./probeRole";

describe("2.17.0 probe role", () => {
  it("uses the served node_role first", () => {
    expect(probeRole({ node_role: "CONTROL", interfaces: ["N4"] })).toMatchObject({ role: "CONTROL", source: "served" });
    expect(probeRole({ node_role: ["CONTROL", "SESSION"] }).role).toBe("COMBINED");
  });
  it("derives the role from interfaces and says it is derived", () => {
    expect(probeRole({ interfaces: ["N2"] })).toMatchObject({ role: "CONTROL", source: "derived" });
    expect(probeRole({ interfaces: ["N4", "SBI"] }).role).toBe("SESSION");
    expect(probeRole({ interfaces: ["N3"] }).role).toBe("ADDITIONAL");
  });
  it("flags a probe on both N2 and N4 as combined", () => {
    expect(probeRole({ interfaces: ["N2", "SBI", "N4", "N3"] }).role).toBe("COMBINED");
  });
  it("gives each role its own colour", () => {
    const colours = new Set(["CONTROL", "SESSION", "ADDITIONAL", "COMBINED"].map(r => probeRole({ node_role: r === "COMBINED" ? ["CONTROL", "SESSION"] : r }).color));
    expect(colours.size).toBe(4);
  });
});

import { duplicateRoleIds } from "./probeRole";
describe("2.17.1 duplicate fixed roles", () => {
  it("flags two CONTROL or a COMBINED next to a SESSION on the same site", () => {
    const dup = duplicateRoleIds([
      { id: "a", role: probeRole({ interfaces: ["N2"] }) },
      { id: "ran", role: probeRole({ interfaces: ["N2"] }) },
      { id: "b", role: probeRole({ interfaces: ["N4", "SBI"] }) },
      { id: "local", role: probeRole({ interfaces: ["N2", "SBI", "N4", "N3"] }) },
      { id: "c", role: probeRole({ interfaces: ["N3"] }) },
    ]);
    expect([...dup].sort()).toEqual(["a", "b", "local", "ran"]);
  });
  it("does not flag the same roles on different sites", () => {
    const dup = duplicateRoleIds([
      { id: "x", site: "paris", role: probeRole({ interfaces: ["N2"] }) },
      { id: "y", site: "lyon", role: probeRole({ interfaces: ["N2"] }) },
    ]);
    expect(dup.size).toBe(0);
  });
});

import { fixedFirstCompare, missingFixedNodes } from "./probeRole";
describe("2.19.0 fixed nodes per site", () => {
  const r = (node_role: string) => probeRole({ node_role });
  it("lists the fixed roles nobody holds per site", () => {
    expect(missingFixedNodes([{ site: "a", role: r("CONTROL") }, { site: "a", role: r("ADDITIONAL") }, { site: "b", role: r("SESSION") }]))
      .toEqual([{ site: "a", role: "SESSION" }, { site: "b", role: "CONTROL" }]);
  });
  it("counts a combined probe as both fixed nodes", () => {
    expect(missingFixedNodes([{ site: "a", role: probeRole({ node_role: ["CONTROL", "SESSION"] }) }])).toEqual([]);
  });
  it("puts fixed nodes before additional ones", () => {
    const list = [{ site: "a", role: r("ADDITIONAL") }, { site: "a", role: r("SESSION") }, { site: "a", role: r("CONTROL") }].sort(fixedFirstCompare);
    expect(list.map(p => p.role.role)).toEqual(["CONTROL", "SESSION", "ADDITIONAL"]);
  });
});
