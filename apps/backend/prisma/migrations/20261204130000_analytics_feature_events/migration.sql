-- AlterEnum (in its own migration: a new enum value cannot be used in the
-- transaction that adds it, and the next migration backfills with them)
ALTER TYPE "analytics_event_type" ADD VALUE 'user_registered';
ALTER TYPE "analytics_event_type" ADD VALUE 'clicker_used';
ALTER TYPE "analytics_event_type" ADD VALUE 'video_uploaded';
ALTER TYPE "analytics_event_type" ADD VALUE 'lesson_scheduled';
ALTER TYPE "analytics_event_type" ADD VALUE 'lesson_completed';
ALTER TYPE "analytics_event_type" ADD VALUE 'goal_completed';
ALTER TYPE "analytics_event_type" ADD VALUE 'catalog_discipline_added';
ALTER TYPE "analytics_event_type" ADD VALUE 'onboarding_completed';
