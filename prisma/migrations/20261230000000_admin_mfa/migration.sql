CREATE TABLE "admin_mfa" (
    "adminId" TEXT NOT NULL,
    "encryptedSeed" TEXT NOT NULL,
    "lastStep" INTEGER NOT NULL,
    "recoveryHashes" TEXT[] NOT NULL,
    CONSTRAINT "admin_mfa_pkey" PRIMARY KEY ("adminId"),
    CONSTRAINT "admin_mfa_adminId_fkey" FOREIGN KEY ("adminId")
        REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
