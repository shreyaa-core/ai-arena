import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DynamicScenePreview } from "../../client/src/components/game/DynamicScenePreview.jsx";
import { generateDynamicVisualChallenge } from "../../client/src/engine/dynamicChallenges.js";
import { loadArenaState } from "../../client/src/utils/storage.js";

vi.mock("../../client/src/components/game/PhaserViewport.jsx", () => ({
  PhaserViewport: ({ screen: activeScreen }) => (
    <div data-testid="phaser-viewport" data-screen={activeScreen} />
  ),
}));

import App from "../../client/src/App.jsx";

describe("AI Arena client UI & migration helpers", () => {
  it("renders full App TitleScreen with Play Game launch controls", () => {
    localStorage.clear();
    render(<App />);
    expect(screen.getByRole("heading", { name: /AI ARENA/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play Game/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Training Grounds/i })).toBeInTheDocument();
  });

  it("renders DynamicScenePreview SVG with accessible scene description", () => {
    const ch = generateDynamicVisualChallenge(404);
    render(<DynamicScenePreview spec={ch.payload.sceneSpec} />);
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("aria-label", expect.stringContaining("Generated scene:"));
  });

  it("safely migrates legacy ai-arena.state.v1 guest saves into v2 schema", () => {
    localStorage.clear();
    localStorage.setItem(
      "ai-arena.state.v1",
      JSON.stringify({
        profile: { alias: "LegacyAce" },
        submissions: [
          {
            id: "old1",
            challengeId: "brief-research-assistant",
            score: 88,
            seconds: 100,
            criteria: [],
            at: "2026-01-01T00:00:00Z",
          },
        ],
        saved: ["brief-research-assistant"],
      }),
    );

    const migrated = loadArenaState();
    expect(migrated.profile.alias).toBe("LegacyAce");
    expect(migrated.submissions).toHaveLength(1);
    expect(migrated.coins).toBeGreaterThanOrEqual(100);
    expect(migrated.unlockedWorlds).toContain("prompt-academy");
  });

  it("submits a mission solution inside Quick Challenge and renders grade + XP result", async () => {
    localStorage.clear();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Quick Challenge/i }));

    expect(await screen.findByText(/AI Machine Charge: 0%/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Mini-Robot Mascot/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Mascot Auto-Fix/i }));
    expect(await screen.findByText(/Auto-Fix applied!/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /\+ Assign Role/i }));
    fireEvent.click(screen.getByRole("button", { name: /\+ Grounding Rule/i }));

    const box = await screen.findByPlaceholderText(/You are a research assistant/i);
    fireEvent.change(box, {
      target: {
        value:
          "You are a research analyst writing for manager Priya before Friday. Summarize the three remote work studies in under 200 words using plain language bullets, cite each study, include pros and cons, flag uncertainty, and stay neutral.",
      },
    });
    fireEvent.click(screen.getByRole("button", { name: /Submit Solution/i }));

    await waitFor(() => {
      expect(screen.getByText(/Efficiency \d+%/i)).toBeInTheDocument();
      expect(screen.getByText(/Speed:/i)).toBeInTheDocument();
    });
  });

  it("allows leaving World Map cleanly back to the Title Screen via the HUD Leave button", async () => {
    localStorage.clear();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Play Game/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Skip & Start Guest Play Immediately/i }));

    const leaveBtn = await screen.findByRole("button", { name: /^Leave$/i });
    fireEvent.click(leaveBtn);

    expect(await screen.findByRole("button", { name: /Continue Adventure/i })).toBeInTheDocument();
  });

  it("launches Temple Run: AI Sprint runner mode and renders HUD controls cleanly", async () => {
    localStorage.clear();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Temple Run: AI Sprint/i }));

    expect(await screen.findByRole("button", { name: /Jump \(W \/ Space\)/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Leave Run/i })).toBeInTheDocument();
  });
});
