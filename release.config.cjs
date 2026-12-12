// konnectere:keep
// Librería MFE: semantic-release publica con scripts/publish-with-retry.mjs (reintento ante 409 de GitHub Packages).
// master = estable (latest), qa = next, develop = beta.
// `prepareCmd: pnpm build` reconstruye dist con la versión ya fijada en package.json (el manifest la incluye).
module.exports = {
  branches: [
    'master',
    { name: 'qa', prerelease: 'next', channel: 'next' },
    { name: 'develop', prerelease: 'beta', channel: 'beta' },
  ],
  plugins: [
    ['@semantic-release/commit-analyzer', { preset: 'conventionalcommits' }],
    ['@semantic-release/release-notes-generator', { preset: 'conventionalcommits' }],
    ['@semantic-release/changelog', { changelogFile: 'CHANGELOG.md' }],
    ['@semantic-release/npm', { npmPublish: false }],
    [
      '@semantic-release/exec',
      {
        prepareCmd: 'pnpm build',
        publishCmd: 'node scripts/publish-with-retry.mjs ${nextRelease.channel || "latest"}',
      },
    ],
    [
      '@semantic-release/git',
      {
        assets: ['CHANGELOG.md', 'package.json'],
        message: 'chore(release): ${nextRelease.version} [skip ci]',
      },
    ],
    '@semantic-release/github',
  ],
};
