import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { syncGitHubPagesDocs } from './docsGenerator.ts';

const execFileAsync = promisify(execFile);

const DEFAULT_REPO_URL = 'https://github.com/sdxdxa56-design/tiktok.git';
const DEFAULT_BRANCH = 'main';
const GITHUB_REPO_REGEX =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/;
const SAFE_BRANCH_REGEX = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,62}$/;

export interface GitHubConfigSummary {
  repoUrl: string;
  webRepoUrl: string;
  pagesUrl: string;
  termsUrl: string;
  privacyUrl: string;
  branch: string;
  tokenConfigured: boolean;
  gitInitialized: boolean;
  lastCommit: string | null;
}

export function resolveGitHubConfig(): {
  repoUrl: string;
  webRepoUrl: string;
  pagesUrl: string;
  branch: string;
} {
  const rawRepo = (process.env['GITHUB_REPO'] || DEFAULT_REPO_URL).trim();
  const match = rawRepo.match(GITHUB_REPO_REGEX);
  const owner = match?.[1] || 'sdxdxa56-design';
  const repoName = match?.[2] || 'tiktok';
  const webRepoUrl = `https://github.com/${owner}/${repoName}`;
  const repoUrl = `${webRepoUrl}.git`;
  const pagesUrl = `https://${owner.toLowerCase()}.github.io/${repoName}`;

  const rawBranch = (process.env['GITHUB_BRANCH'] || DEFAULT_BRANCH).trim();
  const branch =
    SAFE_BRANCH_REGEX.test(rawBranch) && !rawBranch.includes('..')
      ? rawBranch
      : DEFAULT_BRANCH;

  return { repoUrl, webRepoUrl, pagesUrl, branch };
}

async function runGit(args: string[]): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync('git', ['-c', `safe.directory=${process.cwd()}`, ...args], {
    cwd: process.cwd(),
    shell: false,
    timeout: 45000,
    maxBuffer: 1024 * 1024,
    env: {
      ...process.env,
      GIT_TERMINAL_PROMPT: '0',
    },
  });
}

function redactSecret(text: string, token: string): string {
  const basic = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  return text
    .split(token)
    .join('[REDACTED]')
    .split(basic)
    .join('[REDACTED]');
}

export async function getGitHubStatus(): Promise<GitHubConfigSummary> {
  const { repoUrl, webRepoUrl, pagesUrl, branch } = resolveGitHubConfig();
  const tokenConfigured = Boolean(process.env['GITHUB_TOKEN']?.trim());
  const gitInitialized = fs.existsSync(path.resolve(process.cwd(), '.git'));
  let lastCommit: string | null = null;

  if (gitInitialized) {
    try {
      const { stdout } = await runGit(['log', '-1', '--pretty=format:%h · %s (%cr)']);
      lastCommit = stdout.trim() || null;
    } catch {
      lastCommit = null;
    }
  }

  return {
    repoUrl,
    webRepoUrl,
    pagesUrl,
    termsUrl: `${pagesUrl}/terms/`,
    privacyUrl: `${pagesUrl}/privacy/`,
    branch,
    tokenConfigured,
    gitInitialized,
    lastCommit,
  };
}

export async function pushWorkspaceToGitHub(commitMessageInput?: string): Promise<{
  ok: true;
  commitHash: string;
  committedChanges: boolean;
  pagesUrl: string;
  repoUrl: string;
  branch: string;
  docsSynced: number;
}> {
  const token = process.env['GITHUB_TOKEN']?.trim();
  if (!token) {
    throw new Error(
      'لم يتم حفظ GITHUB_TOKEN في Settings > Secrets. أضف الرمز في الأسرار ثم أعد المحاولة.'
    );
  }

  const { repoUrl, webRepoUrl, pagesUrl, branch } = resolveGitHubConfig();

  const rawMsg = typeof commitMessageInput === 'string' ? commitMessageInput : '';
  const cleanMsg =
    rawMsg.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 120) ||
    'تحديث مشروع تيك فلو وصفحات GitHub Pages';

  // 1. Refresh static GitHub Pages docs/ folder before staging
  const syncedDocs = syncGitHubPagesDocs(pagesUrl, webRepoUrl);
  const basicCred = Buffer.from(`x-access-token:${token}`, 'utf8').toString('base64');
  const authHeaderConfig = `http.https://github.com/.extraheader=AUTHORIZATION: basic ${basicCred}`;

  try {
    // 2. Initialize repo & clean origin URL (never embedding token in .git/config)
    if (!fs.existsSync(path.resolve(process.cwd(), '.git'))) {
      await runGit(['init']);
    }
    await runGit(['branch', '-M', branch]);
    await runGit(['config', 'user.name', 'TikFlow Publisher']);
    await runGit(['config', 'user.email', 'publisher@tikflow.local']);

    try {
      await runGit(['remote', 'set-url', 'origin', repoUrl]);
    } catch {
      await runGit(['remote', 'add', 'origin', repoUrl]);
    }

    // 3. Stage all tracked & new non-ignored files
    await runGit(['add', '-A']);

    const statusOut = await runGit(['status', '--porcelain']);
    let committedChanges = false;
    if (statusOut.stdout.trim().length > 0) {
      await runGit(['commit', '-m', cleanMsg]);
      committedChanges = true;
    }

    // 4. Push securely using ephemeral HTTP Authorization header in process arguments (never saved to disk)
    try {
      await runGit(['-c', authHeaderConfig, 'push', '-u', 'origin', branch]);
    } catch (pushErr) {
      const msg = pushErr instanceof Error ? pushErr.message : '';
      if (msg.includes('non-fast-forward') || msg.includes('fetch first')) {
        await runGit(['-c', authHeaderConfig, 'fetch', 'origin', branch]);
        await runGit([
          'merge',
          `origin/${branch}`,
          '--allow-unrelated-histories',
          '-X',
          'ours',
          '--no-edit',
        ]);
        await runGit(['-c', authHeaderConfig, 'push', '-u', 'origin', branch]);
      } else {
        throw pushErr;
      }
    }

    const logRes = await runGit(['rev-parse', '--short', 'HEAD']);
    return {
      ok: true,
      commitHash: logRes.stdout.trim(),
      committedChanges,
      pagesUrl,
      repoUrl: webRepoUrl,
      branch,
      docsSynced: syncedDocs.length,
    };
  } catch (err) {
    const rawErr = err instanceof Error ? err.message : 'GitHub push failed';
    const safeErr = redactSecret(rawErr, token);
    throw new Error(safeErr);
  }
}
