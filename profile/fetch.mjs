import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, 'config.json');
const outDir = path.join(__dirname, 'data');
const outPath = path.join(outDir, 'github.json');

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const d of sorted) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run > longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  // Current streak (counting back from today or yesterday)
  let current = 0;
  let currentStart = null;
  let currentEnd = null;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].contributionCount === 0) {
    idx -= 1;
  }
  while (idx >= 0 && sorted[idx].contributionCount > 0) {
    if (current === 0) currentEnd = sorted[idx].date;
    currentStart = sorted[idx].date;
    current += 1;
    idx -= 1;
  }

  return {
    longest: { count: longest, start: longestStart, end: longestEnd },
    current: { count: current, start: currentStart, end: currentEnd },
  };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN set. Skipping live fetch (render.mjs will use sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(configPath, 'utf8'));
  const username = config.username;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards-fetcher',
    },
    body: JSON.stringify({
      query: GRAPHQL_QUERY,
      variables: { login: username },
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repoNodes = user.repositories?.nodes ?? [];
  const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);

  const langTotals = new Map();
  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node?.name;
      if (!name) continue;
      const prev = langTotals.get(name) || { name, color: edge.node?.color || '#39D353', size: 0 };
      prev.size += edge.size || 0;
      langTotals.set(name, prev);
    }
  }

  const totalBytes = [...langTotals.values()].reduce((s, l) => s + l.size, 0) || 1;
  const languages = [...langTotals.values()]
    .sort((a, b) => b.size - a.size)
    .map((l) => ({
      name: l.name,
      color: l.color,
      size: l.size,
      percent: Number(((l.size / totalBytes) * 100).toFixed(1)),
    }));

  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.map((w) =>
    w.contributionDays.map((d) => ({
      date: d.date,
      count: d.contributionCount,
      level:
        d.contributionLevel === 'FIRST_QUARTILE'
          ? 1
          : d.contributionLevel === 'SECOND_QUARTILE'
            ? 2
            : d.contributionLevel === 'THIRD_QUARTILE'
              ? 3
              : d.contributionLevel === 'FOURTH_QUARTILE'
                ? 4
                : 0,
    }))
  );

  const flatDays = calendar.weeks.flatMap((w) => w.contributionDays);
  const streaks = computeStreaks(flatDays);

  const payload = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    stats: {
      commits:
        (user.contributionsCollection.totalCommitContributions || 0) +
        (user.contributionsCollection.restrictedContributionsCount || 0),
      prs: user.pullRequests?.totalCount || 0,
      issues: user.issues?.totalCount || 0,
      stars: totalStars,
      repos: user.repositories?.totalCount || 0,
      followers: user.followers?.totalCount || 0,
    },
    languages,
    contributions: {
      total: calendar.totalContributions || 0,
      weeks,
      streaks,
    },
  };

  await fs.mkdir(outDir, { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(payload, null, 2));
  console.log(`Saved GitHub data for ${username} to profile/data/github.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
