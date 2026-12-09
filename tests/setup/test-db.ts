/** Shared configuration for the integration test database. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgresql://achi:achi@localhost:54329/achi_tv_test";

/** Bot token used only to sign and verify Telegram payloads inside the tests (never sent anywhere). */
export const TEST_BOT_TOKEN = "123456789:integration-test-token-not-real";

export function assertTestDatabase(url: string) {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (!/_test$/.test(name)) {
    throw new Error(`Refusing to run integration tests against "${name}": the database name must end in _test.`);
  }
}
