-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StreamKind" ADD VALUE 'MUX_SIGNED';
ALTER TYPE "StreamKind" ADD VALUE 'CLOUDFLARE_SIGNED';
ALTER TYPE "StreamKind" ADD VALUE 'YOUTUBE';
ALTER TYPE "StreamKind" ADD VALUE 'EMBED';

-- AlterTable
ALTER TABLE "Athlete" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "externalLogoUrl" TEXT,
ADD COLUMN     "externalProvider" TEXT;

-- AlterTable
ALTER TABLE "Competition" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "externalLogoUrl" TEXT,
ADD COLUMN     "externalProvider" TEXT;

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "dataFeedId" TEXT,
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "externalProvider" TEXT,
ADD COLUMN     "lastSyncedAt" TIMESTAMP(3),
ADD COLUMN     "statusDetail" TEXT;

-- AlterTable
ALTER TABLE "Team" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "externalLogoUrl" TEXT,
ADD COLUMN     "externalProvider" TEXT;

-- CreateTable
CREATE TABLE "DataFeed" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "competitionRef" TEXT NOT NULL,
    "season" TEXT,
    "sportId" TEXT NOT NULL,
    "competitionId" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "autoPublish" BOOLEAN NOT NULL DEFAULT true,
    "syncIntervalMinutes" INTEGER NOT NULL DEFAULT 60,
    "liveIntervalMinutes" INTEGER NOT NULL DEFAULT 5,
    "daysBack" INTEGER NOT NULL DEFAULT 2,
    "daysAhead" INTEGER NOT NULL DEFAULT 14,
    "lastSyncAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DataFeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DataSyncRun" (
    "id" TEXT NOT NULL,
    "feedId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "trigger" TEXT NOT NULL DEFAULT 'schedule',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "fetched" INTEGER NOT NULL DEFAULT 0,
    "created" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "requests" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "DataSyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DataFeed_isEnabled_idx" ON "DataFeed"("isEnabled");

-- CreateIndex
CREATE UNIQUE INDEX "DataFeed_provider_competitionRef_season_key" ON "DataFeed"("provider", "competitionRef", "season");

-- CreateIndex
CREATE INDEX "DataSyncRun_feedId_startedAt_idx" ON "DataSyncRun"("feedId", "startedAt");

-- CreateIndex
CREATE INDEX "DataSyncRun_provider_startedAt_idx" ON "DataSyncRun"("provider", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Athlete_externalProvider_externalId_key" ON "Athlete"("externalProvider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Competition_externalProvider_externalId_key" ON "Competition"("externalProvider", "externalId");

-- CreateIndex
CREATE INDEX "Event_dataFeedId_idx" ON "Event"("dataFeedId");

-- CreateIndex
CREATE UNIQUE INDEX "Event_externalProvider_externalId_key" ON "Event"("externalProvider", "externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Team_externalProvider_externalId_key" ON "Team"("externalProvider", "externalId");

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_dataFeedId_fkey" FOREIGN KEY ("dataFeedId") REFERENCES "DataFeed"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataFeed" ADD CONSTRAINT "DataFeed_sportId_fkey" FOREIGN KEY ("sportId") REFERENCES "SportCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataFeed" ADD CONSTRAINT "DataFeed_competitionId_fkey" FOREIGN KEY ("competitionId") REFERENCES "Competition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DataSyncRun" ADD CONSTRAINT "DataSyncRun_feedId_fkey" FOREIGN KEY ("feedId") REFERENCES "DataFeed"("id") ON DELETE CASCADE ON UPDATE CASCADE;
