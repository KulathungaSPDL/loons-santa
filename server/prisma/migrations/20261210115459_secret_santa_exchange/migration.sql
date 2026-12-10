-- CreateTable
CREATE TABLE "SecretSantaEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "budget" TEXT NOT NULL DEFAULT '',
    "exchangeDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT,
    "drawnAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SecretSantaParticipant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "wishes" TEXT NOT NULL DEFAULT '',
    "revealedAt" DATETIME,
    CONSTRAINT "SecretSantaParticipant_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SecretSantaEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SecretSantaParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SecretSantaPair" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "giverId" TEXT NOT NULL,
    "receiverId" TEXT NOT NULL,
    CONSTRAINT "SecretSantaPair_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SecretSantaEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SecretSantaPair_giverId_fkey" FOREIGN KEY ("giverId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SecretSantaPair_receiverId_fkey" FOREIGN KEY ("receiverId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SecretSantaParticipant_eventId_userId_key" ON "SecretSantaParticipant"("eventId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "SecretSantaPair_eventId_giverId_key" ON "SecretSantaPair"("eventId", "giverId");

-- CreateIndex
CREATE UNIQUE INDEX "SecretSantaPair_eventId_receiverId_key" ON "SecretSantaPair"("eventId", "receiverId");
