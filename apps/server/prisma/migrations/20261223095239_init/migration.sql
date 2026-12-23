-- CreateEnum
CREATE TYPE "Faction" AS ENUM ('resistance', 'infiltrator');

-- CreateEnum
CREATE TYPE "MissionActionKind" AS ENUM ('success', 'sabotage');

-- CreateEnum
CREATE TYPE "EventVisibility" AS ENUM ('public', 'internal');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuthSession" (
    "tokenHash" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("tokenHash")
);

-- CreateTable
CREATE TABLE "PlayerProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "displayName" TEXT NOT NULL,
    "appearance" JSONB NOT NULL,
    "title" TEXT,
    "xp" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PlayerProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CosmeticItem" (
    "id" UUID NOT NULL,
    "slot" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "unlockLevel" INTEGER,
    "achievementKey" TEXT,

    CONSTRAINT "CosmeticItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlayerCosmetic" (
    "profileId" UUID NOT NULL,
    "itemId" UUID NOT NULL,
    "acquiredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerCosmetic_pkey" PRIMARY KEY ("profileId","itemId")
);

-- CreateTable
CREATE TABLE "Achievement" (
    "key" TEXT NOT NULL,
    "xpReward" INTEGER NOT NULL,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "PlayerAchievement" (
    "profileId" UUID NOT NULL,
    "achievementKey" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PlayerAchievement_pkey" PRIMARY KEY ("profileId","achievementKey")
);

-- CreateTable
CREATE TABLE "GameRoom" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),

    CONSTRAINT "GameRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Match" (
    "id" UUID NOT NULL,
    "roomId" UUID NOT NULL,
    "settings" JSONB NOT NULL,
    "playerCount" INTEGER NOT NULL,
    "winner" "Faction" NOT NULL,
    "endReason" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Match_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchPlayer" (
    "matchId" UUID NOT NULL,
    "seat" INTEGER NOT NULL,
    "profileId" UUID,
    "name" TEXT NOT NULL,
    "faction" "Faction" NOT NULL,
    "won" BOOLEAN NOT NULL,
    "abandoned" BOOLEAN NOT NULL,
    "missionsJoined" INTEGER NOT NULL,
    "tasksDone" INTEGER NOT NULL,
    "xpGained" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "MatchPlayer_pkey" PRIMARY KEY ("matchId","seat")
);

-- CreateTable
CREATE TABLE "Mission" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "operation" TEXT NOT NULL,
    "teamSize" INTEGER NOT NULL,
    "sabotagesToFail" INTEGER NOT NULL,

    CONSTRAINT "Mission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MissionResult" (
    "missionId" UUID NOT NULL,
    "success" BOOLEAN NOT NULL,
    "sabotageCount" INTEGER NOT NULL,
    "methods" INTEGER[],
    "tasksDone" INTEGER NOT NULL,
    "tasksTotal" INTEGER NOT NULL,

    CONSTRAINT "MissionResult_pkey" PRIMARY KEY ("missionId")
);

-- CreateTable
CREATE TABLE "MissionAction" (
    "missionId" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "seat" INTEGER NOT NULL,
    "action" "MissionActionKind" NOT NULL,
    "method" INTEGER,

    CONSTRAINT "MissionAction_pkey" PRIMARY KEY ("missionId","seat")
);

-- CreateTable
CREATE TABLE "Ballot" (
    "id" UUID NOT NULL,
    "missionId" UUID NOT NULL,
    "attempt" INTEGER NOT NULL,
    "leaderSeat" INTEGER NOT NULL,
    "team" INTEGER[],
    "approved" BOOLEAN NOT NULL,

    CONSTRAINT "Ballot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Vote" (
    "ballotId" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "seat" INTEGER NOT NULL,
    "approve" BOOLEAN,

    CONSTRAINT "Vote_pkey" PRIMARY KEY ("ballotId","seat")
);

-- CreateTable
CREATE TABLE "MatchEvent" (
    "matchId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "atMs" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "visibility" "EventVisibility" NOT NULL,

    CONSTRAINT "MatchEvent_pkey" PRIMARY KEY ("matchId","sequence")
);

-- CreateTable
CREATE TABLE "PlayerReport" (
    "id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "roomCode" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "reporterProfileId" UUID,
    "reporterName" TEXT NOT NULL,
    "reportedProfileId" UUID,
    "reportedName" TEXT NOT NULL,
    "messages" JSONB NOT NULL,

    CONSTRAINT "PlayerReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "AuthSession_userId_idx" ON "AuthSession"("userId");

-- CreateIndex
CREATE INDEX "AuthSession_expiresAt_idx" ON "AuthSession"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerProfile_userId_key" ON "PlayerProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "CosmeticItem_slot_key_key" ON "CosmeticItem"("slot", "key");

-- CreateIndex
CREATE INDEX "Match_roomId_idx" ON "Match"("roomId");

-- CreateIndex
CREATE INDEX "Match_endedAt_idx" ON "Match"("endedAt");

-- CreateIndex
CREATE INDEX "MatchPlayer_profileId_matchId_idx" ON "MatchPlayer"("profileId", "matchId" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "Mission_matchId_number_key" ON "Mission"("matchId", "number");

-- CreateIndex
CREATE INDEX "MissionAction_matchId_seat_idx" ON "MissionAction"("matchId", "seat");

-- CreateIndex
CREATE UNIQUE INDEX "Ballot_missionId_attempt_key" ON "Ballot"("missionId", "attempt");

-- CreateIndex
CREATE INDEX "Vote_matchId_seat_idx" ON "Vote"("matchId", "seat");

-- CreateIndex
CREATE INDEX "PlayerReport_reportedProfileId_idx" ON "PlayerReport"("reportedProfileId");

-- CreateIndex
CREATE INDEX "PlayerReport_createdAt_idx" ON "PlayerReport"("createdAt");

-- AddForeignKey
ALTER TABLE "AuthSession" ADD CONSTRAINT "AuthSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCosmetic" ADD CONSTRAINT "PlayerCosmetic_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerCosmetic" ADD CONSTRAINT "PlayerCosmetic_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "CosmeticItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlayerAchievement" ADD CONSTRAINT "PlayerAchievement_achievementKey_fkey" FOREIGN KEY ("achievementKey") REFERENCES "Achievement"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Match" ADD CONSTRAINT "Match_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "GameRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchPlayer" ADD CONSTRAINT "MatchPlayer_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchPlayer" ADD CONSTRAINT "MatchPlayer_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "PlayerProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mission" ADD CONSTRAINT "Mission_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionResult" ADD CONSTRAINT "MissionResult_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionAction" ADD CONSTRAINT "MissionAction_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MissionAction" ADD CONSTRAINT "MissionAction_matchId_seat_fkey" FOREIGN KEY ("matchId", "seat") REFERENCES "MatchPlayer"("matchId", "seat") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Ballot" ADD CONSTRAINT "Ballot_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_ballotId_fkey" FOREIGN KEY ("ballotId") REFERENCES "Ballot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Vote" ADD CONSTRAINT "Vote_matchId_seat_fkey" FOREIGN KEY ("matchId", "seat") REFERENCES "MatchPlayer"("matchId", "seat") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchEvent" ADD CONSTRAINT "MatchEvent_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE CASCADE ON UPDATE CASCADE;
