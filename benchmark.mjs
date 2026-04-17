import { execSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import lighthouse from 'lighthouse';
import perfConfig from 'lighthouse/core/config/perf-config.js';
import {
  screenEmulationMetrics,
  userAgents,
} from 'lighthouse/core/config/constants.js';
import { launch as launchChrome } from 'chrome-launcher';

const MOBILE_THROTTLING = {
  rttMs: 150,
  throughputKbps: 1600,
  cpuSlowdownMultiplier: 4,
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const TARGET_URL = 'http://localhost:3000';
const RESULTS_TSV = path.join(ROOT, 'results.tsv');

function runBuild() {
  execSync('npm run build', { cwd: ROOT, stdio: 'inherit' });
}

function startStaticServer() {
  const child = spawn('npx', ['serve', 'out', '-l', '3000'], {
    cwd: ROOT,
    detached: true,
    stdio: 'ignore',
  });
  return child;
}

function stopServer(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform !== 'win32') {
      process.kill(-child.pid, 'SIGTERM');
    } else {
      child.kill('SIGTERM');
    }
  } catch {
    try {
      child.kill('SIGTERM');
    } catch {
      /* ignore */
    }
  }
}

async function waitForServerReady(url, maxMs = 60_000) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2000) });
      if (res.ok || (res.status >= 400 && res.status < 500)) return;
    } catch {
      /* still starting */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server at ${url} did not become ready within ${maxMs}ms`);
}

async function runLighthouseAudit(url) {
  const chrome = await launchChrome({
    chromeFlags: ['--headless', '--no-sandbox', '--disable-gpu'],
  });
  try {
    const runnerResult = await lighthouse(
      url,
      {
        logLevel: 'error',
        output: 'json',
        port: chrome.port,
        formFactor: 'mobile',
        screenEmulation: {
          ...screenEmulationMetrics.mobile,
          mobile: true,
        },
        emulatedUserAgent: userAgents.mobile,
        throttlingMethod: 'devtools',
        throttling: MOBILE_THROTTLING,
      },
      perfConfig,
    );
    return runnerResult.lhr;
  } finally {
    await chrome.kill();
  }
}

function extractMetrics(lhr) {
  const raw = lhr.categories?.performance?.score;
  const performance =
    raw != null && !Number.isNaN(raw) ? Math.round(raw * 100) : null;
  const fcp = lhr.audits?.['first-contentful-paint']?.numericValue ?? null;
  const lcp = lhr.audits?.['largest-contentful-paint']?.numericValue ?? null;
  const tbt = lhr.audits?.['total-blocking-time']?.numericValue ?? null;
  return { performance, fcp, lcp, tbt };
}

function appendResultsTsv(metrics) {
  const header = 'timestamp\tperformance\tfcp\tlcp\ttbt\n';
  const ts = new Date().toISOString();
  const line = `${ts}\t${metrics.performance}\t${metrics.fcp}\t${metrics.lcp}\t${metrics.tbt}\n`;
  if (!existsSync(RESULTS_TSV)) {
    appendFileSync(RESULTS_TSV, header, 'utf8');
  }
  appendFileSync(RESULTS_TSV, line, 'utf8');
}

let serverProcess;

try {
  runBuild();
  serverProcess = startStaticServer();
  await waitForServerReady(TARGET_URL);
  await new Promise((r) => setTimeout(r, 500));

  const lhr = await runLighthouseAudit(TARGET_URL);
  const metrics = extractMetrics(lhr);
  appendResultsTsv(metrics);

  const output = {
    url: TARGET_URL,
    performance: metrics.performance,
    fcp: metrics.fcp,
    lcp: metrics.lcp,
    tbt: metrics.tbt,
    fetchedAt: new Date().toISOString(),
  };
  console.log(JSON.stringify(output, null, 2));
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  stopServer(serverProcess);
}
