-- AlterTable
ALTER TABLE "CallSession" ADD COLUMN     "callDirection" TEXT DEFAULT 'outbound',
ADD COLUMN     "callStatus" TEXT DEFAULT 'initiated',
ADD COLUMN     "calleeNumber" TEXT,
ADD COLUMN     "callerNumber" TEXT,
ADD COLUMN     "hangupCause" TEXT,
ADD COLUMN     "hangupSource" TEXT,
ADD COLUMN     "ringDurationSeconds" INTEGER,
ADD COLUMN     "telephonyCallId" TEXT;

-- CreateTable
CREATE TABLE "DIDNumber" (
    "id" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'telnyx',
    "builderId" TEXT NOT NULL,
    "assignedAgentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DIDNumber_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DIDNumber_phoneNumber_key" ON "DIDNumber"("phoneNumber");

-- AddForeignKey
ALTER TABLE "DIDNumber" ADD CONSTRAINT "DIDNumber_builderId_fkey" FOREIGN KEY ("builderId") REFERENCES "Builder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DIDNumber" ADD CONSTRAINT "DIDNumber_assignedAgentId_fkey" FOREIGN KEY ("assignedAgentId") REFERENCES "Agent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
