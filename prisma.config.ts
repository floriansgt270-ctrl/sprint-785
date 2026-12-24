import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // `prisma generate` runs at build time, where the database may be absent.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
