import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { auth } from '../firebase.ts';
import { DRIVE_OAUTH_SCOPES } from './validators.ts';

// Strictly in-memory OAuth access token cache — NEVER persisted to localStorage or sessionStorage.
let cachedDriveAccessToken: string | null = null;
let cachedDriveTokenUserUid: string | null = null;
let cachedDriveTokenExpiresAt = 0;

// Automatically wipe in-memory token whenever Firebase Auth user signs out or changes.
onAuthStateChanged(auth, (user: User | null) => {
  if (!user || (cachedDriveTokenUserUid && cachedDriveTokenUserUid !== user.uid)) {
    cachedDriveAccessToken = null;
    cachedDriveTokenUserUid = null;
    cachedDriveTokenExpiresAt = 0;
  }
});

function createDriveAuthProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_OAUTH_SCOPES) {
    provider.addScope(scope);
  }
  provider.setCustomParameters({
    prompt: 'consent',
    include_granted_scopes: 'true',
  });
  return provider;
}

export function getDriveAccessToken(): string | null {
  if (!cachedDriveAccessToken) return null;
  if (Date.now() >= cachedDriveTokenExpiresAt) {
    cachedDriveAccessToken = null;
    cachedDriveTokenUserUid = null;
    cachedDriveTokenExpiresAt = 0;
    return null;
  }
  if (!auth.currentUser || auth.currentUser.uid !== cachedDriveTokenUserUid) {
    cachedDriveAccessToken = null;
    cachedDriveTokenUserUid = null;
    cachedDriveTokenExpiresAt = 0;
    return null;
  }
  return cachedDriveAccessToken;
}

export function hasDriveAccessToken(): boolean {
  return Boolean(getDriveAccessToken());
}

export function clearDriveAccessToken(): void {
  cachedDriveAccessToken = null;
  cachedDriveTokenUserUid = null;
  cachedDriveTokenExpiresAt = 0;
}

/**
 * Initiates official Google Sign-In popup requesting ONLY the minimal drive.file scope.
 * Must be triggered directly by a user button click.
 */
export async function connectGoogleDriveWithPopup(): Promise<{
  user: User;
  accessToken: string;
}> {
  const provider = createDriveAuthProvider();
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken;
  if (!token) {
    throw new Error('Không nhận được mã truy cập Google Drive từ cửa sổ đăng nhập chính thức.');
  }
  cachedDriveAccessToken = token;
  cachedDriveTokenUserUid = result.user.uid;
  // Standard Google OAuth access tokens expire after ~3600s; refresh conservatively after 50 minutes
  cachedDriveTokenExpiresAt = Date.now() + 50 * 60 * 1000;
  return { user: result.user, accessToken: token };
}

export { DRIVE_OAUTH_SCOPES };
