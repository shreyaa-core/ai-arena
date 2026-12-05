import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { computeAeiScore, computeAdaptiveDifficulty } from "../../server/services/ai/aeiScorer.js";
import {
  issueTaskChallenge,
  submitTaskChallenge,
  verifyAndConsumeUnlock,
} from "../../server/services/ai/challengeEngine.js";

describe("Server-Authoritative AI Challenge Engine, Task Unlocks & AEI Scoring", () => {
  it("computes normalized 6-criterion AEI score correctly without punishing omitted criteria", () => {
    const res = computeAeiScore({
      accuracy: 100,
      quality: 90,
      tool: 100,
      tokenEfficiency: 90,
      responseTime: 100,
      responsibleAi: 100,
      hintsUsed: 0,
      attemptsUsed: 1,
    });
    assert.equal(res.overallAei, 97);
    assert.equal(res.band, "Master AI Tactician");

    // Partial criteria (e.g. MCQ with accuracy + tool + responseTime only)
    const partial = computeAeiScore({
      accuracy: 100,
      tool: 100,
      responseTime: 100,
    });
    assert.equal(partial.overallAei, 100);
  });

  it("issues challenges without exposing secret answers and blocks task unlocks without valid challenge pass", async () => {
    const issued = await issueTaskChallenge({
      actorKey: "unit-tester-1",
      taskType: "unlock_supply_crate",
      taskTargetId: "crate-alpha",
      mode: "solo-survival",
      requestedDifficulty: "Beginner",
    });

    assert.ok(issued.instanceId);
    assert.equal(issued.correctAnswer, undefined);
    assert.equal(issued.rubric, undefined);

    // Direct bypass attempt without valid unlockToken must fail (403)
    const bypass = await verifyAndConsumeUnlock({
      actorKey: "unit-tester-1",
      unlockToken: "forged-token-12345",
      taskType: "unlock_supply_crate",
      taskTargetId: "crate-alpha",
    });
    assert.equal(bypass.ok, false);
    assert.equal(bypass.status, 403);
  });

  it("evaluates submission, issues single-use unlock token, prevents replay, and adapts difficulty", async () => {
    const issued = await issueTaskChallenge({
      actorKey: "unit-tester-2",
      taskType: "obtain_equipment",
      taskTargetId: "armory-station",
      mode: "solo-survival",
      requestedDifficulty: "Beginner",
    });

    // Correct index for chk-equip-tool-1 in curated server bank is 1
    const sub = await submitTaskChallenge({
      instanceId: issued.instanceId,
      actorKey: "unit-tester-2",
      answer: "1",
      timeSpentMs: 8000,
      hintsUsed: 0,
    });

    assert.equal(sub.ok, true);
    assert.equal(sub.passed, true);
    assert.ok(sub.unlockToken);
    assert.ok(sub.aei.overallAei >= 85);

    // Replaying submission for duplicate XP/token must fail cleanly
    const replay = await submitTaskChallenge({
      instanceId: issued.instanceId,
      actorKey: "unit-tester-2",
      answer: "1",
    });
    assert.equal(replay.ok, false);
    assert.equal(replay.status, 409);

    // Consuming token succeeds once, second consumption is rejected
    const firstUse = await verifyAndConsumeUnlock({
      actorKey: "unit-tester-2",
      unlockToken: sub.unlockToken,
      taskType: "obtain_equipment",
      taskTargetId: "armory-station",
    });
    assert.equal(firstUse.ok, true);

    const secondUse = await verifyAndConsumeUnlock({
      actorKey: "unit-tester-2",
      unlockToken: sub.unlockToken,
      taskType: "obtain_equipment",
      taskTargetId: "armory-station",
    });
    assert.equal(secondUse.ok, false);

    assert.equal(
      computeAdaptiveDifficulty([
        { overallAei: 90 },
        { overallAei: 92 },
        { overallAei: 89 },
        { overallAei: 91 },
      ]),
      "Master",
    );
  });
});
