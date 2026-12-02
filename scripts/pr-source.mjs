import { appendFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function isFork(headRepository, repository) {
  return headRepository.toLowerCase() !== repository.toLowerCase();
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isCli) {
  const repository = process.env.GITHUB_REPOSITORY;
  const headRepository = process.env.HEAD_REPOSITORY;

  if (!repository || !headRepository) {
    console.error("GITHUB_REPOSITORY and HEAD_REPOSITORY are required");
    process.exit(2);
  }

  const fork = isFork(headRepository, repository);
  console.warn(`head_repo=${headRepository} expected=${repository} fork=${fork}`);

  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `fork=${fork}\n`);
  }
}
