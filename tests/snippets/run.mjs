// Runs every algorithm snippet (Python, JavaScript, Java, C++) against shared JSON cases.
// C++ is skipped locally when g++ is missing; CI sets REQUIRE_ALL_LANGS=1 to make it mandatory.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const ALGO = join(ROOT, "src/algorithms");
const TMP = join(ROOT, ".tmp-snippets");
mkdirSync(TMP, { recursive: true });

/** Which case file each algorithm's snippets are tested against. */
const CASES = {
  "bubble-sort": "sorting",
  "insertion-sort": "sorting",
  "merge-sort": "sorting",
  "quick-sort": "sorting",
  "heap-sort": "sorting",
  "binary-search": "binary-search",
  bfs: "bfs",
  dfs: "dfs",
  dijkstra: "dijkstra",
  "a-star": "a-star",
  bst: "bst",
  avl: "avl",
  "topological-sort": "topological-sort",
  trie: "trie",
  lcs: "lcs",
  knapsack: "knapsack",
  kmp: "kmp",
  "sliding-window": "sliding-window",
  "linked-list": "linked-list",
  "fast-slow-pointers": "fast-slow-pointers",
  "hash-table": "hash-table",
  "lru-cache": "lru-cache",
};

const has = (cmd, args = ["--version"]) =>
  spawnSync(cmd, args, { stdio: "ignore", shell: false }).status === 0;
const PY = has("python3") ? "python3" : has("python") ? "python" : null;
const JAVA = has("java", ["-version"]) ? "java" : null;
const GPP = has("g++") ? "g++" : null;
const strict = process.env.REQUIRE_ALL_LANGS === "1";

const norm = (s) => s.trim().split(/\s+/).join(" ");
let failures = 0;
let passes = 0;
const skipped = new Set();

function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, encoding: "utf8", timeout: 20000 });
  if (r.status !== 0) throw new Error(`${cmd} exited ${r.status}: ${r.stderr?.slice(0, 400)}`);
  return r.stdout;
}

for (const slug of readdirSync(ALGO)) {
  const codeDir = join(ALGO, slug, "code");
  if (!existsSync(codeDir)) continue;
  const caseName = CASES[slug];
  if (!caseName) {
    console.error(`✗ ${slug}: no case mapping`);
    failures++;
    continue;
  }
  const cases = JSON.parse(readFileSync(join(ROOT, "tests/cases", `${caseName}.json`), "utf8"));
  for (const file of readdirSync(codeDir)) {
    const path = join(codeDir, file);
    const ext = file.split(".").pop();
    let runner;
    if (ext === "py") runner = PY && ((inp) => run(PY, [path], inp));
    else if (ext === "js") runner = (inp) => run(process.execPath, [path], inp);
    else if (ext === "java") runner = JAVA && ((inp) => run(JAVA, [path], inp));
    else if (ext === "cpp") {
      if (GPP) {
        const exe = join(TMP, `${slug}${process.platform === "win32" ? ".exe" : ""}`);
        execFileSync(GPP, ["-O2", "-std=c++17", "-o", exe, path]);
        runner = (inp) => run(exe, [], inp);
      }
    } else continue;
    if (!runner) {
      skipped.add(ext);
      continue;
    }
    for (const [i, c] of cases.entries()) {
      try {
        const got = norm(runner(c.input));
        if (got !== norm(c.expected)) {
          failures++;
          console.error(`✗ ${slug}/${file} case ${i}: expected "${norm(c.expected)}" got "${got}"`);
        } else passes++;
      } catch (e) {
        failures++;
        console.error(`✗ ${slug}/${file} case ${i}: ${e.message}`);
      }
    }
  }
}

console.log(
  `snippets: ${passes} passed, ${failures} failed${skipped.size ? `, skipped: ${[...skipped].join(", ")}` : ""}`,
);
if (strict && skipped.size) {
  console.error("REQUIRE_ALL_LANGS=1 but some toolchains are missing");
  process.exit(1);
}
process.exit(failures ? 1 : 0);
