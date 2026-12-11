import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { AuthErrorCode, AuthErrorInfo, GoogleUserProfile } from '../types/classroom';

export const ALLOWED_DOMAIN = '@sekolahmakarios.id';

export const PRIVILEGED_TEACHER_EMAILS = new Set([
  'glanny.bolang@sekolahmakarios.id',
  'angela.sasongko@sekolahmakarios.id',
  'gilbert.hugo.simbolon@sekolahmakarios.id',
  'tabita.wahyu.apriliani@sekolahmakarios.id',
  'apris.modok@sekolahmakarios.id',
  'gomal.simbolon@sekolahmakarios.id',
  'helena.suzane@sekolahmakarios.id',
  'rolland.mauriths@sekolahmakarios.id',
  'astrid.sinambela@sekolahmakarios.id',
]);

export function isPrivilegedTeacher(email: string | null | undefined): boolean {
  if (!email) return false;
  return PRIVILEGED_TEACHER_EMAILS.has(email.trim().toLowerCase());
}

export const SCOPES = [
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.topics.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/drive.file',
];

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));
provider.setCustomParameters({
  hd: 'sekolahmakarios.id',
  prompt: 'select_account',
});

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function toUserProfile(user: User): GoogleUserProfile {
  return {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Pengguna Makarios',
    email: user.email || '',
    photoURL: user.photoURL,
  };
}

export function isAllowedDomain(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(ALLOWED_DOMAIN);
}

export function classifyAuthError(error: unknown): AuthErrorInfo {
  const err = error as { code?: string; message?: string };
  const rawCode = err?.code || '';
  const msg = (err?.message || '').toLowerCase();

  if (rawCode === 'auth/invalid-domain') {
    return {
      code: 'auth/invalid-domain',
      rawCode,
      message: err?.message || `Akses ditolak. Hanya akun dengan domain ${ALLOWED_DOMAIN} yang diizinkan masuk.`,
    };
  }

  if (rawCode === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
    return {
      code: 'auth/unauthorized-domain',
      rawCode,
      message: 'Domain aplikasi ini belum terdaftar di Authorized Domains pada Firebase Console.',
    };
  }

  if (
    rawCode === 'auth/popup-blocked' ||
    msg.includes('popup-blocked') ||
    msg.includes('popup blocked')
  ) {
    return {
      code: 'auth/popup-blocked',
      rawCode,
      message: 'Jendela popup login Google diblokir oleh browser Anda.',
    };
  }

  if (
    rawCode === 'auth/access-denied' ||
    msg.includes('access_denied') ||
    msg.includes('access-denied') ||
    msg.includes('403') ||
    msg.includes('test users')
  ) {
    return {
      code: 'auth/access-denied',
      rawCode,
      message: 'Akses ditolak (403). Akun Anda belum terdaftar sebagai Test User atau OAuth Consent Screen belum diset ke Internal.',
    };
  }

  if (
    rawCode === 'auth/invalid-credential' ||
    rawCode === 'auth/operation-not-allowed' ||
    msg.includes('oauth') ||
    msg.includes('client_id') ||
    msg.includes('client secret') ||
    msg.includes('redirect_uri_mismatch')
  ) {
    return {
      code: 'auth/oauth-mismatch',
      rawCode,
      message: 'Terjadi ketidaksesuaian konfigurasi OAuth Client ID / Client Secret antara Google Cloud Console dan Firebase.',
    };
  }

  if (rawCode === 'auth/popup-closed-by-user' || rawCode === 'auth/cancelled-popup-request') {
    return {
      code: 'auth/popup-closed-by-user',
      rawCode,
      message: 'Jendela login ditutup sebelum proses autentikasi selesai. Silakan coba lagi.',
    };
  }

  return {
    code: 'auth/unknown' as AuthErrorCode,
    rawCode,
    message: err?.message || 'Terjadi kesalahan saat proses login Google.',
  };
}

export const initAuth = (
  onAuthSuccess?: (user: GoogleUserProfile, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (!isAllowedDomain(user.email)) {
        cachedAccessToken = null;
        await auth.signOut();
        if (onAuthFailure) onAuthFailure();
        return;
      }

      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(toUserProfile(user), cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: GoogleUserProfile;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const email = result.user.email || '';

    if (!isAllowedDomain(email)) {
      cachedAccessToken = null;
      await auth.signOut();
      const domainError = new Error(
        `Email "${email}" tidak diizinkan. Hanya akun Google Workspace dengan domain ${ALLOWED_DOMAIN} yang dapat mengakses Makarios Clearance.`
      ) as Error & { code: string };
      domainError.code = 'auth/invalid-domain';
      throw domainError;
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal mendapatkan OAuth access token dari Google. Pastikan izin Google Classroom disetujui.');
    }

    cachedAccessToken = credential.accessToken;
    return {
      user: toUserProfile(result.user),
      accessToken: cachedAccessToken,
    };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logout = async (): Promise<void> => {
  cachedAccessToken = null;
  await auth.signOut();
};

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
