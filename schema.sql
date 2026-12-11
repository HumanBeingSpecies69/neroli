CREATE TABLE IF NOT EXISTS articles (
  id           BIGSERIAL PRIMARY KEY,
  url          TEXT NOT NULL UNIQUE,
  title_key    TEXT NOT NULL,
  title_orig   TEXT NOT NULL,
  publisher    TEXT NOT NULL,
  source_id    TEXT NOT NULL,
  source_type  TEXT NOT NULL CHECK (source_type IN ('official','news')),
  category     TEXT NOT NULL,
  headline_ta  TEXT NOT NULL,
  summary_ta   TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ai_generated BOOLEAN NOT NULL DEFAULT TRUE,
  featured     BOOLEAN NOT NULL DEFAULT FALSE,
  breaking     BOOLEAN NOT NULL DEFAULT FALSE,
  status       TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','retracted')),
  correction   TEXT,
  image_url    TEXT
);
CREATE INDEX IF NOT EXISTS articles_feed ON articles (status, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_cat  ON articles (category, published_at DESC);
CREATE INDEX IF NOT EXISTS articles_title ON articles (title_key);
CREATE TABLE IF NOT EXISTS feed_log (
  id BIGSERIAL PRIMARY KEY, at TIMESTAMPTZ NOT NULL DEFAULT now(),
  level TEXT NOT NULL, source_id TEXT, message TEXT NOT NULL
);
