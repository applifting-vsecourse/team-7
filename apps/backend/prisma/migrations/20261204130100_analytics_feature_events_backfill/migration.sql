-- Backfill feature usage from the rows that still hold it. actorHash must
-- match sha256(userId) as hex in src/shared/analytics. Onboarding keeps no
-- completion time, so completed tours count from this migration on.
INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_user_' || u."id", 'user_registered', encode(sha256(convert_to(u."id", 'UTF8')), 'hex'), u."createdAt"
FROM "user" u;

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_clicker_' || s."id", 'clicker_used', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), s."completedAt"
FROM "scheduled_exercise" s JOIN "dog" d ON d."id" = s."dogId"
WHERE s."totalAttempts" IS NOT NULL AND s."completedAt" IS NOT NULL AND s."deletedAt" IS NULL;

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_video_' || v."id", 'video_uploaded', encode(sha256(convert_to(v."userId", 'UTF8')), 'hex'), v."created_at"
FROM "video" v
WHERE v."status" <> 'uploading';

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_lesson_' || s."id", 'lesson_scheduled', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), s."createdAt"
FROM "scheduled_exercise" s JOIN "dog" d ON d."id" = s."dogId"
WHERE s."kind" = 'lesson';

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_lesson_done_' || s."id", 'lesson_completed', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), s."completedAt"
FROM "scheduled_exercise" s JOIN "dog" d ON d."id" = s."dogId"
WHERE s."kind" = 'lesson' AND s."completedAt" IS NOT NULL AND s."deletedAt" IS NULL;

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_goal_' || g."dogId" || '_' || g."goalId", 'goal_completed', encode(sha256(convert_to(d."userId", 'UTF8')), 'hex'), g."completedAt"
FROM "dog_goal" g JOIN "dog" d ON d."id" = g."dogId"
WHERE g."completedAt" IS NOT NULL;

INSERT INTO "analytics_event" ("id", "type", "actorHash", "occurredAt")
SELECT 'bf_catalog_' || di."id", 'catalog_discipline_added', encode(sha256(convert_to(di."userId", 'UTF8')), 'hex'), di."createdAt"
FROM "discipline" di
WHERE di."catalogKey" IS NOT NULL;
