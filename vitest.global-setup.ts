import { execSync } from "node:child_process";

export default function setup(): void {
  const databaseUrl =
    process.env.DATABASE_URL_TEST ??
    "postgresql://postnewsroom:postnewsroom@127.0.0.1:5432/postnewsroom_test";
  execSync("pnpm --filter @postnewsroom/db exec prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
}
