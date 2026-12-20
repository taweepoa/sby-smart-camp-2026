-- Migration 0004: Configurable starting certificate sequence number

ALTER TABLE project_settings ADD COLUMN cert_start_number INTEGER NOT NULL DEFAULT 1;
