// Builds public/data from two public GitHub repositories:
//   npm run data:import            use the copies already in data/sources
//   npm run data:import -- --update   download them again first
// Neither repository has a licence, so their data is not committed to git.
// Only titles, difficulties, topics, links and frequencies are kept: no problem
// statements.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const exec = promisify(execFile);

const root = fileURLToPath(new URL("../../", import.meta.url));
const sourceDir = join(root, "data", "sources");
const outDir = join(root, "public", "data");

const PATTERNS_REPO =
  "https://github.com/Chanda-Abdul/Several-Coding-Patterns-for-Solving-Data-Structures-and-Algorithms-Problems-during-Interviews";
const COMPANIES_REPO = "https://github.com/liquidslr/leetcode-company-wise-problems";

// The company files are named "1. Thirty Days.csv" and so on.
const PERIODS: Record<string, string> = { "1": "d30", "2": "d90", "3": "d180", "4": "older", "5": "all" };

async function git(dir: string, args: string[]): Promise<string> {
  const { stdout } = await exec("git", ["-C", dir, "-c", "core.quotepath=false", ...args], {
    maxBuffer: 64 * 1024 * 1024,
  });
  return stdout;
}

async function download(url: string, name: string, checkout: boolean): Promise<string> {
  const dir = join(sourceDir, name);
  if (process.argv.includes("--update")) await rm(dir, { recursive: true, force: true });
  if (!existsSync(join(dir, ".git"))) {
    console.log(`Downloading ${url}`);
    await mkdir(sourceDir, { recursive: true });
    const flags = checkout ? [] : ["--no-checkout"];
    await exec("git", ["clone", "--quiet", "--depth", "1", ...flags, `${url}.git`, dir]);
  }
  return dir;
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') field += text[i++];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) rows.push([...row, field]);
  return rows;
}

// Only plain LeetCode problem links are accepted: these become links on the page.
function slugOf(url: string): string | null {
  return /^https:\/\/leetcode\.com\/problems\/([a-z0-9-]+)\/?$/.exec(url.trim())?.[1] ?? null;
}

interface Problem {
  title: string;
  difficulty: "E" | "M" | "H" | "?";
  topics: Set<string>;
  patterns: Set<number>;
}

const problems = new Map<string, Problem>();

const difficultyOf = (text: string | undefined): Problem["difficulty"] => {
  const word = text?.trim().toUpperCase();
  return word === "EASY" ? "E" : word === "MEDIUM" ? "M" : word === "HARD" ? "H" : "?";
};

type Entry = [slug: string, frequency: number];
interface Company {
  id: string;
  name: string;
  periods: Record<string, Entry[]>;
}

async function readCompanies(dir: string): Promise<Company[]> {
  const companies: Company[] = [];
  const ids = new Set<string>();
  const folders = (await readdir(dir, { withFileTypes: true }))
    .filter((d) => d.isDirectory() && d.name !== ".git")
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));

  for (const name of folders) {
    const periods: Record<string, Entry[]> = {};
    for (const file of await readdir(join(dir, name))) {
      const period = PERIODS[file.split(".")[0] ?? ""];
      if (!period || !file.endsWith(".csv")) continue;
      const [header, ...rows] = parseCsv(await readFile(join(dir, name, file), "utf8"));
      if (!header) continue;
      const column = (label: string) => header.indexOf(label);
      const seen = new Set<string>();
      const entries: Entry[] = [];
      for (const row of rows) {
        const slug = slugOf(row[column("Link")] ?? "");
        if (!slug || seen.has(slug)) continue;
        seen.add(slug);
        const problem = problems.get(slug) ?? {
          title: row[column("Title")] ?? slug,
          difficulty: difficultyOf(row[column("Difficulty")]),
          topics: new Set<string>(),
          patterns: new Set<number>(),
        };
        for (const topic of (row[column("Topics")] ?? "").split(",")) {
          if (topic.trim()) problem.topics.add(topic.trim());
        }
        problems.set(slug, problem);
        entries.push([slug, Number(row[column("Frequency")]) || 0]);
      }
      periods[period] = entries;
    }
    if (!Object.values(periods).some((entries) => entries.length)) continue;

    let base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "company";
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    companies.push({ id, name, periods });
  }
  return companies;
}

interface PatternProblem {
  name: string;
  slug: string;
  difficulty: Problem["difficulty"];
}

interface Pattern {
  number: number;
  name: string;
  source: string;
  problems: PatternProblem[];
}

const clean = (heading: string) =>
  heading
    .replace(/\p{Extended_Pictographic}|\p{Emoji_Modifier}|‍|️/gu, "")
    .replace(/\(\s*(easy|medium|hard)\s*\)/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*:$/, "");

// In these notes a problem is a heading followed by its LeetCode link on a line
// of its own.
async function readPatterns(dir: string): Promise<Pattern[]> {
  const files = (await git(dir, ["ls-tree", "-z", "--name-only", "HEAD"])).split("\0");
  const patterns: Pattern[] = [];

  for (const file of files) {
    const match = /Pattern\s*0*(\d+)\s*:\s*(.+)\.md$/u.exec(file);
    if (!match) continue;
    const number = Number(match[1]);
    const text = await git(dir, ["show", `HEAD:${file}`]);
    const found = new Map<string, PatternProblem>();
    let heading = "";

    for (const line of text.split("\n")) {
      const title = /^#{1,4}\s+(.+)$/.exec(line.trim());
      if (title) {
        heading = title[1]!;
        continue;
      }
      const slug = slugOf(line);
      if (!slug || !heading || found.has(slug)) continue;

      const stated = difficultyOf(/\(\s*(easy|medium|hard)\s*\)/i.exec(heading)?.[1]);
      const known = problems.get(slug);
      const problem = known ?? {
        title: clean(heading),
        difficulty: stated,
        topics: new Set<string>(),
        patterns: new Set<number>(),
      };
      problem.patterns.add(number);
      problems.set(slug, problem);
      found.set(slug, {
        // Headings such as "Similar Problem" do not name the problem linked below them.
        name: /^(similar (problems?|questions?)|or|review|examples?.*)$/i.test(clean(heading))
          ? problem.title
          : clean(heading).replace(/^d+.s*/, ""),
        slug,
        // LeetCode's own rating where known; otherwise what the notes say.
        difficulty: problem.difficulty === "?" ? stated : problem.difficulty,
      });
    }

    patterns.push({
      number,
      name: clean(match[2]!),
      source: `${PATTERNS_REPO}/blob/HEAD/${encodeURIComponent(file)}`,
      problems: [...found.values()],
    });
  }
  return patterns.sort((a, b) => a.number - b.number);
}

async function main(): Promise<void> {
  const patternsDir = await download(PATTERNS_REPO, "patterns", false);
  const companiesDir = await download(COMPANIES_REPO, "companies", true);

  const companies = await readCompanies(companiesDir);
  const patterns = await readPatterns(patternsDir);
  if (!companies.length || !patterns.length) {
    throw new Error("Found no companies or no patterns: has a source repository changed?");
  }

  const slugs = [...problems.keys()].sort();
  const index = new Map(slugs.map((slug, i) => [slug, i]));
  const topics = [...new Set(slugs.flatMap((slug) => [...problems.get(slug)!.topics]))].sort();
  const topicIndex = new Map(topics.map((topic, i) => [topic, i]));

  await rm(outDir, { recursive: true, force: true });
  await mkdir(join(outDir, "company"), { recursive: true });
  const write = (name: string, data: unknown) =>
    writeFile(join(outDir, name), JSON.stringify(data));

  await write("catalog.json", {
    sources: {
      companies: { url: COMPANIES_REPO, commit: (await git(companiesDir, ["rev-parse", "--short", "HEAD"])).trim() },
      patterns: { url: PATTERNS_REPO, commit: (await git(patternsDir, ["rev-parse", "--short", "HEAD"])).trim() },
    },
    topics,
    // [slug, title, difficulty, topic numbers, pattern numbers]
    problems: slugs.map((slug) => {
      const p = problems.get(slug)!;
      return [slug, p.title, p.difficulty, [...p.topics].map((t) => topicIndex.get(t)!), [...p.patterns]];
    }),
  });

  const summaries = [];
  for (const company of companies) {
    const all = new Set(Object.values(company.periods).flat().map(([slug]) => slug));
    summaries.push({ id: company.id, name: company.name, problems: [...all].map((s) => index.get(s)!) });
    const periods = Object.fromEntries(
      Object.entries(company.periods).map(([period, entries]) => [
        period,
        entries.map(([slug, frequency]) => [index.get(slug)!, frequency]),
      ]),
    );
    await write(join("company", `${company.id}.json`), { name: company.name, periods });
  }
  await write("companies.json", summaries);

  await write("patterns.json", patterns);

  const links = patterns.reduce((sum, p) => sum + p.problems.length, 0);
  console.log(
    `${slugs.length} problems, ${companies.length} companies, ${patterns.length} patterns (${links} pattern links)`,
  );
}

await main();
