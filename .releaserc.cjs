// Shared semantic-release config consumed by .github/workflows/release.yml.
// The workflow invokes semantic-release once per skill with SKILL=<dir-name>
// in env and the job's working-directory set to skills/<dir-name>;
// semantic-release-monorepo filters commit history to commits that touch
// that directory.

const skill = process.env.SKILL;
if (!skill) {
  throw new Error(".releaserc.cjs: SKILL env var is required");
}

module.exports = {
  extends: "semantic-release-monorepo",
  branches: ["main"],
  tagFormat: `${skill}-v\${version}`,
  plugins: [
    [
      "@semantic-release/commit-analyzer",
      { preset: "conventionalcommits" },
    ],
    [
      "@semantic-release/release-notes-generator",
      { preset: "conventionalcommits" },
    ],
    [
      "@semantic-release/exec",
      {
        prepareCmd:
          "yq --front-matter=process -i '.metadata.version = \"${nextRelease.version}\"' SKILL.md",
      },
    ],
    [
      "@semantic-release/git",
      {
        assets: ["SKILL.md"],
        message: `chore(release): ${skill}-v\${nextRelease.version} [skip ci]\n\n\${nextRelease.notes}`,
      },
    ],
    "@semantic-release/github",
  ],
};
