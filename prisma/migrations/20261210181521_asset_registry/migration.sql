-- CreateEnum
CREATE TYPE "AssetKind" AS ENUM ('SPORT_IMAGE', 'COMPETITION_LOGO', 'TEAM_CREST', 'ATHLETE_PHOTO');

-- CreateEnum
CREATE TYPE "AssetRights" AS ENUM ('OWNED', 'LICENSED', 'OPEN_LICENSE', 'TRADEMARK_UNCLEARED', 'UNKNOWN', 'BLOCKED');

-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN     "author" TEXT,
ADD COLUMN     "license" TEXT,
ADD COLUMN     "licenseUrl" TEXT,
ADD COLUMN     "sourceName" TEXT,
ADD COLUMN     "sourceUrl" TEXT;

-- CreateTable
CREATE TABLE "AssetRecord" (
    "id" TEXT NOT NULL,
    "kind" "AssetKind" NOT NULL,
    "entityId" TEXT NOT NULL,
    "entityName" TEXT NOT NULL,
    "sportSlug" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "provider" TEXT,
    "providerId" TEXT,
    "url" TEXT,
    "localPath" TEXT,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "author" TEXT,
    "license" TEXT,
    "licenseUrl" TEXT,
    "rights" "AssetRights" NOT NULL DEFAULT 'UNKNOWN',
    "rightsOverride" "AssetRights",
    "permissionRef" TEXT,
    "notes" TEXT,
    "httpStatus" INTEGER,
    "ok" BOOLEAN NOT NULL DEFAULT false,
    "checkedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssetRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssetRecord_ok_idx" ON "AssetRecord"("ok");

-- CreateIndex
CREATE INDEX "AssetRecord_rights_idx" ON "AssetRecord"("rights");

-- CreateIndex
CREATE UNIQUE INDEX "AssetRecord_kind_entityId_key" ON "AssetRecord"("kind", "entityId");
