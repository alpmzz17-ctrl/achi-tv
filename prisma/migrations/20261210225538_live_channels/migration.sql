-- CreateEnum
CREATE TYPE "ChannelRights" AS ENUM ('OFFICIAL_EMBED', 'LICENSED', 'PENDING', 'REJECTED');

-- CreateTable
CREATE TABLE "LiveChannel" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sportId" TEXT NOT NULL,
    "logoUrl" TEXT,
    "logoSource" TEXT,
    "country" TEXT NOT NULL DEFAULT 'INT',
    "language" TEXT NOT NULL DEFAULT 'en',
    "officialUrl" TEXT NOT NULL,
    "youtubeChannelId" TEXT,
    "sourceId" TEXT,
    "rights" "ChannelRights" NOT NULL DEFAULT 'PENDING',
    "rightsNote" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "lastVerifiedAt" TIMESTAMP(3),
    "lastPlayedAt" TIMESTAMP(3),
    "viewCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LiveChannel_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LiveChannel_slug_key" ON "LiveChannel"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "LiveChannel_sourceId_key" ON "LiveChannel"("sourceId");

-- CreateIndex
CREATE INDEX "LiveChannel_isPublished_rights_idx" ON "LiveChannel"("isPublished", "rights");

-- CreateIndex
CREATE INDEX "LiveChannel_sportId_idx" ON "LiveChannel"("sportId");

-- AddForeignKey
ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_sportId_fkey" FOREIGN KEY ("sportId") REFERENCES "SportCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LiveChannel" ADD CONSTRAINT "LiveChannel_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "StreamSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
