-- World Drive tile cache index (Cloudflare D1). Apply once:
--   npx wrangler d1 execute world-drive-tiles --remote --file=schema.sql
CREATE TABLE IF NOT EXISTS tiles (
  qh         TEXT    NOT NULL,           -- hash of the Overpass query (new query = new set of tiles)
  k          TEXT    NOT NULL,           -- "16/x/y"
  fetched    INTEGER NOT NULL,           -- ms since 1970 when Overpass was asked (0 = refresh on next request)
  hit        INTEGER NOT NULL DEFAULT 0, -- last time a player asked (updated at most once a day)
  refreshing INTEGER NOT NULL DEFAULT 0, -- background refresh started at (lock)
  size       INTEGER NOT NULL DEFAULT 0, -- gzip bytes
  body       TEXT,                       -- gzipped Overpass JSON as base64 (NULL when stored in R2)
  PRIMARY KEY (qh, k)
);
CREATE INDEX IF NOT EXISTS tiles_hit ON tiles (hit);
