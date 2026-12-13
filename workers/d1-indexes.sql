-- Cloudflare D1 indexes for ruiningsubs-api Worker (run in CF dashboard → D1 → Console).
-- Adjust table/column names if your live schema differs. Safe to run with IF NOT EXISTS.
--
-- Goal: stop full-table scans on notifs boards, comments, ledger, and feed list queries.

CREATE INDEX IF NOT EXISTS idx_notifs_to_created ON notifs (to_username, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifs_post ON notifs (post_id);

CREATE INDEX IF NOT EXISTS idx_comments_post_created ON comments (post_id, created_at);

CREATE INDEX IF NOT EXISTS idx_ledger_user_created ON ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ledger_user_ref ON ledger (user_id, ref_id);

CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets (user_id);

CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_featured ON posts (featured_until DESC);

CREATE INDEX IF NOT EXISTS idx_requests_status_created ON requests (status, created_at DESC);