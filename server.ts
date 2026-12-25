import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] || 3000);
const ROOT_ADMIN_EMAIL = 'dinhthanmytho@gmail.com';
const FILE_SIGNING_SECRET = process.env['FILE_SIGNING_SECRET'] || crypto.randomBytes(32).toString('hex');

const STORAGE_ROOT = path.resolve(__dirname, 'storage');
const ZONES = ['public', 'internal', 'pending', 'archive'] as const;
type StorageZone = (typeof ZONES)[number];

for (const zone of ZONES) {
  fs.mkdirSync(path.join(STORAGE_ROOT, zone), { recursive: true });
}

// Initialize Firebase Admin only for cryptographic ID token verification (zero IAM needed)
const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: firebaseConfig.projectId,
    });
const adminAuth = getAuth(adminApp);

interface StaffAuthRequest extends Request {
  user?: DecodedIdToken;
  idToken?: string;
  staffRole?: string;
}

const ALLOWED_EXTENSIONS: Record<string, { kind: 'image' | 'video' | 'document'; mimes: string[]; maxBytes: number }> = {
  '.jpg': { kind: 'image', mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: 15 * 1024 * 1024 },
  '.jpeg': { kind: 'image', mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: 15 * 1024 * 1024 },
  '.png': { kind: 'image', mimes: ['image/png'], maxBytes: 15 * 1024 * 1024 },
  '.webp': { kind: 'image', mimes: ['image/webp'], maxBytes: 15 * 1024 * 1024 },
  '.heic': { kind: 'image', mimes: ['image/heic', 'image/heif', 'application/octet-stream'], maxBytes: 20 * 1024 * 1024 },
  '.heif': { kind: 'image', mimes: ['image/heif', 'image/heic', 'application/octet-stream'], maxBytes: 20 * 1024 * 1024 },
  '.mp4': { kind: 'video', mimes: ['video/mp4'], maxBytes: 80 * 1024 * 1024 },
  '.mov': { kind: 'video', mimes: ['video/quicktime', 'video/mp4'], maxBytes: 80 * 1024 * 1024 },
  '.webm': { kind: 'video', mimes: ['video/webm', 'video/x-matroska'], maxBytes: 80 * 1024 * 1024 },
  '.pdf': { kind: 'document', mimes: ['application/pdf'], maxBytes: 25 * 1024 * 1024 },
  '.doc': { kind: 'document', mimes: ['application/msword'], maxBytes: 25 * 1024 * 1024 },
  '.docx': {
    kind: 'document',
    mimes: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    maxBytes: 25 * 1024 * 1024,
  },
};

function isValidZone(zone: string): zone is StorageZone {
  return (ZONES as readonly string[]).includes(zone);
}

function isSafeFilename(filename: string): boolean {
  return /^[a-zA-Z0-9_.-]+$/.test(filename) && !filename.includes('..') && filename.length <= 160;
}

function resolveConfinedPath(zone: StorageZone, filename: string): string | null {
  if (!isSafeFilename(filename)) return null;
  const zoneDir = path.resolve(STORAGE_ROOT, zone);
  const resolved = path.resolve(zoneDir, filename);
  if (!resolved.startsWith(zoneDir + path.sep)) {
    return null;
  }
  return resolved;
}

function signFileAccess(zone: StorageZone, filename: string, expUnix: number): string {
  const payload = `${zone}/${filename}:${expUnix}`;
  return crypto.createHmac('sha256', FILE_SIGNING_SECRET).update(payload).digest('hex');
}

function verifyFileSignature(zone: StorageZone, filename: string, expStr: string, sig: string): boolean {
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = signFileAccess(zone, filename, exp);
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, 'utf8'), Buffer.from(sig, 'utf8'));
}

async function fetchCallerStaffRole(uid: string, email: string | undefined, idToken: string): Promise<{ active: boolean; role: string }> {
  if (email === ROOT_ADMIN_EMAIL) {
    return { active: true, role: 'super_admin' };
  }
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/staff_accounts/${encodeURIComponent(uid)}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!resp.ok) {
      return { active: false, role: 'none' };
    }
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
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Tài khoản cần xác minh email trước khi truy cập.' });
      return;
    }
    const staff = await fetchCallerStaffRole(decoded.uid, decoded.email, token);
    if (!staff.active) {
      res.status(403).json({ error: 'Bạn chưa được cấp quyền hoặc tài khoản đang bị khóa.' });
      return;
    }
    req.user = decoded;
    req.idToken = token;
    req.staffRole = staff.role;
    next();
  } catch {
    res.status(401).json({ error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
  }
}

// In-memory rate limiter for unauthenticated community uploads (10 files / 15 min per IP)
const publicUploadBuckets = new Map<string, { count: number; resetAt: number }>();

function checkPublicRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = publicUploadBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    publicUploadBuckets.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (bucket.count >= 10) {
    return false;
  }
  bucket.count += 1;
  return true;
}

// SSRF guard for external URL inspection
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
  // IPv4 literal private/loopback/link-local checks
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

const tempUploadDir = path.resolve(STORAGE_ROOT, '_tmp');
fs.mkdirSync(tempUploadDir, { recursive: true });

const uploadMiddleware = multer({
  dest: tempUploadDir,
  limits: {
    fileSize: 80 * 1024 * 1024,
    files: 1,
  },
});

const recoveryUploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 1024 * 1024, // Strictly 1 MB max for recovery JPEGs
    files: 1,
  },
});

const MAX_RECOVERY_BYTES = 1024 * 1024;
const RECOVERY_FILENAMES = [
  '1797329486979_03fdb83c.jpg',
  '1797329776437_4af10d04.jpg',
  '1797328423323_91d3fd3b.jpg',
] as const;

function hasJpegMagicBytes(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '2mb' }));

  // Serve public uploaded assets cleanly with safe headers
  app.use(
    '/uploads/public',
    express.static(path.join(STORAGE_ROOT, 'public'), {
      index: false,
      dotfiles: 'deny',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    }),
  );

  // SEO: robots.txt (disallows admin & private/pending files)
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /admin/*',
        'Disallow: /api/',
        'Disallow: /uploads/pending',
        `Sitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml`,
      ].join('\n'),
    );
  });

  // SEO: sitemap.xml
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env['APP_URL'] || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const routes = [
      '/',
      '/gioi-thieu',
      '/lich-su',
      '/than-tich',
      '/sac-phong',
      '/le-hoi',
      '/tin-tuc',
      '/thu-vien',
      '/lien-he',
    ];
    const now = new Date().toISOString().split('T')[0];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Staff authenticated file upload
  app.post('/api/upload', requireStaffAuth, uploadMiddleware.single('file'), (req: StaffAuthRequest, res: Response) => {
    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Không tìm thấy tệp tải lên.' });
      return;
    }

    const cleanupTemp = () => {
      if (fs.existsSync(file.path)) {
        fs.unlinkSync(file.path);
      }
    };

    try {
      const requestedZone = String(req.body?.zone || 'internal');
      if (!isValidZone(requestedZone) || requestedZone === 'pending') {
        cleanupTemp();
        res.status(400).json({ error: 'Khu vực lưu trữ không hợp lệ.' });
        return;
      }

      // Only super_admin or management_board can upload straight to public zone
      const effectiveZone: StorageZone =
        requestedZone === 'public' && !['super_admin', 'management_board'].includes(req.staffRole || '')
          ? 'internal'
          : requestedZone;

      if (effectiveZone === 'public') {
        cleanupTemp();
        res.status(409).json({
          error:
            'Kho công khai tạm (/uploads/public) đã được ngưng để tránh mất ảnh khi khởi động lại máy chủ. Vui lòng tải lại trang để xuất bản ảnh trực tiếp lên GitHub Pages.',
        });
        return;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      const rule = ALLOWED_EXTENSIONS[ext];
      if (!rule) {
        cleanupTemp();
        res.status(400).json({ error: 'Định dạng tệp không được hỗ trợ hoặc không an toàn.' });
        return;
      }

      if (!rule.mimes.includes(file.mimetype.toLowerCase()) && file.mimetype !== 'application/octet-stream') {
        cleanupTemp();
        res.status(400).json({ error: 'Loại tệp thực tế không khớp với phần mở rộng tệp.' });
        return;
      }

      if (file.size > rule.maxBytes) {
        cleanupTemp();
        res.status(400).json({
          error: `Dung lượng tệp vượt quá giới hạn cho phép (${Math.round(rule.maxBytes / (1024 * 1024))} MB).`,
        });
        return;
      }

      const safeName = `${Date.now()}_${crypto.randomUUID().slice(0, 8)}${ext}`;
      const targetPath = resolveConfinedPath(effectiveZone, safeName);
      if (!targetPath) {
        cleanupTemp();
        res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
        return;
      }

      fs.renameSync(file.path, targetPath);

      const publicUrl = `/api/files/private/${effectiveZone}/${safeName}`;
      const exp = Date.now() + 30 * 60 * 1000;
      const sig = signFileAccess(effectiveZone, safeName, exp);
      const previewUrl = `/api/files/private/${effectiveZone}/${safeName}?exp=${exp}&sig=${sig}`;

      res.json({
        fileUrl: publicUrl,
        previewUrl,
        zone: effectiveZone,
        fileName: safeName,
        originalName: file.originalname,
        mediaKind: rule.kind,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      });
    } catch (err) {
      cleanupTemp();
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Không thể lưu tệp lên hệ thống lưu trữ. Vui lòng thử lại.' });
    }
  });

  // Public community submission file upload (always confined to storage/pending, strict rate limit)
  app.post('/api/public-submit-file', uploadMiddleware.single('file'), (req: Request, res: Response) => {
    const ip = req.ip || 'unknown';
    if (!checkPublicRateLimit(ip)) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(429).json({ error: 'Bạn đã gửi quá nhiều tệp trong thời gian ngắn. Vui lòng thử lại sau 15 phút.' });
      return;
    }

    const file = req.file;
    if (!file) {
      res.status(400).json({ error: 'Vui lòng chọn tệp cần đính kèm.' });
      return;
    }

    const cleanupTemp = () => {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    };

    try {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const rule = ALLOWED_EXTENSIONS[ext];
      if (!rule) {
        cleanupTemp();
        res.status(400).json({ error: 'Chỉ hỗ trợ ảnh (JPG, PNG, WEBP, HEIC), video (MP4, MOV) hoặc tài liệu (PDF, DOC, DOCX).' });
        return;
      }

      const maxPublicBytes = 25 * 1024 * 1024;
      if (file.size > maxPublicBytes) {
        cleanupTemp();
        res.status(400).json({ error: 'Tệp đóng góp từ cộng đồng không được vượt quá 25 MB.' });
        return;
      }

      const safeName = `sub_${Date.now()}_${crypto.randomUUID().slice(0, 8)}${ext}`;
      const targetPath = resolveConfinedPath('pending', safeName);
      if (!targetPath) {
        cleanupTemp();
        res.status(400).json({ error: 'Tên tệp không hợp lệ.' });
        return;
      }

      fs.renameSync(file.path, targetPath);

      res.json({
        fileUrl: `/api/files/private/pending/${safeName}`,
        fileName: safeName,
        originalName: file.originalname,
        mediaKind: rule.kind,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      });
    } catch (err) {
      cleanupTemp();
      console.error('Public upload error:', err);
      res.status(500).json({ error: 'Chưa thể tải tệp lên khu vực chờ duyệt. Vui lòng thử lại.' });
    }
  });

  // Issue short-lived signed URLs for private zones (pending, internal, archive)
  app.post('/api/files/sign', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
    const rawPath = String(req.body?.filePath || '');
    const match = /^\/api\/files\/private\/(internal|pending|archive)\/([a-zA-Z0-9_.-]+)$/.exec(rawPath);
    if (!match) {
      res.status(400).json({ error: 'Đường dẫn tệp nội bộ không hợp lệ.' });
      return;
    }
    const zone = match[1] as StorageZone;
    const filename = match[2];
    const resolved = resolveConfinedPath(zone, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Không tìm thấy tệp trong kho lưu trữ.' });
      return;
    }
    const exp = Date.now() + 15 * 60 * 1000;
    const sig = signFileAccess(zone, filename, exp);
    res.json({
      signedUrl: `/api/files/private/${zone}/${filename}?exp=${exp}&sig=${sig}`,
    });
  });

  // Serve private files with HMAC verification + HTTP Range support for video
  app.get('/api/files/private/:zone/:filename', (req: Request, res: Response) => {
    const zoneParam = String(req.params.zone || '');
    const filename = String(req.params.filename || '');
    const exp = String(req.query.exp || '');
    const sig = String(req.query.sig || '');

    if (!isValidZone(zoneParam) || zoneParam === 'public') {
      res.status(404).json({ error: 'Không tìm thấy tệp.' });
      return;
    }
    if (!exp || !sig || !verifyFileSignature(zoneParam, filename, exp, sig)) {
      res.status(403).json({ error: 'Liên kết xem tệp nội bộ đã hết hạn hoặc không hợp lệ.' });
      return;
    }

    const resolved = resolveConfinedPath(zoneParam, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Tệp không tồn tại.' });
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.sendFile(resolved);
  });

  // Move file between zones (e.g., pending -> internal/archive, or pending/internal -> GitHub Pages public)
  app.post('/api/files/promote', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board', 'archivist'].includes(req.staffRole || '')) {
      res.status(403).json({ error: 'Bạn chưa được cấp quyền duyệt hoặc di chuyển tệp lưu trữ.' });
      return;
    }
    const sourcePath = String(req.body?.sourcePath || '');
    const targetZone = String(req.body?.targetZone || 'public');
    if (!isValidZone(targetZone)) {
      res.status(400).json({ error: 'Khu vực đích không hợp lệ.' });
      return;
    }

    let sourceZone: StorageZone | null = null;
    let filename = '';
    const privateMatch = /^\/api\/files\/private\/(internal|pending|archive)\/([a-zA-Z0-9_.-]+)$/.exec(sourcePath);
    const publicMatch = /^\/uploads\/public\/([a-zA-Z0-9_.-]+)$/.exec(sourcePath);
    if (privateMatch) {
      sourceZone = privateMatch[1] as StorageZone;
      filename = privateMatch[2];
    } else if (publicMatch) {
      sourceZone = 'public';
      filename = publicMatch[1];
    } else {
      res.status(400).json({ error: 'Đường dẫn tệp nguồn không hợp lệ.' });
      return;
    }

    const srcResolved = resolveConfinedPath(sourceZone, filename);
    if (!srcResolved || !fs.existsSync(srcResolved)) {
      res.status(404).json({ error: 'Không tìm thấy tệp nguồn trong hệ thống lưu trữ tạm.' });
      return;
    }

    // Promoting to public MUST publish permanently to GitHub Pages (never ephemeral ./storage/public)
    if (targetZone === 'public') {
      if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
        res.status(403).json({
          error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới có quyền xuất bản tệp lên GitHub Pages công khai.',
        });
        return;
      }

      const cfg = getGitHubPagesConfig();
      if (!cfg.ready) {
        res.status(503).json({
          error: `GitHub Pages chưa được cấu hình trên máy chủ (thiếu: ${cfg.missingConfig.join(', ')}). Tệp tạm vẫn được giữ nguyên để tránh mất dữ liệu.`,
        });
        return;
      }

      const ext = path.extname(filename).toLowerCase();
      const rule = GITHUB_ALLOWED_STATIC_EXTS[ext];
      if (!rule) {
        res.status(400).json({
          error:
            'Kho công khai GitHub Pages chỉ hỗ trợ ảnh (.jpg, .jpeg, .png, .webp) và tài liệu (.pdf) tối đa 5 MB. Với video, vui lòng tải lên YouTube rồi dán liên kết YouTube vào thư viện.',
        });
        return;
      }

      let fileBuffer: Buffer;
      try {
        fileBuffer = fs.readFileSync(srcResolved);
      } catch {
        res.status(500).json({ error: 'Không thể đọc tệp nguồn từ vùng lưu trữ tạm.' });
        return;
      }

      if (fileBuffer.length <= 0 || fileBuffer.length > rule.maxBytes) {
        res.status(400).json({
          error: 'Dung lượng tệp rỗng hoặc vượt quá giới hạn 5 MB cho kho hiển thị công khai GitHub Pages.',
        });
        return;
      }
      if (!hasValidStaticMagicBytes(fileBuffer, ext)) {
        res.status(400).json({
          error: `Chữ ký nhị phân (magic bytes) không khớp định dạng ${ext}. Đã từ chối xuất bản công khai.`,
        });
        return;
      }

      const canonicalMime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.pdf'
              ? 'application/pdf'
              : 'image/jpeg';

      const baseName = path
        .basename(filename, ext)
        .replace(/[^a-zA-Z0-9._-]+/g, '_')
        .replace(/^_+/, '')
        .slice(0, 80);
      const uniqueName = `${baseName || `${Date.now()}_${crypto.randomUUID().slice(0, 8)}`}${ext}`;
      let targetPath = `public/uploads/${uniqueName}`;
      const ghResult = await publishStaticBufferToGitHub({
        cfg,
        targetPath,
        buffer: fileBuffer,
        mimeType: canonicalMime,
        allowCollisionRename: true,
      });
      if (!ghResult.ok) {
        res.status(ghResult.httpStatus).json({ error: ghResult.error });
        return;
      }

      // Only remove temporary local copy AFTER GitHub commit has succeeded
      try {
        if (fs.existsSync(srcResolved)) {
          fs.unlinkSync(srcResolved);
        }
      } catch {
        // Non-fatal cleanup error; permanent copy is already safely on GitHub Pages
      }

      res.json({
        fileUrl: ghResult.publicUrl,
        zone: 'public',
        provider: 'github_pages',
        storagePath: ghResult.storagePath,
        fileName: path.basename(ghResult.storagePath),
        sha256: ghResult.sha256,
        sizeBytes: fileBuffer.length,
        mimeType: canonicalMime,
      });
      return;
    }

    const dstResolved = resolveConfinedPath(targetZone, filename);
    if (!dstResolved) {
      res.status(400).json({ error: 'Đường dẫn tệp đích không hợp lệ.' });
      return;
    }

    if (srcResolved !== dstResolved) {
      fs.renameSync(srcResolved, dstResolved);
    }

    const newUrl = `/api/files/private/${targetZone}/${filename}`;
    res.json({ fileUrl: newUrl, zone: targetZone, fileName: filename });
  });

  // Delete physical file
  app.post('/api/files/delete', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ error: 'Chỉ Quản trị viên hoặc Ban Quản lý mới có quyền xóa tệp gốc.' });
      return;
    }
    const targetPath = String(req.body?.filePath || '');
    let zone: StorageZone | null = null;
    let filename = '';
    const privateMatch = /^\/api\/files\/private\/(internal|pending|archive)\/([a-zA-Z0-9_.-]+)$/.exec(targetPath);
    const publicMatch = /^\/uploads\/public\/([a-zA-Z0-9_.-]+)$/.exec(targetPath);
    if (privateMatch) {
      zone = privateMatch[1] as StorageZone;
      filename = privateMatch[2];
    } else if (publicMatch) {
      zone = 'public';
      filename = publicMatch[1];
    } else {
      res.status(400).json({ error: 'Không phải tệp lưu trữ trên máy chủ.' });
      return;
    }

    const resolved = resolveConfinedPath(zone, filename);
    if (resolved && fs.existsSync(resolved)) {
      fs.unlinkSync(resolved);
    }
    res.json({ deleted: true });
  });

  // Inspect external URL safely (YouTube embed detection + SSRF-safe accessibility check)
  app.post('/api/url-inspect', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!rawUrl) {
      res.status(400).json({ error: 'Vui lòng nhập đường dẫn URL cần kiểm tra.' });
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Định dạng đường dẫn URL không hợp lệ.' });
      return;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      res.status(400).json({ error: 'Chỉ hỗ trợ đường dẫn bắt đầu bằng http:// hoặc https://.' });
      return;
    }
    if (isBlockedHost(parsed.hostname)) {
      res.status(400).json({ error: 'Không được phép truy cập địa chỉ mạng nội bộ.' });
      return;
    }

    const ytId = extractYouTubeId(rawUrl);
    if (ytId) {
      res.json({
        reachable: true,
        sourceType: 'youtube_embed',
        mediaKind: 'video',
        embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        originalUrl: rawUrl,
        note: 'Liên kết YouTube hợp lệ (nhúng theo chuẩn nền tảng).',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const headResp = await fetch(parsed.toString(), {
        method: 'HEAD',
        signal: controller.signal,
        redirect: 'manual',
      });
      clearTimeout(timer);
      const contentType = (headResp.headers.get('content-type') || '').toLowerCase();
      let mediaKind: 'image' | 'video' | 'document' = 'image';
      if (contentType.startsWith('video/')) mediaKind = 'video';
      else if (contentType.includes('pdf') || contentType.includes('document')) mediaKind = 'document';

      res.json({
        reachable: headResp.ok || (headResp.status >= 300 && headResp.status < 400),
        statusCode: headResp.status,
        contentType,
        sourceType: 'external_url',
        mediaKind,
        originalUrl: rawUrl,
        note: 'Tài nguyên được nhúng từ liên kết bên ngoài.',
      });
    } catch {
      res.json({
        reachable: false,
        sourceType: 'external_url',
        mediaKind: 'image',
        originalUrl: rawUrl,
        note: 'Không thể tự động kiểm tra phản hồi từ máy chủ đích; vui lòng xác nhận xem trước trước khi lưu.',
      });
    }
  });

  // Storage statistics per zone (real disk usage)
  app.get('/api/storage/stats', requireStaffAuth, (_req: StaffAuthRequest, res: Response) => {
    const stats: Record<string, { fileCount: number; totalBytes: number }> = {};
    for (const zone of ZONES) {
      const dir = path.join(STORAGE_ROOT, zone);
      const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
      let totalBytes = 0;
      let fileCount = 0;
      for (const f of files) {
        const p = path.join(dir, f);
        try {
          const st = fs.statSync(p);
          if (st.isFile()) {
            fileCount += 1;
            totalBytes += st.size;
          }
        } catch {
          // ignore transient file
        }
      }
      stats[zone] = { fileCount, totalBytes };
    }
    res.json({ zones: stats });
  });

  // Storage manifest for Super Admin backup
  app.get('/api/backup/storage-manifest', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
    if (req.staffRole !== 'super_admin') {
      res.status(403).json({ error: 'Chỉ Quản trị viên cao nhất mới được phép sao lưu tệp lưu trữ.' });
      return;
    }
    const manifest: Array<{ zone: string; fileName: string; sizeBytes: number; modifiedAt: string }> = [];
    for (const zone of ZONES) {
      const dir = path.join(STORAGE_ROOT, zone);
      const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
      for (const f of files) {
        const p = path.join(dir, f);
        try {
          const st = fs.statSync(p);
          if (st.isFile()) {
            manifest.push({
              zone,
              fileName: f,
              sizeBytes: st.size,
              modifiedAt: st.mtime.toISOString(),
            });
          }
        } catch {
          // skip
        }
      }
    }
    res.json({
      exportedAt: new Date().toISOString(),
      totalFiles: manifest.length,
      files: manifest,
    });
  });

  // --- Hybrid Zero-Cost Storage Proxy Routes (100% memory-only, ZERO ./storage writes) ---

  const FORBIDDEN_PUBLIC_SEGMENTS = new Set([
    'internal',
    'pending',
    'private',
    'archive',
    'pii',
    'submissions',
    'community_submissions',
    'staff',
    'staff_accounts',
    'staff_invites',
    'backup',
    'backups',
    'logs',
    'activity_logs',
    'backup_logs',
  ]);

  const GITHUB_ALLOWED_STATIC_EXTS: Record<string, { mimes: string[]; maxBytes: number }> = {
    '.jpg': { mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: 5 * 1024 * 1024 },
    '.jpeg': { mimes: ['image/jpeg', 'image/pjpeg'], maxBytes: 5 * 1024 * 1024 },
    '.png': { mimes: ['image/png'], maxBytes: 5 * 1024 * 1024 },
    '.webp': { mimes: ['image/webp'], maxBytes: 5 * 1024 * 1024 },
    '.pdf': { mimes: ['application/pdf'], maxBytes: 5 * 1024 * 1024 },
  };

  const githubPublishMemory = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: 5 * 1024 * 1024,
      files: 1,
    },
  });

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
    const segments = rawPath.split('/');
    for (const seg of segments) {
      if (!seg || seg === '.' || seg === '..' || seg.startsWith('.')) {
        return { ok: false, reason: `Thành phần đường dẫn không hợp lệ: "${seg}".` };
      }
      if (FORBIDDEN_PUBLIC_SEGMENTS.has(seg.toLowerCase())) {
        return { ok: false, reason: `Từ chối đường dẫn chứa vùng nội bộ/nhạy cảm ("${seg}") trên kho công khai.` };
      }
    }
    return { ok: true };
  }

  function hasValidStaticMagicBytes(buf: Buffer, ext: string): boolean {
    if (ext === '.jpg' || ext === '.jpeg') {
      return hasJpegMagicBytes(buf);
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

  function getGitHubPagesConfig(): {
    ready: boolean;
    missingConfig: string[];
    token: string;
    owner: string;
    repo: string;
    branch: string;
    pagesBaseUrl: string;
  } {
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
    const validIdentifiers =
      (!owner || safeOwnerRepo.test(owner)) &&
      (!repo || safeOwnerRepo.test(repo)) &&
      safeBranch.test(branch) &&
      !branch.includes('..');

    if (owner && !safeOwnerRepo.test(owner)) missingConfig.push('GITHUB_OWNER (invalid format)');
    if (repo && !safeOwnerRepo.test(repo)) missingConfig.push('GITHUB_REPO (invalid format)');
    if (!validIdentifiers && !safeBranch.test(branch)) missingConfig.push('GITHUB_BRANCH (invalid format)');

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

  type GitHubCommitResult =
    | {
        ok: true;
        storagePath: string;
        commitSha: string;
        blobSha: string;
        publicUrl: string;
        sizeBytes: number;
        sha256: string;
        mimeType: string;
      }
    | {
        ok: false;
        httpStatus: number;
        error: string;
      };

  async function publishStaticBufferToGitHub(params: {
    cfg: ReturnType<typeof getGitHubPagesConfig>;
    targetPath: string;
    buffer: Buffer;
    mimeType: string;
    expectedSha256?: string;
    allowCollisionRename?: boolean;
  }): Promise<GitHubCommitResult> {
    const { cfg, buffer, mimeType, expectedSha256, allowCollisionRename } = params;
    let targetPath = params.targetPath;

    const actualSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    if (expectedSha256 && expectedSha256 !== actualSha256) {
      return {
        ok: false,
        httpStatus: 422,
        error: 'Mã kiểm tra SHA-256 trên máy chủ không khớp với tệp gốc gửi từ trình duyệt.',
      };
    }

    const ghHeaders = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'DinhThanMyTho-HeritagePortal',
    };

    try {
      let contentsUrl = buildGitHubContentsUrl(cfg.owner, cfg.repo, targetPath);
      const existsResp = await fetch(`${contentsUrl}?ref=${encodeURIComponent(cfg.branch)}`, {
        method: 'GET',
        headers: ghHeaders,
      });

      if (existsResp.ok) {
        if (!allowCollisionRename) {
          return {
            ok: false,
            httpStatus: 409,
            error: `Tệp "${targetPath}" đã tồn tại trên kho GitHub. Hệ thống từ chối ghi đè tệp hiện có.`,
          };
        }
        const ext = path.extname(targetPath);
        const dir = path.posix.dirname(targetPath);
        const base = path.posix.basename(targetPath, ext);
        targetPath = `${dir}/${base}_${Date.now()}_${crypto.randomUUID().slice(0, 6)}${ext}`;
        contentsUrl = buildGitHubContentsUrl(cfg.owner, cfg.repo, targetPath);
      } else if (existsResp.status !== 404) {
        return {
          ok: false,
          httpStatus: 502,
          error: `Không thể kiểm tra kho GitHub trước khi xuất bản (HTTP ${existsResp.status}). Vui lòng kiểm tra quyền GITHUB_TOKEN (Contents: Read & Write).`,
        };
      }

      const commitMessage = `publish(public): ${path.basename(targetPath)} [sha256:${actualSha256.slice(0, 12)}]`;
      const putResp = await fetch(contentsUrl, {
        method: 'PUT',
        headers: {
          ...ghHeaders,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: commitMessage,
          content: buffer.toString('base64'),
          branch: cfg.branch,
        }),
      });

      if (!putResp.ok) {
        let ghMessage = '';
        try {
          const errBody = (await putResp.json()) as { message?: string };
          ghMessage = String(errBody.message || '').slice(0, 180);
        } catch {
          // ignore non-JSON body
        }
        const acceptedPerms = putResp.headers.get('x-accepted-github-permissions') || '';
        const lowerMsg = ghMessage.toLowerCase();
        let detail = `GitHub API từ chối lưu tệp (HTTP ${putResp.status}${ghMessage ? ` · ${ghMessage}` : ''}).`;
        if (putResp.status === 403 && lowerMsg.includes('resource not accessible')) {
          detail =
            `GITHUB_TOKEN thiếu quyền ghi nội dung vào kho ${cfg.owner}/${cfg.repo} (HTTP 403: ${ghMessage}). Vui lòng mở GitHub → Settings → Developer settings → Fine-grained tokens → chọn token đang dùng → Repository permissions → đổi "Contents" sang "Read and write" (đảm bảo Repository access có chọn "${cfg.repo}") rồi lưu lại.`;
        } else if (putResp.status === 403 && acceptedPerms) {
          detail = `${detail} Quyền GitHub yêu cầu: ${acceptedPerms}.`;
        }
        return { ok: false, httpStatus: 502, error: detail };
      }

      const putData = (await putResp.json()) as {
        content?: { path?: string; sha?: string };
        commit?: { sha?: string };
      };
      const committedPath = putData.content?.path || targetPath;
      const publicUrl = `${cfg.pagesBaseUrl.replace(/\/$/, '')}/${committedPath}`;

      return {
        ok: true,
        storagePath: committedPath,
        commitSha: putData.commit?.sha || '',
        blobSha: putData.content?.sha || '',
        publicUrl,
        sizeBytes: buffer.length,
        sha256: actualSha256,
        mimeType,
      };
    } catch {
      return {
        ok: false,
        httpStatus: 502,
        error: 'Không thể kết nối GitHub API để xuất bản tệp công khai. Đã dừng thao tác.',
      };
    }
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
      const jsdelivrPrefix = `https://cdn.jsdelivr.net/gh/${cfg.owner.toLowerCase()}/${cfg.repo.toLowerCase()}@`;
      if (lowerUrl.startsWith(jsdelivrPrefix)) return true;
    }
    return false;
  }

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
        detail: `Chưa cấu hình đầy đủ Secrets máy chủ cho GitHub Pages (thiếu: ${cfg.missingConfig.join(', ')}). Chưa thể xuất bản công khai.`,
        missingConfig: cfg.missingConfig,
        owner: cfg.owner || undefined,
        repo: cfg.repo || undefined,
        branch: cfg.branch,
        pagesBaseUrl: cfg.pagesBaseUrl || undefined,
        checkedAtIso: nowIso,
      });
      return;
    }

    // Strictly read-only live verification against GitHub API (never writes, never returns token)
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

      if (repoResp.status === 401) {
        res.json({
          ready: false,
          label: 'GitHub Pages (Hiển thị công khai)',
          detail: 'GITHUB_TOKEN không hợp lệ hoặc đã bị thu hồi (GitHub API HTTP 401). Vui lòng cập nhật token mới trong Settings → Secrets.',
          missingConfig: ['GITHUB_TOKEN (invalid/revoked)'],
          owner: cfg.owner,
          repo: cfg.repo,
          branch: cfg.branch,
          pagesBaseUrl: cfg.pagesBaseUrl,
          checkedAtIso: nowIso,
        });
        return;
      }

      if (repoResp.status === 403 || repoResp.status === 404) {
        res.json({
          ready: false,
          label: 'GitHub Pages (Hiển thị công khai)',
          detail: `Token không truy cập được kho ${cfg.owner}/${cfg.repo} (HTTP ${repoResp.status}). Vui lòng kiểm tra tên repo và quyền Fine-grained PAT.`,
          missingConfig: [`${cfg.owner}/${cfg.repo} (HTTP ${repoResp.status})`],
          owner: cfg.owner,
          repo: cfg.repo,
          branch: cfg.branch,
          pagesBaseUrl: cfg.pagesBaseUrl,
          checkedAtIso: nowIso,
        });
        return;
      }

      if (!repoResp.ok) {
        res.json({
          ready: false,
          label: 'GitHub Pages (Hiển thị công khai)',
          detail: `Không thể xác minh kho GitHub qua API (HTTP ${repoResp.status}).`,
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
        default_branch?: string;
        permissions?: { push?: boolean; admin?: boolean };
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
      const permNote = repoData.permissions?.push
        ? 'tài khoản kho có quyền push (cần đảm bảo PAT bật Contents: Read and write)'
        : repoData.permissions?.push === false
          ? 'chỉ có quyền đọc'
          : 'không xác định rõ quyền ghi qua metadata';

      res.json({
        ready: isReady,
        label: 'GitHub Pages (Hiển thị công khai)',
        detail: isReady
          ? `Sẵn sàng: ${cfg.owner}/${cfg.repo} (public, nhánh ${cfg.branch}, Pages đã bật, ${permNote}, URL gốc: ${cfg.pagesBaseUrl}).`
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
        detail: 'Lỗi mạng hoặc quá thời gian khi xác minh GitHub API (chỉ đọc).',
        owner: cfg.owner,
        repo: cfg.repo,
        branch: cfg.branch,
        pagesBaseUrl: cfg.pagesBaseUrl,
        checkedAtIso: nowIso,
      });
    }
  });

  app.get('/api/storage/status', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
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

  app.post('/api/storage/github/publish', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ ok: false, error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới có quyền xuất bản tệp lên GitHub Pages.' });
      return;
    }

    const cfg = getGitHubPagesConfig();
    if (!cfg.ready) {
      res.status(503).json({
        ok: false,
        error: `GitHub Pages chưa được cấu hình trên máy chủ (thiếu: ${cfg.missingConfig.join(', ')}). Đã dừng xuất bản.`,
        missingConfig: cfg.missingConfig,
      });
      return;
    }

    githubPublishMemory.single('file')(req, res, async (multerErr: unknown) => {
      if (multerErr) {
        const msg =
          multerErr instanceof multer.MulterError && multerErr.code === 'LIMIT_FILE_SIZE'
            ? 'Dung lượng tệp vượt quá giới hạn 5 MB cho kho hiển thị công khai GitHub Pages.'
            : 'Không thể đọc tệp tải lên trên bộ nhớ máy chủ.';
        res.status(400).json({ ok: false, error: msg });
        return;
      }

      const file = req.file;
      if (!file || !file.buffer || file.size <= 0) {
        res.status(400).json({ ok: false, error: 'Không tìm thấy nội dung tệp cần xuất bản.' });
        return;
      }

      // Independent server-side Hybrid Zero-Cost publish gates
      const visibility = String(req.body?.visibility || '').trim();
      const assetRole = String(req.body?.assetRole || '').trim();
      const isApprovedForPublish = String(req.body?.isApprovedForPublish || '').trim() === 'true';
      const targetPath = String(req.body?.targetPath || '').trim();
      const expectedSha256 = String(req.body?.expectedSha256 || '').trim().toLowerCase();

      if (visibility !== 'public') {
        res.status(403).json({
          ok: false,
          error: `Từ chối xuất bản lên GitHub công khai: visibility phải là "public" (nhận được "${visibility || 'trống'}").`,
        });
        return;
      }
      if (!isApprovedForPublish) {
        res.status(403).json({
          ok: false,
          error: 'Từ chối xuất bản lên GitHub công khai: bản ghi chưa được phê duyệt xuất bản.',
        });
        return;
      }
      if (assetRole !== 'public_display' && assetRole !== 'thumbnail') {
        res.status(403).json({
          ok: false,
          error: `Từ chối đưa vai trò "${assetRole || 'trống'}" lên GitHub công khai. Bản gốc/nội bộ/sao lưu chỉ lưu trên Google Drive.`,
        });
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
        res.status(400).json({
          ok: false,
          error: 'Định dạng không được phép xuất bản lên GitHub Pages (chỉ hỗ trợ .jpg, .jpeg, .png, .webp, .pdf).',
        });
        return;
      }
      const mime = (file.mimetype || '').toLowerCase();
      if (!rule.mimes.includes(mime)) {
        res.status(400).json({
          ok: false,
          error: `MIME type không khớp phần mở rộng ${ext} (nhận được "${mime || 'trống'}").`,
        });
        return;
      }
      if (file.size > rule.maxBytes) {
        res.status(400).json({ ok: false, error: 'Dung lượng tệp vượt quá giới hạn cho phép.' });
        return;
      }
      if (!hasValidStaticMagicBytes(file.buffer, ext)) {
        res.status(400).json({
          ok: false,
          error: `Chữ ký nhị phân (magic bytes) không khớp định dạng ${ext}. Đã từ chối xuất bản.`,
        });
        return;
      }

      const ghResult = await publishStaticBufferToGitHub({
        cfg,
        targetPath,
        buffer: file.buffer,
        mimeType: mime,
        expectedSha256,
        allowCollisionRename: false,
      });
      if (!ghResult.ok) {
        res.status(ghResult.httpStatus).json({ ok: false, error: ghResult.error });
        return;
      }

      res.json({
        ok: true,
        storagePath: ghResult.storagePath,
        commitSha: ghResult.commitSha,
        blobSha: ghResult.blobSha,
        publicUrl: ghResult.publicUrl,
        sizeBytes: ghResult.sizeBytes,
        sha256: ghResult.sha256,
        mimeType: ghResult.mimeType,
      });
    });
  });

  app.post('/api/storage/github/verify', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ ok: false, error: 'Bạn không có quyền xác minh URL GitHub Pages.' });
      return;
    }
    const cfg = getGitHubPagesConfig();
    if (!cfg.ready) {
      res.status(503).json({
        ok: false,
        detail: `Chưa cấu hình đầy đủ GitHub Pages Secrets (thiếu: ${cfg.missingConfig.join(', ')}).`,
      });
      return;
    }

    const rawUrl = String(req.body?.publicUrl || '').trim();
    const expectedSha256 = String(req.body?.expectedSha256 || '').trim().toLowerCase();
    const expectedSizeBytes = Number(req.body?.expectedSizeBytes || 0);
    const expectedMimeType = String(req.body?.expectedMimeType || '').trim().toLowerCase();

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ ok: false, detail: 'URL công khai GitHub Pages không hợp lệ.' });
      return;
    }

    if (!isAllowedGitHubVerifyUrl(parsed, cfg)) {
      res.status(400).json({
        ok: false,
        detail: 'URL không thuộc tên miền GitHub Pages hoặc jsDelivr của kho lưu trữ đã cấu hình.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const resp = await fetch(parsed.toString(), {
        method: 'GET',
        signal: controller.signal,
        redirect: 'manual',
      });
      clearTimeout(timer);

      if (!resp.ok) {
        res.status(422).json({
          ok: false,
          httpStatus: resp.status,
          detail: `URL GitHub Pages chưa sẵn sàng hoặc không truy cập được (HTTP ${resp.status}). Lưu ý: GitHub Pages có thể cần 30–90 giây để triển khai tệp mới.`,
        });
        return;
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html')) {
        res.status(422).json({
          ok: false,
          httpStatus: resp.status,
          contentType,
          detail: 'Máy chủ trả về HTML thay vì tệp tĩnh (tệp chưa xuất bản lên GitHub Pages).',
        });
        return;
      }

      if (expectedMimeType === 'image/jpeg' && !contentType.startsWith('image/jpeg') && !contentType.startsWith('image/jpg')) {
        res.status(422).json({
          ok: false,
          httpStatus: resp.status,
          contentType,
          detail: `Content-Type không phải image/jpeg (nhận được "${contentType || 'trống'}").`,
        });
        return;
      }

      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length === 0 || buf.length > 5 * 1024 * 1024) {
        res.status(422).json({
          ok: false,
          sizeBytes: buf.length,
          detail: `Dung lượng đọc lại không hợp lệ (${buf.length} byte).`,
        });
        return;
      }

      const ext = path.extname(parsed.pathname).toLowerCase();
      if (GITHUB_ALLOWED_STATIC_EXTS[ext] && !hasValidStaticMagicBytes(buf, ext)) {
        res.status(422).json({
          ok: false,
          detail: `Magic bytes đọc lại từ GitHub Pages không khớp định dạng ${ext}.`,
        });
        return;
      }

      const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const sha256Match = !expectedSha256 || actualSha256 === expectedSha256;
      const sizeMatch = expectedSizeBytes <= 0 || buf.length === expectedSizeBytes;

      if (!sha256Match || !sizeMatch) {
        res.status(422).json({
          ok: false,
          httpStatus: resp.status,
          contentType,
          sizeBytes: buf.length,
          sha256Match,
          detail: !sha256Match
            ? 'SHA-256 đọc lại từ GitHub Pages không khớp tệp gốc.'
            : `Dung lượng đọc lại (${buf.length} byte) không khớp tệp gốc (${expectedSizeBytes} byte).`,
        });
        return;
      }

      res.json({
        ok: true,
        httpStatus: resp.status,
        contentType,
        sizeBytes: buf.length,
        sha256Match: true,
        detail: `Xác minh thành công trên GitHub Pages (HTTP ${resp.status}, ${buf.length.toLocaleString('vi-VN')} byte, SHA-256 khớp).`,
      });
    } catch {
      res.status(502).json({
        ok: false,
        detail: 'Không thể kết nối GitHub Pages để xác minh toàn vẹn tệp.',
      });
    }
  });

  // --- Phase 2.1A: Missing Images Recovery Verification Endpoints (NO disk writes) ---

  app.get('/api/recovery/storage-status', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới được phép kiểm tra khôi phục ảnh.' });
      return;
    }

    const bucket = firebaseConfig.storageBucket;
    const legacyPresence = RECOVERY_FILENAMES.map((name) => {
      const publicPath = resolveConfinedPath('public', name);
      return {
        fileName: name,
        existsInLocalStorage: Boolean(publicPath && fs.existsSync(publicPath)),
      };
    });

    try {
      const [fbResp, gcsResp] = await Promise.all([
        fetch(`https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o`),
        fetch(`https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket)}`),
      ]);

      const fbStatus = fbResp.status;
      const gcsStatus = gcsResp.status;

      // 404 from both GCS & Firebase Storage means bucket has not been created/activated yet
      if (fbStatus === 404 && gcsStatus === 404) {
        res.json({
          ready: false,
          status: 'bucket_not_found',
          bucket,
          firebaseStorageHttpStatus: fbStatus,
          gcsHttpStatus: gcsStatus,
          message: `Firebase Storage bucket "${bucket}" chưa được thiết lập hoặc chưa tồn tại (HTTP 404). Hệ thống đã dừng lưu trữ và không ghi tạm lên ổ đĩa Cloud Run.`,
          legacyPresence,
          checkedAt: new Date().toISOString(),
        });
        return;
      }

      // 200 or 401/403 indicates the bucket exists; client SDK upload depends on Storage Rules + Auth
      res.json({
        ready: true,
        status: fbStatus === 200 || gcsStatus === 200 ? 'bucket_ready' : 'bucket_exists_restricted',
        bucket,
        firebaseStorageHttpStatus: fbStatus,
        gcsHttpStatus: gcsStatus,
        message:
          fbStatus === 200 || gcsStatus === 200
            ? `Đã phát hiện Firebase Storage bucket "${bucket}". Có thể thực hiện tải lên và kiểm tra xác thực trực tiếp.`
            : `Firebase Storage bucket "${bucket}" đã tồn tại nhưng đang giới hạn truy cập công khai (HTTP ${fbStatus}/${gcsStatus}). Khi tải lên từ Admin, trình duyệt sẽ dùng quyền Firebase Auth hiện tại và kiểm tra lại Rules.`,
        legacyPresence,
        checkedAt: new Date().toISOString(),
      });
    } catch {
      res.status(503).json({
        ready: false,
        status: 'network_error',
        bucket,
        message: 'Không thể kết nối tới Firebase Storage để xác minh trạng thái bucket. Đã tạm dừng lưu trữ để bảo toàn dữ liệu.',
        legacyPresence,
        checkedAt: new Date().toISOString(),
      });
    }
  });

  app.post('/api/recovery/validate-image', requireStaffAuth, (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ error: 'Chỉ Quản trị viên cao nhất hoặc Ban Quản lý mới được phép xác thực tệp khôi phục.' });
      return;
    }

    recoveryUploadMemory.single('file')(req, res, (multerErr: unknown) => {
      if (multerErr) {
        const msg =
          multerErr instanceof multer.MulterError && multerErr.code === 'LIMIT_FILE_SIZE'
            ? 'Dung lượng ảnh vượt quá giới hạn cho phép 1 MB (1.048.576 byte).'
            : 'Không thể đọc tệp ảnh gửi lên để kiểm tra.';
        res.status(400).json({ valid: false, error: msg });
        return;
      }

      const file = req.file;
      if (!file || !file.buffer) {
        res.status(400).json({ valid: false, error: 'Không tìm thấy tệp ảnh JPG cần kiểm tra.' });
        return;
      }

      const ext = path.extname(file.originalname || '').toLowerCase();
      if (ext !== '.jpg' && ext !== '.jpeg') {
        res.status(400).json({ valid: false, error: 'Phần mở rộng tệp không hợp lệ. Chỉ chấp nhận .jpg hoặc .jpeg.' });
        return;
      }

      const mime = (file.mimetype || '').toLowerCase();
      if (mime !== 'image/jpeg' && mime !== 'image/pjpeg') {
        res.status(400).json({ valid: false, error: `MIME type không hợp lệ (${mime || 'trống'}). Chỉ chấp nhận image/jpeg.` });
        return;
      }

      if (file.size <= 0 || file.size > MAX_RECOVERY_BYTES) {
        res.status(400).json({
          valid: false,
          error: `Dung lượng ảnh phải lớn hơn 0 byte và không vượt quá 1 MB (hiện tại: ${file.size} byte).`,
        });
        return;
      }

      if (!hasJpegMagicBytes(file.buffer)) {
        res.status(400).json({
          valid: false,
          error: 'Chữ ký nhị phân (magic bytes) không khớp định dạng JPEG (yêu cầu FF D8 FF). Tệp có thể bị giả mạo đuôi .jpg.',
        });
        return;
      }

      const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
      res.json({
        valid: true,
        fileName: file.originalname,
        extension: ext,
        mimeType: mime,
        sizeBytes: file.size,
        sha256,
        magicBytesHex: file.buffer.subarray(0, 3).toString('hex').toUpperCase(),
      });
    });
  });

  app.post('/api/recovery/verify-remote-url', requireStaffAuth, async (req: StaffAuthRequest, res: Response) => {
    if (!['super_admin', 'management_board'].includes(req.staffRole || '')) {
      res.status(403).json({ error: 'Bạn không có quyền xác minh URL khôi phục.' });
      return;
    }

    const rawUrl = String(req.body?.url || '').trim();
    const expectedSha256 = String(req.body?.expectedSha256 || '').trim().toLowerCase();
    const expectedSizeBytes = Number(req.body?.expectedSizeBytes || 0);

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ verified: false, error: 'Đường dẫn URL mới không hợp lệ.' });
      return;
    }

    // Strict allowlist pinned to this project's Firebase Storage bucket only
    const bucket = firebaseConfig.storageBucket;
    const isAllowedHost =
      parsed.protocol === 'https:' &&
      ((parsed.hostname === 'firebasestorage.googleapis.com' && parsed.pathname.includes(`/b/${bucket}/o/`)) ||
        (parsed.hostname === 'storage.googleapis.com' &&
          (parsed.pathname.startsWith(`/${bucket}/`) || parsed.pathname.includes(`/b/${bucket}/o/`))));

    if (!isAllowedHost) {
      res.status(400).json({
        verified: false,
        error: 'URL không thuộc Firebase Storage bucket của dự án nên bị từ chối xác minh.',
      });
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const resp = await fetch(parsed.toString(), { method: 'GET', signal: controller.signal });
      clearTimeout(timer);

      if (!resp.ok) {
        res.status(422).json({
          verified: false,
          httpStatus: resp.status,
          error: `URL ảnh mới không thể truy cập (HTTP ${resp.status}).`,
        });
        return;
      }

      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.startsWith('image/jpeg') && !contentType.startsWith('image/jpg')) {
        res.status(422).json({
          verified: false,
          httpStatus: resp.status,
          contentType,
          error: `Content-Type trả về không phải image/jpeg (nhận được: ${contentType || 'trống'}).`,
        });
        return;
      }

      const arrayBuf = await resp.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      if (buf.length === 0 || buf.length > MAX_RECOVERY_BYTES) {
        res.status(422).json({
          verified: false,
          sizeBytes: buf.length,
          error: `Dung lượng đọc lại từ Storage không hợp lệ (${buf.length} byte).`,
        });
        return;
      }

      if (!hasJpegMagicBytes(buf)) {
        res.status(422).json({
          verified: false,
          error: 'Nội dung đọc lại từ Storage không có magic bytes JPEG (FF D8 FF).',
        });
        return;
      }

      const actualSha256 = crypto.createHash('sha256').update(buf).digest('hex');
      if (expectedSha256 && actualSha256 !== expectedSha256) {
        res.status(422).json({
          verified: false,
          error: 'Mã kiểm tra SHA-256 của tệp trên Storage không khớp với ảnh gốc đã chọn.',
        });
        return;
      }

      if (expectedSizeBytes > 0 && buf.length !== expectedSizeBytes) {
        res.status(422).json({
          verified: false,
          error: `Dung lượng tệp trên Storage (${buf.length} byte) không khớp với ảnh gốc (${expectedSizeBytes} byte).`,
        });
        return;
      }

      res.json({
        verified: true,
        httpStatus: resp.status,
        contentType,
        sizeBytes: buf.length,
        sha256: actualSha256,
      });
    } catch {
      res.status(502).json({
        verified: false,
        error: 'Không thể đọc lại tệp từ Firebase Storage để xác minh toàn vẹn.',
      });
    }
  });

  // Ensure missing /api/* and /uploads/* never fall through to Vite SPA HTML in dev or prod
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      res.status(404).json({ error: 'Không tìm thấy tài nguyên.' });
      return;
    }
    next();
  });

  // Frontend serving (Vite dev middleware vs production dist)
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
        res.status(404).json({ error: 'Không tìm thấy tài nguyên.' });
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
