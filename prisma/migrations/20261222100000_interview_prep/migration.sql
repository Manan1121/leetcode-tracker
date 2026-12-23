-- AlterTable
ALTER TABLE "public"."Problem" ADD COLUMN     "paidOnly" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "topics" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "public"."Review" ADD COLUMN     "confirmed" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "grade" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'recall',
ADD COLUMN     "mistakes" TEXT[] DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "difficulty" DROP NOT NULL;

-- AlterTable
ALTER TABLE "public"."Submission" ADD COLUMN     "lapses" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "memoryDifficulty" DOUBLE PRECISION,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'manual',
ADD COLUMN     "stability" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "public"."User" ADD COLUMN     "dailyMinutes" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "desiredRetention" DOUBLE PRECISION NOT NULL DEFAULT 0.9,
ADD COLUMN     "interviewDate" TEXT,
ADD COLUMN     "lastReminderOn" TEXT,
ADD COLUMN     "lastSyncedAt" TIMESTAMP(3),
ADD COLUMN     "lastWeeklyOn" TEXT,
ADD COLUMN     "leetcodeUsername" TEXT,
ADD COLUMN     "weeklySummary" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "public"."SyncedSolve" (
    "submissionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "titleSlug" TEXT NOT NULL,
    "solvedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncedSolve_pkey" PRIMARY KEY ("userId","submissionId")
);

-- CreateTable
CREATE TABLE "public"."MockSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "minutes" INTEGER NOT NULL,
    "results" JSONB NOT NULL,

    CONSTRAINT "MockSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SyncedSolve_userId_idx" ON "public"."SyncedSolve"("userId");

-- CreateIndex
CREATE INDEX "MockSession_userId_startedAt_idx" ON "public"."MockSession"("userId", "startedAt");

-- AddForeignKey
ALTER TABLE "public"."SyncedSolve" ADD CONSTRAINT "SyncedSolve_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."MockSession" ADD CONSTRAINT "MockSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

