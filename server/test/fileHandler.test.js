const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  readJSONFile,
  writeJSONFile,
  ensureDirectoryExists,
} = require("../src/utils/fileHandler");

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "fh-test-"));
}

test("readJSONFile returns [] when the file does not exist", async () => {
  const dir = tmpDir();
  assert.deepStrictEqual(await readJSONFile(path.join(dir, "nope.json")), []);
});

test("readJSONFile throws a descriptive error on invalid JSON", async () => {
  const dir = tmpDir();
  const file = path.join(dir, "bad.json");
  fs.writeFileSync(file, "{not json");
  await assert.rejects(readJSONFile(file), /Failed to read JSON file/);
});

test("writeJSONFile round-trips data and leaves no temp files", async () => {
  const dir = tmpDir();
  const file = path.join(dir, "data.json");
  await writeJSONFile(file, [{ id: 1 }]);
  assert.deepStrictEqual(await readJSONFile(file), [{ id: 1 }]);
  assert.deepStrictEqual(fs.readdirSync(dir), ["data.json"]);
});

test("concurrent writeJSONFile calls do not fail or corrupt the file", async () => {
  const dir = tmpDir();
  const file = path.join(dir, "data.json");
  await Promise.all(
    Array.from({ length: 20 }, (_, i) => writeJSONFile(file, { n: i }))
  );
  const result = await readJSONFile(file);
  assert.ok(Number.isInteger(result.n));
  assert.deepStrictEqual(fs.readdirSync(dir), ["data.json"]);
});

test("writeJSONFile cleans up its temp file when the write fails", async () => {
  const dir = tmpDir();
  // Target is a directory, so the final rename fails
  const target = path.join(dir, "target");
  fs.mkdirSync(target);
  fs.writeFileSync(path.join(target, "x"), "x");
  await assert.rejects(writeJSONFile(target, {}), /Failed to write JSON file/);
  assert.deepStrictEqual(fs.readdirSync(dir), ["target"]);
});

test("ensureDirectoryExists creates nested directories", async () => {
  const dir = tmpDir();
  const nested = path.join(dir, "a", "b");
  await ensureDirectoryExists(nested);
  assert.ok(fs.statSync(nested).isDirectory());
});
