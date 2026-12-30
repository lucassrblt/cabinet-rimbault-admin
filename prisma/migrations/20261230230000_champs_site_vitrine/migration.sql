-- Champs du site vitrine et demandes des visiteurs (docs/CHAMPS-ADMIN.md de la vitrine).
-- Ajouts et contraintes assouplies seulement : aucune colonne supprimée ni renommée.
-- L'ancien code continue de fonctionner sur cette base, tant qu'aucune demande
-- sans e-mail ni sujet nouveau n'y est écrite : déployer l'admin avant l'API.

-- CreateEnum
CREATE TYPE "ChargesType" AS ENUM ('PROVISION', 'FORFAIT');

-- AlterEnum
ALTER TYPE "LeadSubject" ADD VALUE 'MISE_EN_LOCATION';
ALTER TYPE "LeadSubject" ADD VALUE 'RECHERCHE';

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "homeOrder" INTEGER,
ADD COLUMN     "locationHint" TEXT,
ADD COLUMN     "optionLabel" TEXT,
ADD COLUMN     "optionPrice" DOUBLE PRECISION,
ADD COLUMN     "recentWorks" TEXT,
ADD COLUMN     "siteName" TEXT,
ADD COLUMN     "sitePresentation" TEXT,
ADD COLUMN     "surroundings" TEXT;

-- AlterTable
ALTER TABLE "PropertyFinance" ADD COLUMN     "chargesType" "ChargesType",
ADD COLUMN     "inventoryFees" DOUBLE PRECISION,
ADD COLUMN     "leaseEndDate" TIMESTAMP(3),
ADD COLUMN     "tenantFees" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "PropertyCharacteristics" ADD COLUMN     "roomsLabel" TEXT;

-- AlterTable
ALTER TABLE "PropertyAmenities" ADD COLUMN     "cellarLocation" TEXT,
ADD COLUMN     "hasBikeStorage" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Evaluation" ALTER COLUMN "postalCode" DROP NOT NULL,
ALTER COLUMN "firstName" DROP NOT NULL,
ALTER COLUMN "email" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "propertyAddress" TEXT,
ALTER COLUMN "firstName" DROP NOT NULL,
ALTER COLUMN "email" DROP NOT NULL,
ALTER COLUMN "message" DROP NOT NULL;

