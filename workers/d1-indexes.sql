-- Cloudflare D1 indexes — ruiningsubs DB (live schema 2026-12-13).
-- Run in: D1 → ruiningsubs → Console — ONE statement per Run.
-- Tables: notifs, comments, posts, requests, wallets, wallet_ledger, coin_ledger, …

-- Highest impact (notifs boards = most D1 reads)
CREATE INDEX IF NOT EXISTS idx_notifs_to_created ON notifs (to_username, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifs_post ON notifs (post_id);

CREATE INDEX IF NOT EXISTS idx_comments_post_created ON comments (post_id, created_at);

CREATE INDEX IF NOT EXISTS idx_posts_created ON posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_featured ON posts (featured_until DESC);

CREATE INDEX IF NOT EXISTS idx_requests_status_created ON requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_wallets_user ON wallets (user_id);

-- Worker /wallet/ledger and spends (not a table named "ledger")
CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user_created ON wallet_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_wallet_ledger_user_ref ON wallet_ledger (user_id, ref_id);

CREATE INDEX IF NOT EXISTS idx_coin_ledger_user_created ON coin_ledger (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_coin_ledger_user_ref ON coin_ledger (user_id, ref);