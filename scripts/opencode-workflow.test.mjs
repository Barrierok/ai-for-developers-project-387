import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

const workflow = await readFile(".github/workflows/opencode.yml", "utf8");

describe("fork-preflight в opencode.yml", () => {
  it("сравнивает head repo inline и не исполняет файлы из PR", () => {
    expect(workflow).toContain(
      'gh api "repos/$GITHUB_REPOSITORY/pulls/$PR_NUMBER" --jq .head.repo.full_name',
    );
    expect(workflow).toContain('if [[ "$head_repo" != "$GITHUB_REPOSITORY" ]]; then');
    expect(workflow).not.toContain("scripts/pr-source.mjs");
  });

  it("передаёт fork в бюджет и блокирует модель причиной untrusted_fork", () => {
    expect(workflow).toContain("FORK: ${{ steps.source.outputs.fork }}");
    expect(workflow).toContain('if [[ "$FORK" == "true" ]]; then');
    expect(workflow).toContain("reason=untrusted_fork");
    expect(workflow).toContain("steps.budget.outputs.reason == ''");
  });
});
