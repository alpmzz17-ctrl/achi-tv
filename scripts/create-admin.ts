/**
 * Creates (or promotes) an administrator without ever putting a password in shell history.
 *
 *   npm run admin:create -- --email admin@example.com --name "Admin" [--role SUPER_ADMIN]
 *   npm run admin:create -- --telegram-id 123456789 [--role ADMIN]
 *
 * For email accounts the password is read from the ACHI_ADMIN_PASSWORD environment variable
 * or prompted interactively (input hidden). Promoting an existing Telegram user needs no password:
 * they sign in through Telegram.
 */
import "dotenv/config";
import { createInterface } from "node:readline";
import { prisma } from "../src/server/db";
import { hashPassword } from "../src/server/auth/password";
import { SYSTEM_ROLES } from "../src/server/auth/rbac";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    out._writeToOutput = (s: string) => {
      if (s.includes(question)) out.output.write(s);
      else out.output.write("*");
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
  });
}

async function main() {
  const roleName = (arg("role") ?? "SUPER_ADMIN").toUpperCase();
  if (!SYSTEM_ROLES[roleName] || roleName === "USER") throw new Error(`--role must be one of EDITOR, ADMIN, SUPER_ADMIN`);
  const def = SYSTEM_ROLES[roleName]!;
  const role = await prisma.role.upsert({ where: { name: roleName }, create: { name: roleName, label: def.label, permissions: def.permissions, isSystem: true }, update: {} });

  const telegramId = arg("telegram-id");
  if (telegramId) {
    const user = await prisma.user.findUnique({ where: { telegramId: BigInt(telegramId) } });
    if (!user) throw new Error("No user with this Telegram ID. Ask them to open the bot or Mini App once, then retry.");
    await prisma.user.update({ where: { id: user.id }, data: { roleId: role.id, status: "ACTIVE" } });
    await prisma.adminActivity.create({ data: { action: "user.promote", entityType: "User", entityId: user.id, summary: `CLI promoted to ${roleName}` } });
    console.log(`✓ ${user.displayName} (Telegram ${telegramId}) is now ${roleName}`);
    return;
  }

  const email = arg("email")?.trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Provide --email <address> or --telegram-id <id>");
  const name = arg("name") ?? "Administrator";
  let password = process.env.ACHI_ADMIN_PASSWORD ?? "";
  if (!password) {
    password = await promptHidden("Password (min 12 characters): ");
    const confirm = await promptHidden("Repeat password: ");
    if (password !== confirm) throw new Error("Passwords do not match");
  }
  if (password.length < 12) throw new Error("Administrator passwords must be at least 12 characters");

  const passwordHash = await hashPassword(password);
  const user = await prisma.user.upsert({
    where: { email },
    create: { email, displayName: name, passwordHash, roleId: role.id },
    update: { passwordHash, roleId: role.id, status: "ACTIVE", suspendedAt: null, suspendReason: null },
  });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  await prisma.adminActivity.create({ data: { action: "user.promote", entityType: "User", entityId: user.id, summary: `CLI set ${roleName}` } });
  console.log(`✓ ${email} is ${roleName}. Sign in at /login, then open /admin.`);
}

main()
  .catch((err) => {
    console.error(`✗ ${(err as Error).message}`);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
