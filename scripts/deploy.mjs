// Deploys TripTogether to your own Vercel account with a Neon database.
// Safe to run again: it keeps the existing project, database and key.
import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CLI = "vercel@69";
const KEY_FILE = ".vercel/create-key";
process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const step = (n, text) => console.log(`\n[${n}/5] ${text}`);
const stop = (text) => {
  console.error(`\n${text}\n`);
  process.exit(1);
};
function vercel(args, { input, quiet, optional } = {}) {
  const out = spawnSync("npx", ["--yes", CLI, ...args], {
    encoding: "utf8",
    input,
    shell: process.platform === "win32",
    stdio: [
      input ? "pipe" : "inherit",
      quiet ? "pipe" : "inherit",
      quiet === "all" ? "pipe" : "inherit",
    ],
  });
  if (out.error) stop(`Could not start npx: ${out.error.message}`);
  if (out.status && !optional)
    stop(
      "That step did not finish. Fix the message above, then run this command again. It continues where it left off.",
    );
  return { ok: !out.status, text: out.stdout || "" };
}

if (Number(process.versions.node.split(".")[0]) < 22)
  stop(
    `This needs Node.js 22 or later. You have ${process.version}. Get it from https://nodejs.org`,
  );

step(1, "Signing in to Vercel");
if (!vercel(["whoami"], { quiet: "all", optional: true }).ok) vercel(["login"]);

step(2, "Creating the project");
if (!existsSync(".vercel/project.json")) vercel(["link", "--yes"]);
const listed = vercel(["env", "ls", "--environment", "production", "--json"], {
  quiet: "out",
}).text;
const has = (name) => listed.includes(`"${name}"`);

step(3, "Setting your creation key");
if (!has("CREATE_KEY")) {
  const letters = "abcdefghjkmnpqrstuvwxyz23456789";
  const key = Array.from({ length: 4 }, () =>
    Array.from({ length: 5 }, () => letters[randomInt(letters.length)]).join(
      "",
    ),
  ).join("-");
  writeFileSync(KEY_FILE, key, { mode: 0o600 });
  vercel(["env", "add", "CREATE_KEY", "--environment", "production", "--yes"], {
    input: key,
  });
} else console.log("Already set. Keeping it.");

step(4, "Adding a free Neon database");
if (!has("DATABASE_URL") && !has("POSTGRES_URL")) {
  console.log("Accept the terms if asked, and pick the free plan.");
  vercel([
    "integration",
    "add",
    "neon",
    "--environment",
    "production",
    "--no-env-pull",
  ]);
} else console.log("Already connected. Keeping it.");

step(5, "Publishing. This takes a minute or two");
const deployment = vercel(["deploy", "--prod", "--yes"], {
  quiet: "out",
}).text.match(/https:\/\/[^\s"]+/)?.[0];
if (!deployment)
  stop(
    "Vercel did not return an address. Open https://vercel.com/dashboard to check the deployment.",
  );

// The address printed by a deployment can be private. Friends need the fixed one.
let address;
try {
  const info = vercel(["inspect", deployment, "--json"], {
    quiet: "out",
    optional: true,
  }).text;
  address = JSON.parse(info.slice(info.indexOf("{")))
    .aliases.map((a) => a.alias ?? a)
    .sort((a, b) => a.length - b.length)[0];
} catch {}

const key = existsSync(KEY_FILE) && readFileSync(KEY_FILE, "utf8");
console.log(`
Done.

  Your app       ${address ? "https://" + address.replace(/^https:\/\//, "") : "open the project at https://vercel.com/dashboard and use the address under Domains"}
  Creation key   ${key || "the one you set before"}

Save the key. You need it to create a shared trip. Friends never do.
`);
