import { describe, expect, it } from "vitest";
import { liveAttachment, liveSeedBanner, observedSubscriberPseudonym } from "./live-attachment";
import { historicalMarker, liveMessageCorrelation, showsUncertainLink } from "./live-ladder";

// 2.8.20 (cœur OIRAN-POLARIS #13 7381613289 ; CLAUDE1 7381551908) — un UE
// déjà attaché avant la trace : l'amorçage apprend ses tunnels en silence,
// le G-PDU arrive, aucun message n'est émis.
const seeded = { seed: { done: true, events_learned: 42 }, gpdu: { attached: 7 } };

describe("2.8.20 — Live Trace : rattachement, amorçage et identité observée", () => {
  it("passes « Rattachement » to EXACT as soon as one event is attached, seeding included", () => {
    expect(liveAttachment({ demo: false, messages: 0, throughputPoints: 0, stats: seeded })).toBe("EXACT");
    // Relecture CLAUDE1 7382467439 / ANR2 7382437890 (mutation w1) — l'amorçage
    // SEUL porte le verdict : aucun G-PDU, aucun message, aucune clé.
    expect(
      liveAttachment({ demo: false, messages: 0, throughputPoints: 0, stats: { seed: { done: true, events_learned: 5 }, gpdu: { attached: 0 } }, keys: [] }),
    ).toBe("EXACT");
    expect(
      liveAttachment({ demo: false, messages: 0, throughputPoints: 0, stats: { seed: { done: true, events_learned: 0 }, gpdu: { attached: 3 } } }),
    ).toBe("EXACT");
    expect(liveAttachment({ demo: false, messages: 0, throughputPoints: 2, stats: null })).toBe("EXACT");
    expect(liveAttachment({ demo: false, messages: 1, throughputPoints: 0, stats: null })).toBe("EXACT");
    expect(liveAttachment({ demo: false, messages: 0, throughputPoints: 0, stats: null, keys: ["psn-0a1b"] })).toBe("EXACT");
    expect(
      liveAttachment({ demo: false, messages: 0, throughputPoints: 0, stats: { seed: { done: true, events_learned: 0 }, gpdu: { attached: 0 } }, keys: [] }),
    ).toBe("OUVERT");
    // La démo garde sa règle.
    expect(liveAttachment({ demo: true, demoStatus: "Trouvé", messages: 0, throughputPoints: 0 })).toBe("EXACT");
    expect(liveAttachment({ demo: true, demoStatus: "OUVERT", messages: 5, throughputPoints: 5 })).toBe("OUVERT");
  });

  it("announces the seeding: UE already attached before the trace, prior signalling not replayed", () => {
    expect(liveSeedBanner(seeded)).toBe(
      "UE déjà attaché avant la trace : 42 events appris, signalisation antérieure non rejouée",
    );
    expect(liveSeedBanner({ seed: { done: true, events_learned: 0 } })).toBeNull();
    expect(liveSeedBanner({ seed: { done: false, events_learned: 9 } })).toBeNull();
    expect(liveSeedBanner(null)).toBeNull();
  });

  it("shows the subscriber identity as observed by its pseudonym only, never a clear value", () => {
    const pseudonyms = ["psn-f167aa"];
    expect(observedSubscriberPseudonym(pseudonyms, ["psn-f167aa", "pfcp-ue-ip-x"], null)).toBe("psn-f167aa");
    expect(observedSubscriberPseudonym(pseudonyms, [], seeded)).toBe("psn-f167aa");
    expect(observedSubscriberPseudonym(pseudonyms, [], { seed: { done: true, events_learned: 0 } })).toBeNull();
    expect(observedSubscriberPseudonym([], ["psn-other"], seeded)).toBeNull();
    expect(observedSubscriberPseudonym(["001010000000001"], [], seeded)).toBeNull();
  });
});

// 2.8.20 (cœur #13 7381613289 ; Analyzer 2.28.0 LT-H lot 3) — l'historique
// émis à l'armement arrive en event SSE `history` : il s'affiche, marqué
// HISTORIQUE, jamais comme du direct ni comme un rattachement incertain.
describe("2.8.20 — Live Trace : historique de l'amorçage (event `history`)", () => {
  it("marks a `history` line HISTORIQUE, a `message` line LIVE", () => {
    expect(liveMessageCorrelation("history")).toBe("HISTORIQUE");
    expect(liveMessageCorrelation("message")).toBe("LIVE");
  });

  it("labels a historical line in the ladder without the uncertain-link mark", () => {
    expect(historicalMarker("HISTORIQUE")).toBe(" · HIST");
    expect(historicalMarker("LIVE")).toBe("");
    expect(showsUncertainLink("HISTORIQUE")).toBe(false);
    expect(showsUncertainLink("OUVERT")).toBe(true);
  });
});
