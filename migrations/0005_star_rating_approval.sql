-- Migration 0005: Teacher review star rating (1-5) for student activity records & certificate distinction level

ALTER TABLE activity_records ADD COLUMN star_rating INTEGER NOT NULL DEFAULT 0;
