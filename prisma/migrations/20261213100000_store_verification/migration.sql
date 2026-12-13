-- Boutiques de confiance : vérification des vendeurs par l'équipe PrestAfrik (badge sur leurs produits).

CREATE TYPE "StoreVerificationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "Store" ADD COLUMN "verifiedAt" TIMESTAMP(3);

CREATE TABLE "StoreVerification" (
  "id" TEXT NOT NULL,
  "storeId" TEXT NOT NULL,
  "status" "StoreVerificationStatus" NOT NULL DEFAULT 'PENDING',
  "legalName" VARCHAR(120) NOT NULL,
  "registrationNumber" VARCHAR(60),
  "message" VARCHAR(500),
  "reviewNote" VARCHAR(300),
  "submittedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StoreVerification_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StoreVerification_storeId_createdAt_idx" ON "StoreVerification"("storeId", "createdAt");
CREATE INDEX "StoreVerification_status_createdAt_idx" ON "StoreVerification"("status", "createdAt");
ALTER TABLE "StoreVerification" ADD CONSTRAINT "StoreVerification_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "StoreVerificationDocument" (
  "id" TEXT NOT NULL,
  "verificationId" TEXT NOT NULL,
  "fileName" VARCHAR(160) NOT NULL,
  "contentType" VARCHAR(60) NOT NULL,
  "size" INTEGER NOT NULL,
  "data" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StoreVerificationDocument_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StoreVerificationDocument_verificationId_idx" ON "StoreVerificationDocument"("verificationId");
ALTER TABLE "StoreVerificationDocument" ADD CONSTRAINT "StoreVerificationDocument_verificationId_fkey" FOREIGN KEY ("verificationId") REFERENCES "StoreVerification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
