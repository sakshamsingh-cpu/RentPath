-- One-off migration (idempotent only if columns missing; prefer migrate_schema.cjs)
ALTER TABLE applications
  ADD COLUMN ai_risk_score INT NULL,
  ADD COLUMN ai_verdict VARCHAR(255) NULL,
  ADD COLUMN ai_analysis_summary TEXT NULL,
  ADD COLUMN ai_flags JSON NULL,
  ADD COLUMN ai_address_verification JSON NULL;
