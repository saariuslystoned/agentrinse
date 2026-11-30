import { execFile } from "node:child_process";
import { mkdtemp, realpath, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

import { describe, expect, it } from "vitest";

import { executeAuditCommand } from "../../src/commands/audit.js";

const execFileAsync = promisify(execFile);

async function gitRepo(): Promise<{ home: string; repo: string; configPath: string }> {
  const home = await realpath(await mkdtemp(join(tmpdir(), "agentrinse-audit-deadline-")));
  const repo = join(home, "repo");
  const configPath = join(home, "config.json");
  await execFileAsync("git", ["init", "-b", "main", repo]);
  await writeFile(join(repo, "README.md"), "fixture\n");
  await writeFile(
    configPath,
    `${JSON.stringify({
      schemaVersion: 1,
      adapters: {
        codex: { enabled: false },
        claude: { enabled: false },
        cursor: { enabled: false },
        copilot: { enabled: false },
        zed: { enabled: false },
        opencode: { enabled: false },
        grok: { enabled: false },
        runtime: { enabled: false },
        docker: { enabled: false },
        git: { enabled: true, root: repo },
      },
      audit: {
        deadlineMs: 1,
        phaseTimeoutMs: 30_000,
      },
    })}\n`,
  );
  return { home, repo, configPath };
}

describe("audit command deadline", () => {
  it("returns a partial report when the configured audit deadline is exceeded", async () => {
    const value = await gitRepo();

    const result = await executeAuditCommand({
      home: value.home,
      config: value.configPath,
      json: true,
      noState: true,
      now: () => new Date("2026-07-24T00:00:00.000Z"),
    });

    expect(
      result.report.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === "AUDIT_PHASE_DEADLINE_EXCEEDED" &&
          diagnostic.message?.includes("exceeded its 1ms deadline") === true,
      ),
    ).toBe(true);
  }, 30_000);
});
