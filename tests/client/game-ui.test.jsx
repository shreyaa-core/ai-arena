import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../client/src/game3d/LobbyScene3D.jsx", () => ({
  LobbyScene3D: ({ loadout }) => (
    <div data-testid="lobby-3d-canvas" data-archetype={loadout?.characterArchetype} />
  ),
}));

vi.mock("../../client/src/game3d/ArenaWorld3D.jsx", () => ({
  ArenaWorld3D: ({ mode, paused, unlockedTaskIds }) => (
    <div
      data-testid="arena-3d-world"
      data-mode={mode}
      data-paused={String(paused)}
      data-unlocked={unlockedTaskIds.join(",")}
    />
  ),
}));

import { ChallengeTerminalModal } from "../../client/src/components/game3d/ChallengeTerminalModal.jsx";
import { api } from "../../client/src/services/apiClient.js";
import App from "../../client/src/App.jsx";

describe("AI Arena 3D Lobby, Customization, Match HUD & AI Challenge Terminal", () => {
  it("renders professional AAA tactical lobby without technical backend status leak", () => {
    localStorage.clear();
    render(<App />);

    expect(screen.getByRole("heading", { name: /^AI ARENA$/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play Solo Survival/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Customize/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Missions/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Inventory/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Leaderboard/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Controls/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Settings/i })).toBeInTheDocument();

    const bodyText = document.body.textContent || "";
    expect(bodyText).not.toMatch(/Groq|Gemini|API key|PostgreSQL|Simulation Mode/i);
  });

  it("allows selecting Female Sentinel character inside Customize menu", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Customize/i }));
    fireEvent.click(await screen.findByText(/Capt\. Ananya Nair \(Female\)/i));
    fireEvent.click(screen.getByRole("button", { name: /Close Menu/i }));

    expect(screen.getByTestId("lobby-3d-canvas")).toHaveAttribute("data-archetype", "female-sentinel");
  });

  it("shows all navigations and lets players change avatars directly inside Settings", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Settings/i }));

    const navRegion = await screen.findByRole("region", { name: /All Navigations/i });
    expect(navRegion).toBeInTheDocument();
    expect(screen.getByRole("region", { name: /Avatar Selection/i })).toBeInTheDocument();
    expect(screen.getByText(/Punch \(CQC\): P/i)).toBeInTheDocument();
    expect(screen.getByText(/Kick \(Heavy\): K/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Capt\. Ananya Nair \(Female\)/i));
    expect(screen.getByTestId("lobby-3d-canvas")).toHaveAttribute("data-archetype", "female-sentinel");

    fireEvent.click(screen.getByRole("button", { name: /Lobby Hangar/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("deploys into 3D Solo Survival mode and renders minimal combat HUD controls", async () => {
    localStorage.clear();
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Play Solo Survival/i }));

    expect(await screen.findByTestId("arena-3d-world")).toHaveAttribute("data-mode", "solo-survival");
    expect(screen.getByLabelText(/Tactical Mini-Map/i)).toBeInTheDocument();
    expect(screen.getByRole("group", { name: /Weapon Slots/i })).toBeInTheDocument();
    const runBtn = screen.getByRole("button", { name: /\[Z\] Run/i });
    expect(runBtn).toBeInTheDocument();
    fireEvent.click(runBtn);
    fireEvent.click(screen.getByRole("button", { name: /\[V\] Scope/i }));
    expect(screen.getByRole("button", { name: /\[F\] Shoot/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\[V\] Scope/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\[P\] Punch/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\[K\] Kick/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /\[R\] Reload/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open Full Map/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Open Controls Guide/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Controls Guide/i }));
    expect(await screen.findByRole("region", { name: /Controls Key Guide/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close Controls Guide/i }));
    expect(screen.queryByRole("region", { name: /Controls Key Guide/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open Full Map/i }));
    expect(await screen.findByRole("dialog", { name: /Tactical Sector Map/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Full Map Zoom In/i }));
    expect(screen.getByText(/Zoom: 1\.5x/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Close Tactical Map/i }));
    expect(screen.queryByRole("dialog", { name: /Tactical Sector Map/i })).not.toBeInTheDocument();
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
