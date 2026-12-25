-- Everything written before the levels existed is the intermediate level.
ALTER TABLE "Module" ADD COLUMN "level" INTEGER NOT NULL DEFAULT 2;
ALTER TABLE "User" ADD COLUMN "level" INTEGER;
