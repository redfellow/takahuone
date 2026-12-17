// Runs the browser tests that this branch's changes can affect: `npm run test:e2e:changed [-- <base branch>]`.
import { execFileSync, spawnSync } from "node:child_process";
import { affectedProjects } from "./e2e-projects.ts";

const base = process.argv[2] ?? "origin/main";
function git(...args: string[]): string[] { return execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean); }

const [fork] = git("merge-base", base, "HEAD");
// Compared with the files as they are now, so that uncommitted work counts too.
const files = [...git("diff", "--name-only", "--no-renames", fork!), ...git("ls-files", "--others", "--exclude-standard")];
const projects = affectedProjects(files);
if (projects.length === 0) { console.log(`Nothing changed since ${base} that the browser tests would see.`); }
else {
	console.log(`Changed since ${base}: testing ${projects.join(", ")}.`);
	process.exitCode = spawnSync("npx", ["playwright", "test", ...projects.flatMap(project => ["--project", project])], { stdio: "inherit" }).status ?? 1;
}
