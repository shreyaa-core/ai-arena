import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../client/src/game2d/LobbyScene2D.jsx", () => ({
  LobbyScene2D: ({ loadout }) => (
    <div data-testid="lobby-2d-canvas" data-archetype={loadout?.characterArchetype} />
  ),
}));

vi.mock("../../client/src/game2d/ArenaWorld2D.jsx", () => ({
  ArenaWorld2D: ({ mode, paused, unlockedTaskIds }) => (
    <div
      data-testid="arena-2d-world"
      data-mode={mode}
      data-paused={String(paused)}
      data-unlocked={unlockedTaskIds.join(",")}
    />
  ),
}));

import { ChallengeTerminalModal } from "../../client/src/components/game2d/ChallengeTerminalModal.jsx";
import { api } from "../../client/src/services/apiClient.js";
import App from "../../client/src/App.jsx";

describe("AI Arena 2D Lobby, Settings & Navigations, Arena HUD & AI Challenge Terminal", () => {
  it("renders professional AAA tactical 2D lobby without technical backend status leak", () => {
    localStorage.clear();
    render(<App />);

    expect(screen.getByRole("heading", { name: /^AI ARENA$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play Solo Survival/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Customize/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Missions/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Inventory/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Leaderboard/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Settings/i })).toBeInTheDocument();

    const bodyText = document.body.textContent || "";
    expect(bodyText).not.toMatch(/Groq|Gemini|API key|PostgreSQL|Simulation Mode/i);
  });

  it("allows selecting Female Sentinel character inside Customize menu", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Customize/i }));
    fireEvent.click(await screen.findByText(/Aria Sato \(Female\)/i));
    fireEvent.click(screen.getByRole("button", { name: /Close Menu/i }));

    expect(screen.getByTestId("lobby-2d-canvas")).toHaveAttribute("data-archetype", "female-sentinel");
  });

  it("shows all navigations and lets players change avatars directly inside Settings", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Settings/i }));

    const navRegion = await screen.findByRole("region", { name: /All Navigations/i });
    expect(navRegion).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Avatar Selection/i })).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Aria Sato \(Female\)/i));
    expect(screen.getByTestId("lobby-2d-canvas")).toHaveAttribute("data-archetype", "female-sentinel");

    fireEvent.click(screen.getByRole("button", { name: /Lobby Hangar/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("deploys into 2D Solo Survival mode and renders minimal combat HUD controls", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Play Solo Survival/i }));

    expect(await screen.findByTestId("arena-2d-world")).toHaveAttribute("data-mode", "solo-survival");
    expect(screen.getByLabelText(/Tactical Mini-Map/i)).toBeInTheDocument();
    expect(screen.getByText(/HEALTH/i)).toBeInTheDocument();
    expect(screen.getByText(/SHIELD/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Pause Game/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Return to Lobby/i }));
    expect(await screen.findByRole("button", { name: /Play Solo Survival/i })).toBeInTheDocument();
  });

  it("submits server-validated AI Challenge answer inside ChallengeTerminalModal", async () => {
    const spy = vi.spyOn(api, "submitChallenge").mockResolvedValueOnce({
      ok: true,
      passed: true,
      unlockToken: "srv-unlock-token-999",
      earnedXp: 45,
      earnedCredits: 35,
      aei: { overallAei: 94, band: "Master AI Tactician" },
      explanation: "Strict schemas reduce parse failures and wasted retries.",
    });
    const onUnlock = vi.fn();

    render(
      <ChallengeTerminalModal
        challenge={{
          instanceId: "inst-abc-123",
          title: "Supply Crate Authorization",
          taskType: "unlock_supply_crate",
          difficulty: "Beginner",
          format: "mcq",
          question: "Which prompt avoids invented telemetry numbers?",
          options: ["Guess stats", "Output UNVERIFIED when data is missing"],
          timeLimitSec: 45,
          rewardXp: 45,
          rewardCredits: 35,
        }}
        onSuccessUnlock={onUnlock}
        onClose={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Output UNVERIFIED when data is missing/i }));
    fireEvent.click(screen.getByRole("button", { name: /Submit Clearance/i }));

    await waitFor(() => {
      expect(onUnlock).toHaveBeenCalledTimes(1);
    });
    expect(onUnlock.mock.calls[0][0].unlockToken).toBe("srv-unlock-token-999");
    spy.mockRestore();
  });
});
