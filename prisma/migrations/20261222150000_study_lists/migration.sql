-- CreateTable
CREATE TABLE "public"."StudyList" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slugs" TEXT[],
    "focus" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudyList_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StudyList_userId_idx" ON "public"."StudyList"("userId");

-- AddForeignKey
ALTER TABLE "public"."StudyList" ADD CONSTRAINT "StudyList_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

