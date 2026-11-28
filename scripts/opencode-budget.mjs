import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function countPrAttempts(runs, title, currentRunId, currentAttempt) {
  const matchingRuns = new Map();

  for (const run of runs) {
    if (run.display_title === title) {
      matchingRuns.set(run.id, Math.max(1, Number(run.run_attempt) || 1));
    }
  }

  if (currentRunId) {
    const recordedAttempt = matchingRuns.get(currentRunId) ?? 0;
    matchingRuns.set(currentRunId, Math.max(recordedAttempt, currentAttempt));
  }

  return [...matchingRuns.values()].reduce((total, attempt) => total + attempt, 0);
}

async function githubJson(path, token) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "User-Agent": "calendar-opencode-budget",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}: ${path}`);
  }

  return response.json();
}

async function listWorkflowRuns(repository, token) {
  const runs = [];
  let page = 1;

  while (true) {
    const data = await githubJson(
      `/repos/${repository}/actions/workflows/opencode.yml/runs?per_page=100&page=${page}`,
      token,
    );
    runs.push(...data.workflow_runs);

    if (data.workflow_runs.length < 100) {
      return runs;
    }

    page += 1;
  }
}

function writeOutputs(outputs) {
  const output = Object.entries(outputs)
    .map(([name, value]) => `${name}=${String(value)}`)
    .join("\n");
  appendFileSync(process.env.GITHUB_OUTPUT, `${output}\n`);
}

async function main() {
  const isPr = process.env.IS_PR === "true";
  const prNumber = process.env.PR_NUMBER;
  const limit = Number(process.env.PR_RUN_LIMIT ?? "3");
  const outputs = {
    allowed: false,
    attempt: 0,
    head_sha: process.env.HEAD_SHA,
    is_pr: isPr,
    limit,
    pr_number: prNumber,
    reason: "",
  };

  try {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new Error("PR_RUN_LIMIT must be a positive integer");
    }

    if (isPr) {
      const token = process.env.GH_TOKEN;
      const repository = process.env.GITHUB_REPOSITORY;
      const pull = await githubJson(`/repos/${repository}/pulls/${prNumber}`, token);
      outputs.head_sha = pull.head.sha;

      const runs = await listWorkflowRuns(repository, token);
      const currentRunId = Number(process.env.GITHUB_RUN_ID);
      const currentAttempt = Number(process.env.GITHUB_RUN_ATTEMPT) || 1;
      outputs.attempt = countPrAttempts(
        runs,
        `opencode PR #${prNumber}`,
        currentRunId,
        currentAttempt,
      );

      if (outputs.attempt > limit) {
        outputs.reason = "limit_exhausted";
      } else if (!process.env.KIMI_API_KEY) {
        outputs.reason = "infra";
      } else {
        outputs.allowed = true;
      }
    } else if (!process.env.KIMI_API_KEY) {
      outputs.reason = "infra";
    } else {
      outputs.allowed = true;
    }
  } catch (error) {
    outputs.allowed = false;
    outputs.reason = "infra";
    console.error(error instanceof Error ? error.message : error);
  }

  writeOutputs(outputs);
  console.warn(
    JSON.stringify({
      allowed: outputs.allowed,
      attempt: outputs.attempt,
      headSha: outputs.head_sha,
      isPr,
      limit,
      prNumber,
      reason: outputs.reason || null,
    }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
