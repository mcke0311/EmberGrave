import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../tools/release_socials.mjs', import.meta.url))
const project = 'appgprj_6aa420e20bfc8191b59e30227bca8a09'
const links = {
  kofi: 'https://ko-fi.com/post/Into-the-fog-S5Q62CHX2T',
  itch: 'https://embergravegame.itch.io/embergrave/devlog/1234567/into-the-fog',
  youtube: 'https://www.youtube.com/post/UgkxA-B_c'
}

function fixture(t) {
  const root = resolve(tmpdir())
  const cwd = mkdtempSync(join(root, 'embergrave-posts-'))
  t.after(() => {
    assert.equal(dirname(cwd), root)
    assert.match(basename(cwd), /^embergrave-posts-[\w-]+$/)
    rmSync(cwd, { recursive: true })
  })
  mkdirSync(join(cwd, 'tmp'))
  mkdirSync(join(cwd, 'docs'))
  const log = join(cwd, 'docs/release-posts.json')
  writeFileSync(log, '[]\n')
  const receipt = {
    git: { branch: 'main', commit: 'a'.repeat(40) },
    site: {
      version: 38, project_id: project, version_id: project + '~appgver_test',
      deployment_id: 'appgdep_test', url: 'https://embergravegame.com/', access: 'public',
      status: 'succeeded', domain: 'active', ssl: 'active', game: 'a'.repeat(40),
      content_hash: 'sha256:' + '1'.repeat(64), updated_at: '2026-01-01T10:00:00Z'
    },
    verification: { verifiedAt: '2026-01-01T10:05:00Z', tests: { live: true } }
  }
  function run(exit, ...args) {
    const version = String(receipt.site.version)
    writeFileSync(join(cwd, 'tmp', `embergrave-release-${version}.json`), JSON.stringify(receipt))
    const result = spawnSync(process.execPath, [script, version, ...args], { cwd, encoding: 'utf8' })
    if (result.error) throw result.error
    assert.equal(result.status, exit, result.stdout + result.stderr)
    return result.stdout + result.stderr
  }
  return { receipt, run, history: () => JSON.parse(readFileSync(log, 'utf8')) }
}

test('resumes missing channels and completes only after three distinct public posts', t => {
  const { run, history } = fixture(t)
  assert.match(run(0), /kofi, itch, youtube/)
  assert.deepEqual(history(), [])
  run(0, 'record', 'itch', links.itch)
  run(0, 'record', 'itch', links.itch)
  assert.match(run(1, 'check'), /Resume only kofi, youtube/)
  run(0, 'record', 'kofi', links.kofi)
  assert.match(run(1, 'check'), /Resume only youtube/)
  run(0, 'record', 'youtube', links.youtube)
  assert.doesNotMatch(run(0, 'check'), /pending/)
  assert.deepEqual(history().map(row => row.posts), [links])
})

test('rejects previews, failures, wrong projects, wrong commits and missing live verification', t => {
  const { run, receipt, history } = fixture(t)
  const { site, git, verification } = receipt
  for (const [target, key, value] of [
    [site, 'url', 'https://embergravegame.com.example.org'], [site, 'access', 'private'],
    [site, 'status', 'failed'], [site, 'domain', 'pending'], [site, 'ssl', 'pending'],
    [site, 'project_id', 'other'], [site, 'deployment_id', null], [site, 'version_id', 'preview'],
    [site, 'game', 'b'.repeat(40)], [git, 'branch', 'preview'], [site, 'content_hash', null],
    [verification, 'verifiedAt', '2026-01-01T09:55:00Z'], [verification, 'verifiedAt', undefined],
    [verification, 'verifiedAt', '2999-01-01T10:00:00Z'], [verification.tests, 'live', false],
    [verification.tests, 'live', 0], [verification.tests, 'live', { failed: true }]
  ]) {
    const previous = target[key]
    target[key] = value
    run(2, 'record', 'kofi', links.kofi)
    target[key] = previous
  }
  assert.deepEqual(history(), [])
})

test('refuses private, off-channel, video and tracking links and protects existing posts', t => {
  const { run, history } = fixture(t)
  for (const [channel, url] of [
    ['youtube', 'https://www.youtube.com/shorts/example'], ['kofi', 'https://ko-fi.com/embergrave'],
    ['kofi', links.kofi + '?tracking=1'], ['itch', links.itch.replace('embergravegame', 'someone')],
    ['itch', links.kofi], ['other', links.itch], ['__proto__', links.youtube]
  ]) run(2, 'record', channel, url)
  run(0, 'record', 'kofi', links.kofi)
  run(2, 'record', 'kofi', links.kofi + '2')
  assert.deepEqual(history().map(row => row.posts), [{ kofi: links.kofi }])
})

test('reuses a retried build and rejects stale versions, conflicts and recycled permalinks', t => {
  const { run, receipt, history } = fixture(t)
  receipt.verification.tests.live = 36
  run(0, 'record', 'itch', links.itch)
  receipt.site.version = 39
  assert.match(run(0), /Same build as v38/)
  run(0, 'record', 'youtube', links.youtube)
  assert.equal(history().length, 1)
  receipt.site.content_hash = 'sha256:' + '2'.repeat(64)
  assert.match(run(0), /Same build as v38/)
  receipt.git.commit = receipt.site.game = 'c'.repeat(40)
  receipt.site.version = 38
  run(2, 'check')
  receipt.site.version = 39
  run(2, 'record', 'itch', links.itch.replace('into-the-fog', 'changed-title'))
  assert.match(run(0), /git log --oneline a{40}\.\.c{40}/)
  assert.match(run(0, 'record', 'kofi', links.kofi), /git log --oneline a{40}\.\.c{40}/)
  receipt.site.version = 38
  run(2)
  assert.equal(history().length, 2)
})
