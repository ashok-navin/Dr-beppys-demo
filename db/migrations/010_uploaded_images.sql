-- Persist admin-uploaded images in PostgreSQL when Vercel Blob is not configured
CREATE TABLE IF NOT EXISTS uploaded_images (
  path TEXT PRIMARY KEY,
  content_type VARCHAR(100) NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
