import { mkdir, mkdtemp, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { listJsonRecordFiles, resolveJsonRecordPath } from "../../src/state/records.js";

const recordSchema = z.object({ id: z.string() });

describe("resolveJsonRecordPath", () => {
  it("treats JSON basenames and either separator as explicit paths", () => {
    expect(resolveJsonRecordPath("/state/runs", "run.json")).toBe(resolve("run.json"));
    expect(resolveJsonRecordPath("/state/runs", "records/run.json")).toBe(
      resolve("records/run.json"),
    );
    expect(resolveJsonRecordPath("/state/runs", String.raw`records\run.json`)).toBe(
      resolve(String.raw`records\run.json`),
    );
  });

  it("resolves bare record IDs inside the selected state directory", () => {
    expect(resolveJsonRecordPath("/state/runs", "run-1")).toBe("/state/runs/run-1.json");
  });
});

describe("listJsonRecordFiles", () => {
  it("returns an empty list when the record directory is missing", async () => {
    const root = await mkdtemp(join(tmpdir(), "agentrinse-records-"));

    await expect(listJsonRecordFiles(join(root, "missing"), recordSchema)).resolves.toEqual([]);
  });

  it("refuses a symlinked record directory", async () => {
    const root = await mkdtemp(join(tmpdir(), "agentrinse-records-"));
    const realDir = join(root, "real");
    const linkDir = join(root, "link");
    await mkdir(realDir);
    await writeFile(join(realDir, "row.json"), `${JSON.stringify({ id: "row" })}\n`);
    await symlink(realDir, linkDir, process.platform === "win32" ? "junction" : "dir");

    await expect(listJsonRecordFiles(linkDir, recordSchema)).rejects.toThrow(
      /state record directory is not a real directory/,
    );
  });

  it("refuses a symlinked record file", async () => {
    const root = await mkdtemp(join(tmpdir(), "agentrinse-records-"));
    const directory = join(root, "records");
    const realFile = join(root, "real.json");
    await mkdir(directory);
    await writeFile(realFile, `${JSON.stringify({ id: "row" })}\n`);
    await symlink(realFile, join(directory, "row.json"));

    await expect(listJsonRecordFiles(directory, recordSchema)).rejects.toThrow(
      /state record is not a regular file/,
    );
  });
});
