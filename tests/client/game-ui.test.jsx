import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DynamicScenePreview } from "../../client/src/components/game/DynamicScenePreview.jsx";
import { generateDynamicVisualChallenge } from "../../client/src/engine/dynamicChallenges.js";
import * as effEngine from "../../client/src/engine/dynamicEfficiencyQuestions.js";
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

  it("gates Quick Challenge behind a dynamic AI Efficiency question before unlocking and grading mission submission", async () => {
    localStorage.clear();
    const qSpy = vi
      .spyOn(effEngine, "generateProceduralEfficiencyQuestion")
      .mockReturnValueOnce({
        id: "dyn-1",
        topic: "Token Budget Compression",
        difficulty: "standard",
        taskType: "mission_clearance",
        question: "Trimming 2400 raw log tokens to 600 relevant tokens speeds up tactical inference. Why?",
        options: [
          "Cuts redundant input tokens by 75% and reduces latency",
          "Forces temperature to 1.9 automatically",
          "Disables schema checking completely",
          "Triples KV cache memory usage",
        ],
        correctIndex: 0,
        explanation: "Relevant context pruning lowers token cost and attention distraction.",
        source: "dynamic-procedural",
      });

    try {
      render(<App />);
      fireEvent.click(screen.getByRole("button", { name: /Quick Challenge/i }));

      expect(await screen.findByRole("region", { name: /AI Efficiency Question Gate/i })).toBeInTheDocument();
      expect(screen.getByText(/Token Budget Compression/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /Cuts redundant input tokens by 75%/i }));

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
    } finally {
      qSpy.mockRestore();
    }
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

  it("launches PUBG / Free Fire Battlezone mode, renders HUD, and triggers dynamic AI Efficiency gates for tasks", async () => {
    localStorage.clear();
    const { gameEvents } = await import("../../client/src/game/gameEvents.js");
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /PUBG \/ Free Fire Battlezone/i }));

    expect(await screen.findByRole("button", { name: /Supply Loot \[E\]/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Airstrike \[Q\]/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Leave Battlezone/i })).toBeInTheDocument();

    // Simulate BattleScene pausing to ask an AI Efficiency Question before executing a Supply Loot task
    gameEvents.emit("battle:task_gate", {
      taskType: "loot_drop",
      difficulty: "standard",
      combatContext: "Survivors: 12/16",
    });

    expect(await screen.findByRole("region", { name: /AI Efficiency Question Gate/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New Question/i })).toBeInTheDocument();
  });
});
