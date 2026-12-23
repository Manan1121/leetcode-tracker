-- AlterTable
ALTER TABLE "public"."Review" ADD COLUMN     "before" JSONB,
ADD COLUMN     "code" TEXT,
ADD COLUMN     "failedAttempts" INTEGER;

-- CreateTable
CREATE TABLE "public"."ExtensionConnection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "browser" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "ExtensionConnection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExtensionConnection_tokenHash_key" ON "public"."ExtensionConnection"("tokenHash");

-- CreateIndex
CREATE INDEX "ExtensionConnection_userId_idx" ON "public"."ExtensionConnection"("userId");

-- AddForeignKey
ALTER TABLE "public"."ExtensionConnection" ADD CONSTRAINT "ExtensionConnection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

