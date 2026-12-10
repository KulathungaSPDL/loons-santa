-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SecretSantaParticipant" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "wishes" TEXT NOT NULL DEFAULT '',
    "address" TEXT NOT NULL DEFAULT '',
    "phone" TEXT NOT NULL DEFAULT '',
    "revealedAt" DATETIME,
    CONSTRAINT "SecretSantaParticipant_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "SecretSantaEvent" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SecretSantaParticipant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_SecretSantaParticipant" ("eventId", "id", "revealedAt", "userId", "wishes") SELECT "eventId", "id", "revealedAt", "userId", "wishes" FROM "SecretSantaParticipant";
DROP TABLE "SecretSantaParticipant";
ALTER TABLE "new_SecretSantaParticipant" RENAME TO "SecretSantaParticipant";
CREATE UNIQUE INDEX "SecretSantaParticipant_eventId_userId_key" ON "SecretSantaParticipant"("eventId", "userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
