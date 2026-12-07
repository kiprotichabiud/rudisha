-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "VerificationAttempt" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "attemptNo" INTEGER NOT NULL,
    "status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMPTZ(3),

    CONSTRAINT "VerificationAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationAnswer" (
    "id" UUID NOT NULL,
    "attemptId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "answerEnc" TEXT NOT NULL,

    CONSTRAINT "VerificationAnswer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VerificationAttempt_matchId_attemptNo_key" ON "VerificationAttempt"("matchId", "attemptNo");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationAnswer_attemptId_questionId_key" ON "VerificationAnswer"("attemptId", "questionId");

-- AddForeignKey
ALTER TABLE "VerificationAttempt" ADD CONSTRAINT "VerificationAttempt_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAnswer" ADD CONSTRAINT "VerificationAnswer_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "VerificationAttempt"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VerificationAnswer" ADD CONSTRAINT "VerificationAnswer_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "VerificationQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Spec 09 constraints not expressible in the Prisma schema.
ALTER TABLE "VerificationAttempt"
ADD CONSTRAINT "VerificationAttempt_attemptNo_check"
CHECK ("attemptNo" BETWEEN 1 AND 3);

CREATE UNIQUE INDEX "VerificationAttempt_one_pending_per_match_idx"
ON "VerificationAttempt"("matchId")
WHERE "status" = 'PENDING';
