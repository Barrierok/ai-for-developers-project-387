import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const workflow = await readFile(".github/workflows/opencode.yml", "utf8");

const sourceStep = workflow
  .split("- name: Check PR source before model")[1]
  .split("- name: Check PR budget before model")[0];
const budgetStep = workflow
  .split("- name: Check PR budget before model")[1]
  .split("- name: Run OpenCode")[0];
const modelStep = workflow.split("- name: Run OpenCode")[1].split("- name: report")[0];

describe("fork-preflight в opencode.yml", () => {
  it("сравнивает head repo inline и не исполняет файлы из PR", () => {
    expect(sourceStep).toContain(
      'gh api "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER" --jq .head.repo.full_name',
    );
    expect(sourceStep).toContain('if [[ "$head_repo" != "$GITHUB_REPOSITORY" ]]; then');
    expect(sourceStep).toContain('echo "fork=true" >> "$GITHUB_OUTPUT"');
    expect(sourceStep).toContain('echo "fork=false" >> "$GITHUB_OUTPUT"');
    expect(sourceStep).not.toContain("scripts/pr-source.mjs");
  });

  it("выставляет untrusted_fork внутри ветки FORK=true", () => {
    const forkBranch = budgetStep.slice(
      budgetStep.indexOf('if [[ "$FORK" == "true" ]]; then'),
      budgetStep.indexOf('elif [[ "$attempt"'),
    );

    expect(budgetStep).toContain("FORK: ${{ steps.source.outputs.fork }}");
    expect(forkBranch).toContain("reason=untrusted_fork");
    expect(modelStep).toContain("steps.budget.outputs.reason == ''");
  });
});
