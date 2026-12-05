-- AI Arena 3D Battlegrounds Non-Destructive Schema Upgrade (Migration 002)
-- Preserves all existing users, profiles, progress, and audit history cleanly.

CREATE TABLE IF NOT EXISTS equipment_catalog (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slot VARCHAR(32) NOT NULL CHECK (slot IN ('primary_weapon', 'secondary_weapon', 'armor', 'outfit', 'utility')),
  tier INTEGER NOT NULL DEFAULT 1 CHECK (tier BETWEEN 1 AND 5),
  price_credits INTEGER NOT NULL DEFAULT 0 CHECK (price_credits >= 0),
  description TEXT NOT NULL,
  stats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS player_loadouts (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  character_archetype VARCHAR(32) NOT NULL DEFAULT 'male-operator' CHECK (character_archetype IN ('male-operator', 'female-sentinel')),
  skin_tone VARCHAR(16) NOT NULL DEFAULT '#D6A582',
  hair_style VARCHAR(32) NOT NULL DEFAULT 'tactical-short',
  outfit_id VARCHAR(64) NOT NULL DEFAULT 'outfit-olive-recon',
  primary_weapon_id VARCHAR(64) NOT NULL DEFAULT 'weapon-mk18',
  secondary_weapon_id VARCHAR(64) NOT NULL DEFAULT 'weapon-p226',
  armor_id VARCHAR(64) NOT NULL DEFAULT 'armor-kevlar-1',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ai_challenge_bank (
  id VARCHAR(64) PRIMARY KEY,
  category VARCHAR(48) NOT NULL,
  format VARCHAR(32) NOT NULL CHECK (format IN ('mcq', 'scenario', 'prompt-rewrite', 'hallucination', 'prompt-compare', 'workflow', 'short-answer', 'output-eval')),
  difficulty VARCHAR(24) NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master')),
  task_type VARCHAR(48) NOT NULL,
  title VARCHAR(140) NOT NULL,
  question TEXT NOT NULL,
  context_text TEXT NOT NULL DEFAULT '',
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer TEXT NOT NULL,
  rubric_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation TEXT NOT NULL,
  hint TEXT NOT NULL DEFAULT '',
  time_limit_sec INTEGER NOT NULL DEFAULT 60 CHECK (time_limit_sec BETWEEN 15 AND 600),
  reward_xp INTEGER NOT NULL DEFAULT 40 CHECK (reward_xp >= 0),
  reward_credits INTEGER NOT NULL DEFAULT 25 CHECK (reward_credits >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_challenge_bank_task_diff ON ai_challenge_bank(task_type, difficulty, is_active);

CREATE TABLE IF NOT EXISTS ai_challenge_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  match_id UUID,
  bank_id VARCHAR(64) REFERENCES ai_challenge_bank(id) ON DELETE SET NULL,
  task_type VARCHAR(48) NOT NULL,
  task_target_id VARCHAR(80) NOT NULL DEFAULT 'default',
  difficulty VARCHAR(24) NOT NULL,
  format VARCHAR(32) NOT NULL,
  category VARCHAR(48) NOT NULL,
  question_payload_json JSONB NOT NULL,
  secret_answer_json JSONB NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'passed', 'failed', 'expired')),
  attempts_used INTEGER NOT NULL DEFAULT 0 CHECK (attempts_used >= 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_challenge_inst_user ON ai_challenge_instances(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS gameplay_task_unlocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  match_id UUID,
  instance_id UUID REFERENCES ai_challenge_instances(id) ON DELETE SET NULL,
  task_type VARCHAR(48) NOT NULL,
  task_target_id VARCHAR(80) NOT NULL,
  unlock_token VARCHAR(128) NOT NULL UNIQUE,
  granted_reward_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  consumed BOOLEAN NOT NULL DEFAULT FALSE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_task_unlocks_lookup ON gameplay_task_unlocks(user_id, task_type, task_target_id);

CREATE TABLE IF NOT EXISTS aei_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  instance_id UUID REFERENCES ai_challenge_instances(id) ON DELETE SET NULL,
  accuracy_score INTEGER NOT NULL CHECK (accuracy_score BETWEEN 0 AND 100),
  quality_score INTEGER CHECK (quality_score BETWEEN 0 AND 100),
  tool_score INTEGER CHECK (tool_score BETWEEN 0 AND 100),
  token_efficiency_score INTEGER CHECK (token_efficiency_score BETWEEN 0 AND 100),
  response_time_score INTEGER CHECK (response_time_score BETWEEN 0 AND 100),
  responsible_ai_score INTEGER CHECK (responsible_ai_score BETWEEN 0 AND 100),
  overall_aei INTEGER NOT NULL CHECK (overall_aei BETWEEN 0 AND 100),
  adaptive_difficulty VARCHAR(24) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_aei_scores_user ON aei_scores(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code VARCHAR(16),
  mode VARCHAR(32) NOT NULL CHECK (mode IN ('solo-survival', 'training-ground', 'battle-royale', 'squad', 'ranked', 'mission')),
  map_id VARCHAR(48) NOT NULL DEFAULT 'sector-zero-outpost',
  status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('waiting', 'active', 'finished', 'abandoned')),
  host_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  summary_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS match_participants (
  match_id UUID NOT NULL REFERENCES game_matches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kills INTEGER NOT NULL DEFAULT 0 CHECK (kills >= 0),
  deaths INTEGER NOT NULL DEFAULT 0 CHECK (deaths >= 0),
  damage_dealt INTEGER NOT NULL DEFAULT 0 CHECK (damage_dealt >= 0),
  tasks_unlocked INTEGER NOT NULL DEFAULT 0 CHECK (tasks_unlocked >= 0),
  gameplay_score INTEGER NOT NULL DEFAULT 0 CHECK (gameplay_score >= 0),
  aei_match_score INTEGER NOT NULL DEFAULT 0 CHECK (aei_match_score BETWEEN 0 AND 100),
  xp_awarded INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
  credits_awarded INTEGER NOT NULL DEFAULT 0 CHECK (credits_awarded >= 0),
  placement INTEGER NOT NULL DEFAULT 1 CHECK (placement >= 1),
  survived_seconds INTEGER NOT NULL DEFAULT 0 CHECK (survived_seconds >= 0),
  PRIMARY KEY (match_id, user_id)
);

-- Extend existing player_settings cleanly for 3D graphics, sensitivity, and keybindings
ALTER TABLE player_settings ADD COLUMN IF NOT EXISTS master_volume NUMERIC(3,2) NOT NULL DEFAULT 0.80;
ALTER TABLE player_settings ADD COLUMN IF NOT EXISTS camera_sensitivity NUMERIC(3,2) NOT NULL DEFAULT 1.00;
ALTER TABLE player_settings ADD COLUMN IF NOT EXISTS graphics_preset VARCHAR(16) NOT NULL DEFAULT 'high';
ALTER TABLE player_settings ADD COLUMN IF NOT EXISTS subtitles_enabled BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE player_settings ADD COLUMN IF NOT EXISTS keybindings_json JSONB NOT NULL DEFAULT '{"forward":"KeyW","backward":"KeyS","left":"KeyA","right":"KeyD","sprint":"ShiftLeft","crouch":"KeyC","jump":"Space","interact":"KeyE","reload":"KeyR","inventory":"Tab"}'::jsonb;
