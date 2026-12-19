'use strict';

const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');

const PROFILE = 'green-escape';
const EXPECTED_REPOSITORY = 'arashrajabifar1-tech/sefineh_sabz';
const root = path.resolve(process.env.FORGE_TARGET_DIR || process.cwd());
const outputDir = path.resolve(process.env.FORGE_OUTPUT_DIR || path.join(process.cwd(), 'forge-orchestrator-output'));
const timeoutMs = 12 * 60 * 1000;

function safeRepo(value) {
  return String(value || '').trim().toLowerCase();
}
function verifyProfile(profile, repository, targetRoot) {
  if (profile !== PROFILE) throw new Error('Unsupported execution profile. Arbitrary project commands are not allowed.');
  if (safeRepo(repository) !== EXPECTED_REPOSITORY) throw new Error('The green-escape profile is restricted to ' + EXPECTED_REPOSITORY + '.');
  const required = ['index.html', 'qa/green-escape-smoke.cjs', 'AGENTS.md', '.github/workflows/green-escape-smoke.yml'];
  const missing = required.filter(p => !fs.existsSync(path.join(targetRoot, p)));
  if (missing.length) throw new Error('Project profile verification failed; missing: ' + missing.join(', '));
  return required;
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
    return {
      available: true,
      status: data.status || 'unknown',
      checks: data.checks || {},
      pageErrors: Array.isArray(data.pageErrors) ? data.pageErrors : [],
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
    '# Project Forge — Orchestrated QA Report',
    '',
    '- Project: ' + data.repository,
    '- Ref: ' + data.ref,
    '- Profile: ' + data.profile,
    '- Result: **' + data.status + '**',
    '- Generated: ' + data.generatedAt,
    '',
    '| Stage | Status | Summary |',
    '|---|---|---|',
    rows,
    '',
    '## Evidence',
    '',
    'The browser suite is the target repository QA script executed by this orchestrator in the isolated GitHub Actions runner.',
    'No source files were changed, and no deployment or release action was performed.',
    ''
  ].join('\n'));
  return { json, md };
}
function selfTest() {
  const os = require('node:os');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'forge-orchestrator-'));
  try {
    for (const p of ['index.html','qa/green-escape-smoke.cjs','AGENTS.md','.github/workflows/green-escape-smoke.yml']) {
      const file = path.join(temp,p); fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,'fixture');
    }
    const required = verifyProfile(PROFILE, EXPECTED_REPOSITORY, temp);
    if (required.length !== 4) throw new Error('Profile allowlist test failed.');
    let rejected = false;
    try { verifyProfile('arbitrary-shell', EXPECTED_REPOSITORY, temp); } catch { rejected = true; }
    if (!rejected) throw new Error('Arbitrary execution profile was accepted.');
    rejected = false;
    try { verifyProfile(PROFILE, 'attacker/repo', temp); } catch { rejected = true; }
    if (!rejected) throw new Error('Unexpected repository was accepted.');
    const evidence = readEvidence(temp);
    if (evidence.status !== 'missing') throw new Error('Missing evidence handling failed.');
    console.log('PASS: profile allowlist, repository binding, required-file validation and missing-evidence handling.');
  } finally { fs.rmSync(temp,{recursive:true,force:true}); }
}
function main() {
  if (process.argv.includes('--self-test')) return selfTest();
  const profile = String(process.env.FORGE_PROJECT_PROFILE || '');
  const repository = process.env.FORGE_REPOSITORY || '';
  const ref = process.env.FORGE_REF || 'unknown';
  const required = verifyProfile(profile, repository, root);
  const stages = {};
  stages.inventory = { status: 'passed', summary: required.length + ' required project/profile files verified.' };
  stages.browser = { status: 'running', summary: 'Running the approved mobile Chromium gameplay suite.' };
  let execution;
  try { execution = runBrowserSuite(root); }
  catch (error) { execution = { status: 1, signal: null, error: String(error.message || error), stdout: '', stderr: '' }; }
  const evidence = readEvidence(root);
  const passed = execution.status === 0 && evidence.available && evidence.status === 'PASS' &&
    evidence.pageErrors.length === 0 &&
    ['halloweenStage15','guideTheme','aircraft','airBrickBreaker'].every(key => Object.prototype.hasOwnProperty.call(evidence.checks,key));
  stages.browser = {
    status: passed ? 'passed' : 'failed',
    summary: passed ? 'Mobile Chromium gameplay, theme, animation and Stage 15 evidence verified.' : 'Browser suite failed or its required evidence was incomplete.',
    exitCode: execution.status,
    evidenceStatus: evidence.status,
    checks: Object.keys(evidence.checks || {}),
    pageErrors: evidence.pageErrors,
    error: evidence.error || execution.error
  };
  stages.integrity = {
    status: evidence.available && evidence.status === 'PASS' && !evidence.pageErrors.length ? 'passed' : 'failed',
    summary: 'Validated the machine-readable browser report and required gameplay checks.'
  };
  const data = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    repository,
    ref,
    profile,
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
