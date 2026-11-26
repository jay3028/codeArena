// Loads the files that `npm run data:import` builds, once each.

const cache = new Map();

function once(key, load) {
  if (!cache.has(key)) {
    cache.set(
      key,
      load().catch((error) => {
        cache.delete(key); // allow a retry
        throw error;
      }),
    );
  }
  return cache.get(key);
}

async function json(path) {
  let response;
  try {
    response = await fetch(path);
  } catch {
    throw new Error("Cannot reach the server. Is `npm run dev` running?");
  }
  if (response.status === 404) {
    throw new Error("Question data is missing. Run `npm run data:import`, then reload this page.");
  }
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  return response.json();
}

export const catalog = () =>
  once("catalog", async () => {
    const data = await json("/data/catalog.json");
    const problems = data.problems.map(([slug, title, difficulty, topics, patterns]) => ({
      slug,
      title,
      difficulty,
      topics: topics.map((i) => data.topics[i]),
      patterns,
      companies: 0, // filled in by companies()
    }));
    return { problems, bySlug: new Map(problems.map((p) => [p.slug, p])), sources: data.sources };
  });

export const companies = () =>
  once("companies", async () => {
    const [{ problems }, list] = await Promise.all([catalog(), json("/data/companies.json")]);
    return list.map((company) => {
      const own = company.problems.map((i) => problems[i]);
      for (const problem of own) problem.companies++;
      return { id: company.id, name: company.name, problems: own };
    });
  });

/** { name, periods: { all: [[problem, frequency]], d30: ..., } } */
export const company = (id) =>
  once(`company:${id}`, async () => {
    const [{ problems }, list] = await Promise.all([catalog(), companies()]);
    if (!list.some((c) => c.id === id)) throw new Error("There is no such company.");
    const data = await json(`/data/company/${id}.json`);
    const periods = {};
    for (const [period, entries] of Object.entries(data.periods)) {
      periods[period] = entries.map(([i, frequency]) => [problems[i], frequency]);
    }
    return { name: data.name, periods };
  });

export const patterns = () => once("patterns", () => json("/data/patterns.json"));

export const leetcodeUrl = (slug) => `https://leetcode.com/problems/${encodeURIComponent(slug)}/`;

/** Shown first where there is only room for a few companies. */
export const FEATURED = ["google", "amazon", "microsoft", "meta", "apple", "netflix", "uber", "adobe"];

/** The few problems this machine can judge itself. */
export const arenaProblems = () => once("arena", () => json("/problems"));
