-- CreateEnum
CREATE TYPE "EndReason" AS ENUM ('missions', 'rejections');

-- AlterTable: o texto guardado até aqui só tem esses dois valores.
ALTER TABLE "Match" ALTER COLUMN "endReason" TYPE "EndReason" USING "endReason"::"EndReason";
