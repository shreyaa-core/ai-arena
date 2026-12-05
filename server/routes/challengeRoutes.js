import { Router } from "express";
import { consumeTaskUnlock, requestTaskChallenge, submitTaskChallengeAnswer } from "../controllers/challengeController.js";
import { optionalAuth } from "../middleware/auth.js";
import { aiLimiter } from "../middleware/rateLimit.js";

const router = Router();

router.post("/request", optionalAuth, aiLimiter, requestTaskChallenge);
router.post("/submit", optionalAuth, aiLimiter, submitTaskChallengeAnswer);
router.post("/consume-unlock", optionalAuth, consumeTaskUnlock);

export default router;
