-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "JobApplicationStatus" ADD VALUE 'SCREENING';
ALTER TYPE "JobApplicationStatus" ADD VALUE 'TECH_TEST';
ALTER TYPE "JobApplicationStatus" ADD VALUE 'OFFER';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "JobSource" ADD VALUE 'REMOTIVE';
ALTER TYPE "JobSource" ADD VALUE 'HIMALAYAS';
ALTER TYPE "JobSource" ADD VALUE 'REMOTEOK';
ALTER TYPE "JobSource" ADD VALUE 'JOBICY';

-- AlterTable
ALTER TABLE "JobApplication" ADD COLUMN     "nextStep" TEXT,
ADD COLUMN     "nextStepAt" TIMESTAMP(3),
ADD COLUMN     "offerNet" INTEGER;

-- AlterTable
ALTER TABLE "JobVacancy" ADD COLUMN     "applicantsCheckedAt" TIMESTAMP(3),
ADD COLUMN     "applicantsCount" INTEGER,
ADD COLUMN     "country" TEXT,
ADD COLUMN     "salaryCurrency" TEXT,
ADD COLUMN     "salaryMax" DOUBLE PRECISION,
ADD COLUMN     "salaryMin" DOUBLE PRECISION,
ADD COLUMN     "salaryNet" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "salaryPeriod" TEXT;

-- AlterTable
ALTER TABLE "VacancyAnalysis" ADD COLUMN     "ai" JSONB,
ADD COLUMN     "decision" TEXT,
ADD COLUMN     "detail" JSONB;

-- CreateTable
CREATE TABLE "VacancyApplicantCount" (
    "id" TEXT NOT NULL,
    "vacancyId" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VacancyApplicantCount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobCompany" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT,
    "website" TEXT,
    "following" BOOLEAN NOT NULL DEFAULT false,
    "rating" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobCompany_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLearning" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "skill" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDIENTE',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobLearning_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobSearchProfile" (
    "userId" TEXT NOT NULL,
    "currentNet" INTEGER,
    "targetNet" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JobSearchProfile_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "VacancyApplicantCount_vacancyId_createdAt_idx" ON "VacancyApplicantCount"("vacancyId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "JobCompany_userId_key_key" ON "JobCompany"("userId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "JobLearning_userId_skill_key" ON "JobLearning"("userId", "skill");

-- CreateIndex
CREATE INDEX "JobApplication_userId_nextStepAt_idx" ON "JobApplication"("userId", "nextStepAt");

-- AddForeignKey
ALTER TABLE "VacancyApplicantCount" ADD CONSTRAINT "VacancyApplicantCount_vacancyId_fkey" FOREIGN KEY ("vacancyId") REFERENCES "JobVacancy"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobCompany" ADD CONSTRAINT "JobCompany_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobLearning" ADD CONSTRAINT "JobLearning_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSearchProfile" ADD CONSTRAINT "JobSearchProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

