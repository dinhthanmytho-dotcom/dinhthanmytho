import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';

const DEFAULT_FIREBASE_CONFIG = {
  projectId: 'gen-lang-client-0836046342',
  firestoreDatabaseId: 'ai-studio-remixnhthnmthdis-4619d76c-48ae-4c8f-a57d-36426e5ed8d3',
  apiKey: '',
};

function loadFirebaseConfig(): { projectId: string; firestoreDatabaseId: string; apiKey: string } {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', 'firebase-applet-config.json'),
  ];
  for (const cfgPath of candidates) {
    try {
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Partial<typeof DEFAULT_FIREBASE_CONFIG>;
        return {
          projectId: (process.env['FIREBASE_PROJECT_ID'] || parsed.projectId || DEFAULT_FIREBASE_CONFIG.projectId).trim(),
          firestoreDatabaseId: (
            process.env['FIRESTORE_DATABASE_ID'] ||
            parsed.firestoreDatabaseId ||
            DEFAULT_FIREBASE_CONFIG.firestoreDatabaseId
          ).trim(),
          apiKey: (process.env['FIREBASE_API_KEY'] || parsed.apiKey || '').trim(),
        };
      }
    } catch {
      // fall through to next candidate
    }
  }
  return {
    projectId: (process.env['FIREBASE_PROJECT_ID'] || DEFAULT_FIREBASE_CONFIG.projectId).trim(),
    firestoreDatabaseId: (
      process.env['FIRESTORE_DATABASE_ID'] || DEFAULT_FIREBASE_CONFIG.firestoreDatabaseId
    ).trim(),
    apiKey: (process.env['FIREBASE_API_KEY'] || '').trim(),
  };
}

const ROOT_ADMIN_EMAIL = 'dinhthanmytho@gmail.com';
const MAX_GITHUB_PUBLIC_BYTES = 5 * 1024 * 1024;

interface VerifiedUser {
  uid: string;
  email: string;
  email_verified: boolean;
}

interface StaffAuthRequest extends Request {
  user?: VerifiedUser;
  idToken?: string;
  staffRole?: string;
}

const FORBIDDEN_PUBLIC_SEGMENTS = new Set([
  'internal',
  'private',
  'pending',
  'archive',
  'draft',
  'drafts',
  'backup',
  'backups',
  'logs',
  'activity_logs',
  'backup_logs',
]);

const GITHUB_ALLOWED_STATIC_EXTS: Record<string, { mimes: string[]; maxBytes: number }> = {
  '.jpg': { mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: MAX_GITHUB_PUBLIC_BYTES },
  '.jpeg': { mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: MAX_GITHUB_PUBLIC_BYTES },
  '.png': { mimes: ['image/png'], maxBytes: MAX_GITHUB_PUBLIC_BYTES },
  '.webp': { mimes: ['image/webp'], maxBytes: MAX_GITHUB_PUBLIC_BYTES },
  '.pdf': { mimes: ['application/pdf'], maxBytes: MAX_GITHUB_PUBLIC_BYTES },
};

const githubPublishMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_GITHUB_PUBLIC_BYTES,
    files: 1,
  },
});

function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal') ||
    lower === 'metadata.google.internal'
  ) {
    return true;
  }
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
  }
  if (lower.includes(':') && (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd'))) {
    return true;
  }
  return false;
}

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.hostname.endsWith('youtube.com')) {
      if (u.pathname === '/watch') {
        const id = u.searchParams.get('v') || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      const parts = u.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function hasValidStaticMagicBytes(buf: Buffer, ext: string): boolean {
  if (ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === '.png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (ext === '.webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (ext === '.pdf') {
    return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

function isSafeGitHubPublicPath(rawPath: string): { ok: boolean; reason?: string } {
  if (!rawPath || typeof rawPath !== 'string' || rawPath.length > 260) {
    return { ok: false, reason: 'Đường dẫn đích trên GitHub không hợp lệ.' };
  }
  if (rawPath.startsWith('/') || rawPath.endsWith('/') || rawPath.includes('\\') || rawPath.includes('..') || rawPath.includes('//')) {
    return { ok: false, reason: 'Đường dẫn đích chứa ký tự điều hướng không an toàn.' };
  }
  if (!/^[a-zA-Z0-9/_.-]+$/.test(rawPath)) {
    return { ok: false, reason: 'Đường dẫn đích chỉ chấp nhận ký tự ASCII không dấu, số, _, -, . và /.' };
  }
  for (const seg of rawPath.split('/')) {
    if (!seg || seg === '.' || seg === '..' || seg.startsWith('.')) {
      return { ok: false, reason: `Thành phần đường dẫn không hợp lệ: "${seg}".` };
    }
    if (FORBIDDEN_PUBLIC_SEGMENTS.has(seg.toLowerCase())) {
      return { ok: false, reason: `Từ chối đường dẫn chứa vùng nội bộ/nhạy cảm ("${seg}") trên kho công khai.` };
    }
  }
  return { ok: true };
}

function getGitHubPagesConfig() {
  const token = (process.env['GITHUB_TOKEN'] || '').trim();
  const owner = (process.env['GITHUB_OWNER'] || '').trim();
  const repo = (process.env['GITHUB_REPO'] || '').trim();
  const branch = (process.env['GITHUB_BRANCH'] || 'main').trim() || 'main';
  const rawBaseUrl = (process.env['GITHUB_PAGES_BASE_URL'] || '').trim();

  const missingConfig: string[] = [];
  if (!token) missingConfig.push('GITHUB_TOKEN');
  if (!owner) missingConfig.push('GITHUB_OWNER');
  if (!repo) missingConfig.push('GITHUB_REPO');

  const safeOwnerRepo = /^[a-zA-Z0-9._-]+$/;
  const safeBranch = /^[a-zA-Z0-9._/-]+$/;
  if (owner && !safeOwnerRepo.test(owner)) missingConfig.push('GITHUB_OWNER (invalid format)');
  if (repo && !safeOwnerRepo.test(repo)) missingConfig.push('GITHUB_REPO (invalid format)');
  if (!safeBranch.test(branch) || branch.includes('..')) missingConfig.push('GITHUB_BRANCH (invalid format)');

  let pagesBaseUrl = '';
  if (rawBaseUrl) {
    try {
      const parsed = new URL(rawBaseUrl);
      if (parsed.protocol === 'https:' && !isBlockedHost(parsed.hostname)) {
        pagesBaseUrl = rawBaseUrl.replace(/\/$/, '');
      } else {
        missingConfig.push('GITHUB_PAGES_BASE_URL (must be public https URL)');
      }
    } catch {
      missingConfig.push('GITHUB_PAGES_BASE_URL (invalid URL)');
    }
  } else if (owner && repo && safeOwnerRepo.test(owner) && safeOwnerRepo.test(repo)) {
    pagesBaseUrl =
      repo.toLowerCase() === `${owner.toLowerCase()}.github.io`
        ? `https://${owner}.github.io`
        : `https://${owner}.github.io/${repo}`;
  }

  return {
    ready: missingConfig.length === 0 && Boolean(pagesBaseUrl),
    missingConfig,
    token,
    owner,
    repo,
    branch,
    pagesBaseUrl,
  };
}

function buildGitHubContentsUrl(owner: string, repo: string, targetPath: string): string {
  const encodedPath = targetPath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`;
}

function isAllowedGitHubVerifyUrl(parsed: URL, cfg: ReturnType<typeof getGitHubPagesConfig>): boolean {
  if (parsed.protocol !== 'https:' || isBlockedHost(parsed.hostname)) return false;
  const normalized = parsed.toString();
  if (cfg.pagesBaseUrl && normalized.startsWith(`${cfg.pagesBaseUrl.replace(/\/$/, '')}/`)) {
    return true;
  }
  if (cfg.owner && cfg.repo) {
    const ghPagesPrefix =
      cfg.repo.toLowerCase() === `${cfg.owner.toLowerCase()}.github.io`
        ? `https://${cfg.owner.toLowerCase()}.github.io/`
        : `https://${cfg.owner.toLowerCase()}.github.io/${cfg.repo.toLowerCase()}/`;
    const lowerUrl = normalized.toLowerCase();
    if (lowerUrl.startsWith(ghPagesPrefix)) return true;
    if (lowerUrl.startsWith(`https://cdn.jsdelivr.net/gh/${cfg.owner.toLowerCase()}/${cfg.repo.toLowerCase()}@`)) return true;
  }
  return false;
}

/**
 * Verifies a Firebase ID token via Google Identity Toolkit REST API.
 * Works identically on Node 18/20/22+ without firebase-admin bundling issues on Vercel.
 */
async function verifyFirebaseIdToken(idToken: string, apiKey: string): Promise<VerifiedUser | null> {
  if (!apiKey) return null;
  try {
    const resp = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        disabled?: boolean;
      }>;
    };
    const u = data.users?.[0];
    if (!u || !u.localId || u.disabled) return null;
    return {
      uid: u.localId,
      email: u.email || '',
      email_verified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

async function fetchCallerStaffRole(
  uid: string,
  email: string,
  idToken: string,
  cfg: { projectId: string; firestoreDatabaseId: string },
): Promise<{ active: boolean; role: string }> {
  if (email === ROOT_ADMIN_EMAIL) {
    return { active: true, role: 'super_admin' };
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents/staff_accounts/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) return { active: false, role: 'none' };
    const docData = (await resp.json()) as {
      fields?: {
        role?: { stringValue?: string };
        status?: { stringValue?: string };
      };
    };
    const status = docData.fields?.status?.stringValue || 'locked';
    const role = docData.fields?.role?.stringValue || 'none';
    return { active: status === 'active', role };
  } catch {
    return { active: false, role: 'none' };
  }
}

async function requireStaffAuth(req: StaffAuthRequest, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Vui lòng đăng nhập để thực hiện thao tác này.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Phiên đăng nhập không hợp lệ.' });
    return;
  }
  const fbCfg = loadFirebaseConfig();
  if (!fbCfg.apiKey) {
    res.status(503).json({ error: 'Thiếu cấu hình xác thực Firebase trên máy chủ.' });
    return;
  }
  const decoded = await verifyFirebaseIdToken(token, fbCfg.apiKey);
  if (!decoded) {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
    return;
  }
  if (!decoded.email_verified) {
    res.status(403).json({ error: 'Tài khoản cần xác minh email trước khi truy cập.' });
    return;
  }
  const staff = await fetchCallerStaffRole(decoded.uid, decoded.email, token, fbCfg);
  if (!staff.active) {
    res.status(403).json({ error: 'Bạn chưa được cấp quyền hoặc tài khoản đang bị khóa.' });
    return;
  }
  req.user = decoded;
  req.idToken = token;
  req.staffRole = staff.role;
  next();
}

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const gh = getGitHubPagesConfig();
  const fb = loadFirebaseConfig();
  res.json({
    ok: true,
    runtime: 'vercel-serverless',
    githubPagesReady: gh.ready,
    firebaseConfigReady: Boolean(fb.projectId && fb.firestoreDatabaseId && fb.apiKey),
  });
});

app.get('/api/storage/status', requireStaffAuth, (_req: StaffAuthRequest, res: Response) => {
  const cfg = getGitHubPagesConfig();
  res.json({
    mode: 'hybrid_zero_cost',
    githubPages: {
      ready: cfg.ready,
      missingConfig: cfg.missingConfig,
      branch: cfg.branch,
      pagesBaseUrl: cfg.pagesBaseUrl || undefined,
    },
    googleDrive: {
      scope: 'https://www.googleapis.com/auth/drive.file',
      tokenLocation: 'client_memory_only',
      detail: 'Phiên Google Drive được xác thực trực tiếp trên trình duyệt và chỉ giữ trong RAM.',
    },
    youtubeEmbed: {
      ready: true,
      detail: 'Nhúng video qua youtube-nocookie.com/embed/.',
    },
    checkedAtIso: new Date().toISOString(),
  });
});

app.get('/api/storage/github/status', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
  if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
    res.status(403).json({ error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới được phép kiểm tra cấu hình GitHub Pages.' });
    return;
  }
  const cfg = getGitHubPagesConfig();
  const nowIso = new Date().toISOString();
  if (!cfg.ready) {
    res.json({
      ready: false,
      label: 'GitHub Pages (Hiển thị công khai)',
      detail: `Chưa cấu hình đầy đủ biến môi trường trên Vercel cho GitHub Pages (thiếu: ${cfg.missingConfig.join(', ')}).`,
      missingConfig: cfg.missingConfig,
      owner: cfg.owner || undefined,
      repo: cfg.repo || undefined,
      branch: cfg.branch,
      pagesBaseUrl: cfg.pagesBaseUrl || undefined,
      checkedAtIso: nowIso,
    });
    return;
  }
  const ghHeaders = {
    Authorization: `Bearer ${cfg.token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'DinhThanMyTho-HeritagePortal',
  };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const repoUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
    const branchUrl = `${repoUrl}/branches/${encodeURIComponent(cfg.branch)}`;
    const [repoResp, branchResp] = await Promise.all([
      fetch(repoUrl, { method: 'GET', headers: ghHeaders, signal: controller.signal }),
      fetch(branchUrl, { method: 'GET', headers: ghHeaders, signal: controller.signal }),
    ]);
    clearTimeout(timer);
    if (!repoResp.ok) {
      res.json({
        ready: false,
        label: 'GitHub Pages (Hiển thị công khai)',
        detail: `Không thể xác minh kho GitHub qua API (HTTP ${repoResp.status}). Vui lòng kiểm tra biến môi trường Vercel.`,
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch,
        pagesBaseUrl: cfg.pagesBaseUrl,
        checkedAtIso: nowIso,
      });
      return;
    }
    const repoData = (await repoResp.json()) as {
      private?: boolean;
      has_pages?: boolean;
      archived?: boolean;
      permissions?: { push?: boolean };
    };
    const issues: string[] = [];
    if (repoData.private) issues.push('kho đang ở chế độ private (GitHub Pages miễn phí cần public)');
    if (repoData.archived) issues.push('kho đang bị khóa lưu trữ (archived)');
    if (!repoData.has_pages) issues.push('GitHub Pages chưa được bật trên kho');
    if (!branchResp.ok) issues.push(`nhánh "${cfg.branch}" không tồn tại (HTTP ${branchResp.status})`);
    if (repoData.permissions && repoData.permissions.push === false) {
      issues.push('token chưa có quyền ghi Contents (Read and write)');
    }
    const isReady = issues.length === 0;
    res.json({
      ready: isReady,
      label: 'GitHub Pages (Hiển thị công khai)',
      detail: isReady
        ? `Sẵn sàng: ${cfg.owner}/${cfg.repo} (public, nhánh ${cfg.branch}, Pages đã bật, URL gốc: ${cfg.pagesBaseUrl}).`
        : `Chưa sẵn sàng cho ${cfg.owner}/${cfg.repo}: ${issues.join('; ')}.`,
      missingConfig: isReady ? [] : issues,
      owner: cfg.owner,
      repo: cfg.repo,
      branch: cfg.branch,
      pagesBaseUrl: cfg.pagesBaseUrl,
      checkedAtIso: nowIso,
    });
  } catch {
    res.json({
      ready: false,
      label: 'GitHub Pages (Hiển thị công khai)',
      detail: 'Lỗi mạng hoặc quá thời gian khi xác minh GitHub API.',
      owner: cfg.owner,
      repo: cfg.repo,
      branch: cfg.branch,
      pagesBaseUrl: cfg.pagesBaseUrl,
      checkedAtIso: nowIso,
    });
  }
});

app.post('/api/storage/github/publish', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
  if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
    res.status(403).json({ ok: false, error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới có quyền xuất bản tệp lên GitHub Pages.' });
    return;
  }
  const cfg = getGitHubPagesConfig();
  if (!cfg.ready) {
    res.status(503).json({
      ok: false,
      error: `GitHub Pages chưa được cấu hình trên Vercel (thiếu: ${cfg.missingConfig.join(', ')}).`,
      missingConfig: cfg.missingConfig,
    });
    return;
  }

  githubPublishMemory.single('file')(req, res, async (multerErr: unknown) => {
    if (multerErr) {
      const msg =
        multerErr instanceof multer.MulterError && multerErr.code === 'LIMIT_FILE_SIZE'
          ? 'Dung lượng tệp vượt quá giới hạn cho phép.'
          : 'Không thể đọc tệp tải lên trên bộ nhớ máy chủ.';
      res.status(400).json({ ok: false, error: msg });
      return;
    }
    const file = req.file;
    if (!file || !file.buffer || file.size <= 0) {
      res.status(400).json({ ok: false, error: 'Không tìm thấy nội dung tệp cần xuất bản.' });
      return;
    }
    const visibility = String(req.body?.visibility || '').trim();
    const assetRole = String(req.body?.assetRole || '').trim();
    const isApprovedForPublish = String(req.body?.isApprovedForPublish || '').trim() === 'true';
    const targetPath = String(req.body?.targetPath || '').trim();
    const expectedSha256 = String(req.body?.expectedSha256 || '').trim().toLowerCase();

    if (visibility !== 'public') {
      res.status(403).json({ ok: false, error: 'Chỉ xuất bản công khai khi visibility = "public".' });
      return;
    }
    if (!isApprovedForPublish) {
      res.status(403).json({ ok: false, error: 'Từ chối xuất bản: bản ghi chưa được phê duyệt.' });
      return;
    }
    if (assetRole !== 'public_display' && assetRole !== 'thumbnail') {
      res.status(403).json({ ok: false, error: 'Chỉ tệp hiển thị công khai hoặc ảnh thu nhỏ mới được đưa lên GitHub Pages.' });
      return;
    }
    const pathCheck = isSafeGitHubPublicPath(targetPath);
    if (!pathCheck.ok) {
      res.status(400).json({ ok: false, error: pathCheck.reason });
      return;
    }
    const ext = path.extname(targetPath).toLowerCase();
    const rule = GITHUB_ALLOWED_STATIC_EXTS[ext];
    if (!rule) {
      res.status(400).json({ ok: false, error: 'Chỉ hỗ trợ .jpg, .jpeg, .png, .webp, .pdf.' });
      return;
    }
    const mime = (file.mimetype || '').toLowerCase();
    if (!rule.mimes.includes(mime)) {
      res.status(400).json({ ok: false, error: `MIME type không khớp phần mở rộng ${ext}.` });
      return;
    }
    if (file.size > rule.maxBytes) {
      res.status(400).json({ ok: false, error: 'Dung lượng tệp vượt quá giới hạn cho phép.' });
      return;
    }
    if (!hasValidStaticMagicBytes(file.buffer, ext)) {
      res.status(400).json({ ok: false, error: `Chữ ký nhị phân không khớp định dạng ${ext}.` });
      return;
    }

    const actualSha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
    if (expectedSha256 && expectedSha256 !== actualSha256) {
      res.status(422).json({ ok: false, error: 'Mã SHA-256 không khớp với tệp gốc.' });
      return;
    }

    const ghHeaders = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'DinhThanMyTho-HeritagePortal',
    };
    const contentsUrl = buildGitHubContentsUrl(cfg.owner, cfg.repo, targetPath);

    try {
      const existsResp = await fetch(`${contentsUrl}?ref=${encodeURIComponent(cfg.branch)}`, {
        method: 'GET',
        headers: ghHeaders,
      });
      if (existsResp.ok) {
        res.status(409).json({ ok: false, error: `Tệp "${targetPath}" đã tồn tại trên kho GitHub.` });
        return;
      }
      if (existsResp.status !== 404) {
        res.status(502).json({ ok: false, error: `Không thể kiểm tra kho GitHub trước khi xuất bản (HTTP ${existsResp.status}).` });
        return;
      }
      const putResp = await fetch(contentsUrl, {
        method: 'PUT',
        headers: { ...ghHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `publish(public): ${path.basename(targetPath)} [sha256:${actualSha256.slice(0, 12)}]`,
          content: file.buffer.toString('base64'),
          branch: cfg.branch,
        }),
      });
      if (!putResp.ok) {
        res.status(502).json({ ok: false, error: `GitHub API từ chối lưu tệp (HTTP ${putResp.status}).` });
        return;
      }
      const putData = (await putResp.json()) as {
        content?: { path?: string; sha?: string };
        commit?: { sha?: string };
      };
      const committedPath = putData.content?.path || targetPath;
      res.json({
        ok: true,
        storagePath: committedPath,
        commitSha: putData.commit?.sha || '',
        blobSha: putData.content?.sha || '',
        publicUrl: `${cfg.pagesBaseUrl.replace(/\/$/, '')}/${committedPath}`,
        sizeBytes: file.buffer.length,
        sha256: actualSha256,
        mimeType: mime,
      });
    } catch {
      res.status(502).json({ ok: false, error: 'Không thể kết nối GitHub API để xuất bản tệp công khai.' });
    }
  });
});

app.post('/api/storage/github/verify', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
  if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
    res.status(403).json({ ok: false, error: 'Bạn không có quyền xác minh URL GitHub Pages.' });
    return;
  }
  const cfg = getGitHubPagesConfig();
  if (!cfg.ready) {
    res.status(503).json({ ok: false, detail: `Chưa cấu hình đầy đủ GitHub Pages (thiếu: ${cfg.missingConfig.join(', ')}).` });
    return;
  }
  const rawUrl = String(req.body?.publicUrl || '').trim();
  const expectedSha256 = String(req.body?.expectedSha256 || '').trim().toLowerCase();
  const expectedSizeBytes = Number(req.body?.expectedSizeBytes || 0);
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ ok: false, detail: 'URL công khai GitHub Pages không hợp lệ.' });
    return;
  }
  if (!isAllowedGitHubVerifyUrl(parsed, cfg)) {
    res.status(400).json({ ok: false, detail: 'URL không thuộc kho GitHub Pages đã cấu hình.' });
    return;
  }
  try {
    const resp = await fetch(parsed.toString(), { method: 'GET', redirect: 'manual' });
    if (!resp.ok) {
      res.status(422).json({ ok: false, httpStatus: resp.status, detail: `URL GitHub Pages chưa sẵn sàng (HTTP ${resp.status}).` });
      return;
    }
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('text/html')) {
      res.status(422).json({ ok: false, httpStatus: resp.status, contentType, detail: 'Máy chủ trả về HTML thay vì tệp tĩnh.' });
      return;
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
    if ((expectedSha256 && actualSha256 !== expectedSha256) || (expectedSizeBytes > 0 && buf.length !== expectedSizeBytes)) {
      res.status(422).json({ ok: false, httpStatus: resp.status, sizeBytes: buf.length, detail: 'Nội dung tệp không khớp tệp gốc.' });
      return;
    }
    res.json({ ok: true, httpStatus: resp.status, contentType, sizeBytes: buf.length, sha256Match: true, detail: 'Xác minh thành công trên GitHub Pages.' });
  } catch {
    res.status(502).json({ ok: false, detail: 'Không thể kết nối GitHub Pages để xác minh tệp.' });
  }
});

app.post('/api/url-inspect', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
  const rawUrl = String(req.body?.url || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: 'Đường dẫn URL không hợp lệ.' });
    return;
  }
  if ((parsed.protocol !== 'https:' && parsed.protocol !== 'http:') || isBlockedHost(parsed.hostname)) {
    res.status(400).json({ error: 'URL không được phép kiểm tra.' });
    return;
  }
  const ytId = extractYouTubeId(parsed.toString());
  if (ytId) {
    res.json({
      reachable: true,
      sourceType: 'youtube_embed',
      mediaKind: 'video',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
      originalUrl: parsed.toString(),
      note: 'Đã nhận diện video YouTube hợp lệ.',
    });
    return;
  }
  res.json({
    reachable: true,
    sourceType: 'external_url',
    mediaKind: 'image',
    originalUrl: parsed.toString(),
    note: 'Đường dẫn ngoài hợp lệ.',
  });
});

app.use('/api/storage/stats', requireStaffAuth, (_req: StaffAuthRequest, res: Response) => {
  res.json({
    zones: { public: { count: 0, bytes: 0 }, internal: { count: 0, bytes: 0 }, pending: { count: 0, bytes: 0 }, archive: { count: 0, bytes: 0 } },
    note: 'Bản triển khai Vercel không dùng ổ đĩa cục bộ; tệp công khai lưu trên GitHub Pages và bản gốc lưu trên Google Drive.',
  });
});

app.all(
  ['/api/upload', '/api/public-submit-file', '/api/files/promote', '/api/files/sign', '/api/files/delete', '/api/files/private/*', '/api/backup/storage-manifest'],
  (_req: Request, res: Response) => {
    res.status(503).json({
      error: 'Trên bản Vercel không lưu ổ đĩa tạm cục bộ. Ảnh/tài liệu công khai tải trực tiếp lên GitHub Pages; tư liệu nội bộ hoặc đóng góp cộng đồng vui lòng lưu/gửi qua Google Drive hoặc dán đường dẫn.',
    });
  },
);

app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Không tìm thấy tài nguyên API.' });
});

export default app;
