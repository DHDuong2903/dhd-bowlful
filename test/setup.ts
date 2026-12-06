import { beforeAll } from "vitest";

beforeAll(() => {
  const dbUrl = process.env.DATABASE_URL || "";
  
  // Guard clause: Test MUST NEVER run against remote or production databases!
  const isLocal =
    dbUrl.includes("localhost") ||
    dbUrl.includes("127.0.0.1") ||
    dbUrl.includes("postgres:5432"); // For GitHub Actions CI service container

  if (!isLocal || dbUrl.includes("neon.tech") || dbUrl.includes("render.com")) {
    throw new Error(
      `[CRITICAL SECURITY ALERT] Refusing to run tests against non-local database: ${dbUrl}. Tests must only connect to local test DB!`,
    );
  }
});
