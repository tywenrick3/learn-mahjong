// deploy.sh against a pretend GitHub and a pretend Pi: nothing leaves this computer.
// Run from the project folder:  node test/deploy.test.js
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync, spawn } = require('child_process');
let failures = 0;
const assert = (ok, msg) => { if (!ok) failures++; console.log(ok ? 'ok:' : 'FAILED:', msg); };
const box = fs.mkdtempSync(path.join(os.tmpdir(), 'deploy-')), at = (...p) => path.join(box, ...p);
const env = { ...process.env, PATH: `${at('bin')}:${process.env.PATH}`, PI: at('pi'), LOG: at('log'), GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
for (const k of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE)$/.test(k)) delete env[k];
const sh = (cmd, cwd = at('work')) => { const r = spawnSync('sh', ['-c', cmd], { cwd, env, encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr }; };
const must = (cmd, cwd) => { const r = sh(cmd, cwd); if (r.code) throw Error(`${cmd}\n${r.out}`); };
const script = (name, body) => fs.writeFileSync(at('bin', name), `#!/bin/sh\n${body}\n`, { mode: 0o755 });

for (const d of ['bin', 'pi', 'work']) fs.mkdirSync(at(d));
// The Pi does the locking for real and only writes down everything else
script('ssh', `[ -z "$OFFLINE" ] || exit 255
echo "ssh $2" >> "$LOG"
case "$2" in *tablesense-publishing*) cd "$PI" && sh -c "$2";; esac`);
script('stat', 'for f; do :; done; [ -d "$f" ] && echo "2026-12-22 22:10:21.0"');
script('rsync', 'echo "rsync $*" >> "$LOG"; [ -z "$BREAK" ] || exit 1; case "$1" in -rcn) printf "%s" "$MIXED";; *) /bin/sleep "${SLOW:-0}";; esac');
script('curl', 'case "$*" in */api/me/*) printf "%s" "${SIGNIN:-200}"; exit;; esac; [ -n "$STALE" ] || echo "<script src=\\"js/a.js?v=$(git rev-parse --short HEAD)\\">"');
script('sleep', 'exit 0');
must('git init -q --bare origin.git', box);
fs.copyFileSync(path.join(__dirname, '..', 'deploy.sh'), at('work', 'deploy.sh'));
fs.writeFileSync(at('work', 'index.html'), 'one');
fs.writeFileSync(at('work', 'server.py'), '');
const as = 'git -c user.name=T -c user.email=t@example.com';
must(`git init -q -b main . && git remote add origin ../origin.git && git add . && ${as} commit -qm one && git push -q origin main`);

const locked = () => fs.existsSync(at('pi', '.tablesense-publishing'));
const run = (extra = '') => { fs.writeFileSync(at('log'), ''); const r = sh(`${extra} ./deploy.sh pi`); return { ...r, copied: fs.readFileSync(at('log'), 'utf8').includes('rsync') }; };
const refused = (r, why, msg) => assert(r.code !== 0 && !r.copied && r.out.includes('Not published') && r.out.includes(why) && !r.out.includes('Deployed'), `${msg} (${r.out.trim()})`);

(async () => {
  let r = run();
  assert(r.code === 0 && r.copied && r.out.includes('Deployed version') && !locked(), 'the latest main is published, and the lock is cleared');

  fs.writeFileSync(at('work', 'index.html'), 'two');
  refused(run(), 'uncommitted', 'changes that are not committed are refused');
  must(`${as} commit -qam two`);
  refused(run(), 'latest main is', 'a commit that was not pushed is refused');
  must('git push -q origin main');
  assert(run().code === 0, 'once pushed, it goes out');
  must('git reset -q --hard HEAD~1');
  refused(run(), 'latest main is', 'a copy that is behind main is refused');
  must('git reset -q --hard origin/main');
  fs.writeFileSync(at('work', 'notes.txt'), 'x');
  assert(run().code === 0, 'a stray file that is never published does not matter');
  assert(!locked(), 'no refusal leaves the lock behind');

  fs.mkdirSync(at('pi', '.tablesense-publishing'));
  refused(run(), '2026-12-22 22:10', 'a second publish is refused, and says since when');
  assert(locked(), 'and leaves the other one’s lock alone');
  fs.rmdirSync(at('pi', '.tablesense-publishing'));

  r = run('BREAK=1');
  assert(r.code !== 0 && !r.out.includes('Deployed') && !locked(), 'a publish that breaks half way says so and clears its lock');
  r = run('MIXED=hanafuda/js/draw.js');
  assert(r.code !== 0 && r.out.includes('hanafuda/js/draw.js') && !r.out.includes('Deployed') && !locked(), 'files on the Pi that are not the ones here are named');
  r = run('STALE=1');
  assert(r.code !== 0 && r.out.includes('not serving') && !r.out.includes('Deployed') && !locked(), 'a site that does not serve the new version is noticed');
  r = run('SIGNIN=503');
  assert(r.code !== 0 && r.out.includes('signing in does not work') && !r.out.includes('Deployed') && !locked(), 'a site where nobody can sign in is noticed');
  refused(run('OFFLINE=1'), 'could not reach', 'no answer from the Pi is not taken for a running publish');
  must('git remote set-url origin ../nowhere.git');
  refused(run(), 'could not ask GitHub', 'no answer from GitHub is refused');
  must('git remote set-url origin ../origin.git');
  assert(!locked(), 'the lock is clear again');

  // both at the same moment, the way it went wrong
  const both = await Promise.all([0, 1].map(() => new Promise(done => {
    const p = spawn('./deploy.sh', ['pi'], { cwd: at('work'), env: { ...env, SLOW: '.4' } }); let out = '';
    p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.on('close', code => done({ code, out }));
  })));
  assert(both.filter(b => b.code === 0).length === 1 && both.some(b => b.out.includes('another publish')) && !locked(), 'two at the same moment: one goes out, the other is refused');

  fs.rmSync(box, { recursive: true, force: true });
  console.log(failures ? `${failures} FAILED` : 'ALL TESTS PASSED');
  process.exit(failures ? 1 : 0);
})();
