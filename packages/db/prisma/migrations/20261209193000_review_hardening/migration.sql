ALTER TABLE "Session" ADD COLUMN "csrfHash" TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX "PostTarget_postId_accountId_key" ON "PostTarget"("postId", "accountId");

ALTER TABLE "WebhookDelivery" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
