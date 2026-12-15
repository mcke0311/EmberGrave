// Local checklist for a verified Sites release. Never logs in or sends posts.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'

const project = 'appgprj_6aa420e20bfc8191b59e30227bca8a09'
const log = 'docs/release-posts.json'
const channels = {
  kofi: /^https:\/\/ko-fi\.com\/post\/[A-Za-z0-9-]+-([A-Z0-9]+)$/,
  itch: /^https:\/\/embergravegame\.itch\.io\/embergrave\/devlog\/(\d+)(?:\/[a-z0-9-]+)?$/,
  youtube: /^https:\/\/www\.youtube\.com\/post\/(Ug[\w-]+)$/
}
const usage = 'npm run release:socials -- VERSION [check | record kofi|itch|youtube PUBLIC_POST_URL]'
const read = path => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''))

function verifiedRelease(version) {
  const { git, site, verification } = read(`tmp/embergrave-release-${version}.json`)
  if (site?.version !== version || site.project_id !== project ||
      !/^https:\/\/embergravegame\.com\/?$/.test(site.url) || site.access !== 'public' ||
      site.status !== 'succeeded' || site.domain !== 'active' || site.ssl !== 'active' ||
      !site.deployment_id || !site.version_id?.startsWith(project + '~appgver_')) {
    throw Error('Expected a successful public deployment of this version on embergravegame.com.')
  }
  if (git?.branch !== 'main' || !/^[a-f0-9]{40}$/.test(git.commit) || git.commit !== site.game ||
      !/^sha256:[a-f0-9]{64}$/.test(site.content_hash)) {
    throw Error('Check the deployed game commit and content hash against the main release.')
  }
  const verified = Date.parse(verification?.verifiedAt)
  const live = verification?.tests?.live
  if (!(verified >= Date.parse(site.updated_at) && verified <= Date.now()) ||
      !(live === true || (Number.isSafeInteger(live) && live > 0))) {
    throw Error('Verify this build on the live domain after deployment and record the passing check.')
  }
  return { version, commit: git.commit, contentHash: site.content_hash, posts: {} }
}

function postId(channel, url) {
  const match = Object.hasOwn(channels, channel) && channels[channel].exec(url)
  if (!match) throw Error('Use the canonical public post URL for kofi, itch or youtube, without tracking parameters.')
  return channel + '/' + match[1]
}

function main([versionText, action = 'status', ...args]) {
  if (versionText === '--help') return console.log(usage)
  if (!/^[1-9]\d*$/.test(versionText) || !Number.isSafeInteger(Number(versionText)) ||
      !['status', 'check', 'record'].includes(action) || args.length !== (action === 'record' ? 2 : 0)) {
    throw Error(usage)
  }
  const release = verifiedRelease(Number(versionText))
  const history = read(log)
  const latest = history.at(-1)
  if (latest && (release.version < latest.version ||
      (release.version === latest.version &&
       (release.contentHash !== latest.contentHash || release.commit !== latest.commit)))) {
    throw Error('Older or conflicting release. Recheck the live version before announcing anything.')
  }
  // A hosting retry can repackage the same commit or reuse the same files.
  const repeated = latest && (latest.contentHash === release.contentHash || latest.commit === release.commit)
  const entry = repeated ? latest : release
  const previous = repeated ? history.at(-2) : latest
  if (repeated && release.version !== entry.version) {
    console.log(`Same build as v${entry.version}. Reuse its announcements.`)
  }
  const ids = new Set(history.flatMap(item =>
    Object.entries(item.posts).map(([channel, url]) => postId(channel, url))))
  if (action === 'record') {
    const [channel, url] = args
    const id = postId(channel, url)
    const existing = entry.posts[channel]
    if (existing && postId(channel, existing) !== id) throw Error('This channel already has a post for this build.')
    if (!existing) {
      if (ids.has(id)) throw Error('This post belongs to a different release.')
      entry.posts[channel] = url
      if (!repeated) history.push(entry)
      const temp = log + '.tmp'
      writeFileSync(temp, JSON.stringify(history, null, 2) + '\n', { flag: 'wx' })
      renameSync(temp, log)
    }
  }
  console.log(`Embergrave v${release.version} · ${release.commit.slice(0, 7)} · https://embergravegame.com/`)
  if (previous && [previous, entry].every(row => /^[a-f0-9]{40}$/.test(row.commit))) {
    console.log(`Review game changes with git log --oneline ${previous.commit}..${entry.commit}`)
  }
  const pending = []
  for (const channel of Object.keys(channels)) {
    if (!entry.posts[channel]) pending.push(channel)
    console.log(`${channel}  ${entry.posts[channel] ?? 'pending'}`)
  }
  if (pending.length) {
    console.log('Check the public feeds first. Resume only ' + pending.join(', ') + '. See docs/RELEASE_POSTS.md.')
    if (action === 'check') process.exitCode = 1
  }
}

try {
  main(process.argv.slice(2))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
