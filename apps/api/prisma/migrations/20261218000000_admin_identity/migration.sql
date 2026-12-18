ALTER TABLE "User"
  ADD COLUMN "role" TEXT NOT NULL DEFAULT 'user',
  ADD COLUMN "adminRole" TEXT;

CREATE INDEX "User_role_idx" ON "User"("role");
