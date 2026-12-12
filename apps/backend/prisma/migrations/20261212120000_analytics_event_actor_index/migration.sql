-- CreateIndex
CREATE INDEX "analytics_event_actorHash_type_occurredAt_idx" ON "analytics_event"("actorHash", "type", "occurredAt");
