-- CreateTable
CREATE TABLE "dog_share" (
    "id" TEXT NOT NULL,
    "dogId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dog_share_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dog_share_dogId_key" ON "dog_share"("dogId");

-- CreateIndex
CREATE UNIQUE INDEX "dog_share_token_key" ON "dog_share"("token");

-- AddForeignKey
ALTER TABLE "dog_share" ADD CONSTRAINT "dog_share_dogId_fkey" FOREIGN KEY ("dogId") REFERENCES "dog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
