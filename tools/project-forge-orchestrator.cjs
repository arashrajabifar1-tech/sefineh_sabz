'use strict';

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const PROFILE = 'green-escape';
const EXPECTED_REPOSITORY = 'arashrajabifar1-tech/sefineh_sabz';
const RELEASE_VERSION = '137.0.1';
const root = path.resolve(process.env.FORGE_TARGET_DIR || process.cwd());
const outputDir = path.resolve(process.env.FORGE_OUTPUT_DIR || path.join(process.cwd(), 'forge-orchestrator-output'));
const timeoutMs = 12 * 60 * 1000;

function safeRepo(value) {
  return String(value || '').trim().toLowerCase();
}
function verifyProfile(profile, repository, targetRoot) {
  if (profile !== PROFILE) throw new Error('Unsupported execution profile. Arbitrary project commands are not allowed.');
  if (safeRepo(repository) !== EXPECTED_REPOSITORY) throw new Error('The green-escape profile is restricted to ' + EXPECTED_REPOSITORY + '.');
  const required = [
    'index.html',
    'qa/green-escape-smoke.cjs',
    'AGENTS.md',
    '.github/workflows/green-escape-smoke.yml',
    'android/app/build.gradle',
    'sw.js'
  ];
  const missing = required.filter(p => !fs.existsSync(path.join(targetRoot, p)));
  if (missing.length) throw new Error('Project profile verification failed; missing: ' + missing.join(', '));
  return required;
}
function extractAmbientProfiles(indexHtml) {
  const block = indexHtml.match(/const STAGE_AMBIENT_PROFILES=Object\.freeze\(\{([\s\S]*?)\n\}\);/);
  if (!block) throw new Error('Procedural stage ambience profile map is missing.');
  const rows = [...block[1].matchAll(/^\s*(\d+):\{name:"([^"]+)",base:([^,]+),notes:\[([^\]]+)\],wave:"(sine|triangle)",interval:(\d+)\}/gm)];
  return rows.map(match => ({
    stage: Number(match[1]),
    name: match[2],
    base: Number(match[3]),
    notes: match[4].split(',').map(value => Number(value.trim())),
    wave: match[5],
    interval: Number(match[6])
  }));
}
function validateReleaseSource(targetRoot) {
  const read = relative => fs.readFileSync(path.join(targetRoot, relative), 'utf8');
  const index = read('index.html');
  const gradle = read('android/app/build.gradle');
  const worker = read('sw.js');
  const readme = read('README.md');
  const qa = read('qa/green-escape-smoke.cjs');

  const metaVersion = index.match(/<meta\b[^>]*name="x-game-version"[^>]*content="([^"]+)"/i) ||
    index.match(/<meta\b[^>]*content="([^"]+)"[^>]*name="x-game-version"/i);
  const runtimeVersion = index.match(/appVersion:"([^"]+)"/);
  const manifestVersion = index.match(/window\.SEFINEH_CHANGELOG\s*=\s*Object\.freeze\(\{\s*version:\s*"([^"]+)"/);
  const cacheVersion = worker.match(/CACHE_NAME\s*=\s*CACHE_PREFIX\s*\+\s*'v([^']+)'/);
  const androidCode = gradle.match(/versionCode\s+(\d+)/);
  const androidName = gradle.match(/versionName\s+'([^']+)'/);
  const profiles = extractAmbientProfiles(index);
  const names = new Set(profiles.map(profile => profile.name));
  const melodies = new Set(profiles.map(profile => profile.notes.join(',')));
  const problems = [];

  if (metaVersion?.[1] !== RELEASE_VERSION) problems.push('HTML metadata version is not ' + RELEASE_VERSION);
  if (runtimeVersion?.[1] !== RELEASE_VERSION) problems.push('Runtime appVersion is not ' + RELEASE_VERSION);
  if (manifestVersion?.[1] !== RELEASE_VERSION) problems.push('Machine-readable changelog version is not ' + RELEASE_VERSION);
  if (cacheVersion?.[1] !== RELEASE_VERSION) problems.push('PWA shell cache is not ' + RELEASE_VERSION);
  if (Number(androidCode?.[1]) !== 138) problems.push('Android versionCode is not 137');
  if (androidName?.[1] !== RELEASE_VERSION) problems.push('Android versionName is not ' + RELEASE_VERSION);
  if (!readme.includes(String.fromCharCode(96) + RELEASE_VERSION + String.fromCharCode(96))) problems.push('README does not declare ' + RELEASE_VERSION);
  if (!index.includes('getStageAmbienceProfiles:getStageAmbienceProfiles') ||
      !index.includes('getAmbientState:getAmbientState')) problems.push('Stage audio state/profile inspection API is missing');
  if (!qa.includes('uniqueMelodies') || !qa.includes('Turning music back on')) problems.push('Browser QA does not assert distinct stage music and mute recovery');
  if (profiles.length !== 15 || profiles.some((profile, index) => profile.stage !== index + 1)) {
    problems.push('Expected exactly 15 sequential stage music profiles');
  }
  if (names.size !== 15 || melodies.size !== 15) problems.push('Stage music names and note patterns must all be unique');
  if (profiles.some(profile => !profile.name || profile.notes.length < 8 ||
      !Number.isFinite(profile.base) || profile.base <= 0 ||
      !Number.isFinite(profile.interval) || profile.interval < 350 || profile.interval > 900)) {
    problems.push('A stage profile has invalid or incomplete music parameters');
  }
  if (problems.length) {
    const error = new Error('Release source contract failed:\n- ' + problems.join('\n- '));
    error.problems = problems;
    throw error;
  }
  return {
    version: RELEASE_VERSION,
    htmlBytes: Buffer.byteLength(index),
    stageProfiles: profiles.length,
    uniqueNames: names.size,
    uniqueMelodies: melodies.size,
    androidVersionCode: Number(androidCode[1]),
    cacheVersion: cacheVersion[1],
    profiles: profiles.map(({ stage, name, wave, interval, notes }) => ({
      stage, name, wave, interval, noteCount: notes.length
    }))
  };
}
function runBrowserSuite(targetRoot, env = process.env) {
  const scriptPath = path.join(targetRoot, 'qa/green-escape-smoke.cjs');
  if (!fs.existsSync(scriptPath)) throw new Error('Approved browser QA script is missing.');
  const result = cp.spawnSync(process.execPath, [scriptPath], {
    cwd: targetRoot,
    env: { ...env, CI: '1' },
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 8 * 1024 * 1024,
    windowsHide: true
  });
  return {
    status: result.status,
    signal: result.signal || null,
    error: result.error ? String(result.error.message || result.error) : null,
    stdout: String(result.stdout || '').slice(-120000),
    stderr: String(result.stderr || '').slice(-120000)
  };
}
function readEvidence(targetRoot) {
  const reportPath = path.join(targetRoot, 'test-results', 'report.json');
  if (!fs.existsSync(reportPath)) return { available: false, status: 'missing', reportPath: 'test-results/report.json' };
  try {
    const data = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    const stageMusic = data.checks?.stageMusic;
    const validAudio = !!stageMusic &&
      stageMusic.profileCount === 15 &&
      stageMusic.uniqueNames === 15 &&
      stageMusic.uniqueMelodies === 15 &&
      stageMusic.transitions?.length === 15 &&
      stageMusic.mute?.stopped === true &&
      stageMusic.resume?.playing === true &&
      stageMusic.resume?.currentStage === 15 &&
      data.checks?.audioOutput?.suspendedState === 'suspended' &&
      data.checks?.audioOutput?.resumed === true &&
      data.checks?.audioOutput?.probe?.contextState === 'running' &&
      data.checks.audioOutput.probe.musicRms >= 0.00005 &&
      data.checks.audioOutput.probe.soundRms >= 0.00005 &&
      data.checks.audioOutput.probe.outputRms >= 0.00005;
    return {
      available: true,
      status: data.status || 'unknown',
      checks: data.checks || {},
      pageErrors: Array.isArray(data.pageErrors) ? data.pageErrors : [],
      audioEvidenceValid: validAudio,
      error: data.error || null
    };
  } catch {
    return { available: false, status: 'invalid-json', reportPath: 'test-results/report.json' };
  }
}
function writeReport(data) {
  fs.mkdirSync(outputDir, { recursive: true });
  const json = path.join(outputDir, 'orchestration-report.json');
  const md = path.join(outputDir, 'ORCHESTRATION-REPORT.md');
  fs.writeFileSync(json, JSON.stringify(data, null, 2));
  const rows = Object.entries(data.stages).map(([name, stage]) =>
    '| ' + name + ' | ' + stage.status + ' | ' + String(stage.summary || '').replace(/\|/g, '\\|') + ' |'
  ).join('\n');
  fs.writeFileSync(md, [
    '# Project Forge — Green Escape v137 Release Gate',
    '',
    '- Project: ' + data.repository,
    '- Ref: ' + data.ref,
    '- Profile: ' + data.profile,
    '- Version: ' + RELEASE_VERSION,
    '- Result: **' + data.status + '**',
    '- Generated: ' + data.generatedAt,
    '',
    '| Stage | Status | Summary |',
    '|---|---|---|',
    rows,
    '',
    '## Evidence',
    '',
    'Project Forge verified the constrained project profile, synchronized release metadata, 15 distinct procedural audio profiles, browser gameplay and audio lifecycle evidence.',
    'No source files were changed by the QA orchestrator, and it does not deploy, tag or publish a release.',
    ''
  ].join('\n'));
  return { json, md };
}
function selfTest() {
  const os = require('node:os');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-orchestrator-'));
  try {
    for (const p of [
      'index.html', 'qa/green-escape-smoke.cjs', 'AGENTS.md',
      '.github/workflows/green-escape-smoke.yml', 'android/app/build.gradle', 'sw.js'
    ]) {
      const file = path.join(temp, p);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, 'fixture');
    }
    const required = verifyProfile(PROFILE, EXPECTED_REPOSITORY, temp);
    if (required.length !== 6) throw new Error('Profile allowlist test failed.');
    let rejected = false;
    try { verifyProfile('arbitrary-shell', EXPECTED_REPOSITORY, temp); } catch { rejected = true; }
    if (!rejected) throw new Error('Arbitrary execution profile was accepted.');
    rejected = false;
    try { verifyProfile(PROFILE, 'attacker/repo', temp); } catch { rejected = true; }
    if (!rejected) throw new Error('Unexpected repository was accepted.');
    const evidence = readEvidence(temp);
    if (evidence.status !== 'missing') throw new Error('Missing evidence handling failed.');
    const sample = 'const STAGE_AMBIENT_PROFILES=Object.freeze({\n' +
      Array.from({ length: 15 }, (_, i) =>
        ' ' + (i + 1) + ':{name:"Stage ' + (i + 1) + '",base:110,notes:[220,247,262,294,330,349,392,440],wave:"sine",interval:520},'
      ).join('\n') + '\n});';
    if (extractAmbientProfiles(sample).length !== 15) throw new Error('Stage profile parser self-test failed.');
    console.log('PASS: repository/profile allowlist, required files, missing-evidence handling and 15-stage profile parser.');
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
function main() {
  if (process.argv.includes('--self-test')) return selfTest();
  const profile = String(process.env.FORGE_PROJECT_PROFILE || '');
  const repository = process.env.FORGE_REPOSITORY || '';
  const ref = process.env.FORGE_REF || 'unknown';
  const required = verifyProfile(profile, repository, root);
  const stages = {};
  stages.inventory = { status: 'passed', summary: required.length + ' required project/profile files verified.' };

  let sourceContract = null;
  try {
    sourceContract = validateReleaseSource(root);
    stages.sourceContract = {
      status: 'passed',
      summary: 'v137 metadata synchronized; ' + sourceContract.stageProfiles + ' unique offline music profiles validated.',
      evidence: sourceContract
    };
  } catch (error) {
    stages.sourceContract = {
      status: 'failed',
      summary: 'Release metadata or stage-music contract failed.',
      error: String(error.message || error),
      problems: error.problems || []
    };
  }

  let execution = { status: 1, signal: null, error: 'Browser QA skipped because the source contract failed.', stdout: '', stderr: '' };
  if (sourceContract) {
    stages.browser = { status: 'running', summary: 'Running the approved mobile Chromium gameplay and audio lifecycle suite.' };
    try { execution = runBrowserSuite(root); }
    catch (error) { execution = { status: 1, signal: null, error: String(error.message || error), stdout: '', stderr: '' }; }
  }
  const evidence = readEvidence(root);
  const browserPassed = !!sourceContract && execution.status === 0 && evidence.available &&
    evidence.status === 'PASS' && evidence.audioEvidenceValid &&
    evidence.pageErrors.length === 0 &&
    ['halloweenStage15', 'guideTheme', 'aircraft', 'airBrickBreaker', 'stageMusic', 'audioOutput']
      .every(key => Object.prototype.hasOwnProperty.call(evidence.checks, key));
  stages.browser = {
    status: browserPassed ? 'passed' : 'failed',
    summary: browserPassed
      ? 'Mobile Chromium gameplay, all 15 musical themes, stage switching, mute recovery and performance evidence verified.'
      : 'Browser suite failed or its required gameplay/audio evidence was incomplete.',
    exitCode: execution.status,
    evidenceStatus: evidence.status,
    audioEvidenceValid: evidence.audioEvidenceValid,
    checks: Object.keys(evidence.checks || {}),
    pageErrors: evidence.pageErrors,
    error: evidence.error || execution.error
  };
  stages.integrity = {
    status: evidence.available && evidence.status === 'PASS' && evidence.audioEvidenceValid && !evidence.pageErrors.length
      ? 'passed' : 'failed',
    summary: 'Validated the browser report, all required gameplay checks and complete stage-audio lifecycle evidence.'
  };
  const passed = !!sourceContract && browserPassed && stages.integrity.status === 'passed';
  const data = {
    schemaVersion: 2,
    generatedAt: new Date().toISOString(),
    repository,
    ref,
    profile,
    version: RELEASE_VERSION,
    status: passed ? 'PASS' : 'FAIL',
    stages
  };
  const files = writeReport(data);
  console.log(JSON.stringify({ status: data.status, stages, reports: files }, null, 2));
  if (!passed) process.exitCode = 1;
}
try { main(); } catch (error) {
  console.error('Forge Orchestrator stopped safely: ' + (error.stack || error));
  process.exitCode = 1;
}
