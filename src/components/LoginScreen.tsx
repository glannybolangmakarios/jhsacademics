import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  Settings,
} from 'lucide-react';
import makariosLogo from '../../makarioslogo.png';
import { FIREBASE_PROJECT_ID } from '../services/auth';
import { AuthErrorInfo } from '../types/classroom';

interface LoginScreenProps {
  onLogin: () => Promise<void>;
  isLoggingIn: boolean;
  authError: AuthErrorInfo | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  isLoggingIn,
  authError,
}) => {
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [copiedHost, setCopiedHost] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  const copyHostname = () => {
    if (!currentHost) return;
    navigator.clipboard?.writeText(currentHost);
    setCopiedHost(true);
    setTimeout(() => setCopiedHost(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#efd996] flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 shadow-sm">
        {/* Brand Header: Logo + 2 Exact Lines */}
        <div className="flex flex-col items-center text-center">
          {!logoError ? (
            <img
              src={makariosLogo}
              alt="Makarios Junior High School Logo"
              onError={() => setLogoError(true)}
              className="w-28 h-28 object-contain mb-5 select-none"
            />
          ) : (
            <div className="w-16 h-16 rounded-xl bg-[#FFC800] text-slate-950 font-extrabold text-2xl flex items-center justify-center shadow-xs mb-5 select-none">
              M
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 uppercase">
            MAKARIOS JUNIOR HIGH SCHOOL
          </h1>
          <p className="mt-1.5 text-sm sm:text-base font-medium text-slate-600">
            Academic Clearance and Progress Tracker
          </p>
        </div>

        {/* Official-styled Sign in with Google Button */}
        <div className="mt-8">
          <button
            type="button"
            onClick={onLogin}
            disabled={isLoggingIn}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-800 font-semibold text-sm border border-slate-300 rounded-xl shadow-2xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC800]"
          >
            {isLoggingIn ? (
              <span className="w-5 h-5 border-2 border-slate-300 border-t-slate-800 rounded-full animate-spin" />
            ) : (
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 shrink-0"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            )}
            <span>{isLoggingIn ? 'Menghubungkan ke Google...' : 'Sign in with Google'}</span>
          </button>
        </div>

        <p className="mt-10 text-center text-xs italic text-slate-500">
          *This app is developed by Glanny E Bolang
        </p>

        {/* Automatic Troubleshooting Error Box */}
        {authError && (
          <div className="mt-6 bg-red-50 border border-red-200 rounded-xl p-4 text-left">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-red-900">
                  Login Gagal {authError.rawCode ? `(${authError.rawCode})` : ''}
                </p>
                <p className="text-xs text-red-700 mt-1 leading-relaxed">
                  {authError.message}
                </p>

                {/* Specific Troubleshooting Steps */}
                {authError.code === 'auth/unauthorized-domain' && (
                  <div className="mt-3 pt-3 border-t border-red-200/80 text-xs text-red-900 space-y-1.5">
                    <p className="font-semibold">Panduan Perbaikan (auth/unauthorized-domain):</p>
                    <ol className="list-decimal list-inside space-y-1 text-red-800">
                      <li>
                        Buka <strong>Firebase Console</strong> → Project{' '}
                        <code className="font-mono-tabular bg-red-100 px-1 rounded">
                          {FIREBASE_PROJECT_ID}
                        </code>
                      </li>
                      <li>
                        Masuk ke <strong>Authentication → Settings → Authorized domains</strong>.
                      </li>
                      <li>Klik <strong>Add domain</strong> lalu tambahkan domain berikut:</li>
                    </ol>
                    <div className="flex items-center justify-between gap-2 bg-white border border-red-200 rounded-lg px-2.5 py-1.5 mt-1">
                      <code className="text-xs font-mono-tabular text-slate-800 truncate">
                        {currentHost}
                      </code>
                      <button
                        type="button"
                        onClick={copyHostname}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 shrink-0 cursor-pointer"
                      >
                        {copiedHost ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>{copiedHost ? 'Disalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {authError.code === 'auth/popup-blocked' && (
                  <div className="mt-3 pt-3 border-t border-red-200/80 text-xs text-red-900 space-y-1.5">
                    <p className="font-semibold">Panduan Perbaikan (auth/popup-blocked):</p>
                    <ol className="list-decimal list-inside space-y-1 text-red-800">
                      <li>Klik ikon <strong>Popup Diblokir</strong> di sebelah kanan address bar browser.</li>
                      <li>Pilih <strong>Always allow pop-ups and redirects</strong> untuk situs ini.</li>
                      <li>Klik kembali tombol <strong>Sign in with Google</strong>.</li>
                    </ol>
                  </div>
                )}

                {authError.code === 'auth/access-denied' && (
                  <div className="mt-3 pt-3 border-t border-red-200/80 text-xs text-red-900 space-y-1.5">
                    <p className="font-semibold">Panduan Perbaikan (403 / auth/access-denied):</p>
                    <ol className="list-decimal list-inside space-y-1 text-red-800">
                      <li>Buka <strong>Google Cloud Console → APIs & Services → OAuth consent screen</strong>.</li>
                      <li>
                        Jika status <strong>Testing (External)</strong>, tambahkan email{' '}
                        <code className="font-mono-tabular bg-red-100 px-1 rounded">@sekolahmakarios.id</code> ke bagian <strong>Test users</strong>.
                      </li>
                      <li>
                        Atau ubah <strong>User Type</strong> menjadi <strong>Internal</strong> agar seluruh pengguna organisasi{' '}
                        <code className="font-mono-tabular bg-red-100 px-1 rounded">sekolahmakarios.id</code> dapat login otomatis.
                      </li>
                    </ol>
                  </div>
                )}

                {authError.code === 'auth/oauth-mismatch' && (
                  <div className="mt-3 pt-3 border-t border-red-200/80 text-xs text-red-900 space-y-1.5">
                    <p className="font-semibold">Panduan Perbaikan (OAuth Client ID / Secret Mismatch):</p>
                    <ol className="list-decimal list-inside space-y-1 text-red-800">
                      <li>Buka <strong>Google Cloud Console → APIs & Services → Credentials</strong>.</li>
                      <li>Salin <strong>Web Client ID</strong> dan <strong>Client Secret</strong> yang aktif.</li>
                      <li>
                        Buka <strong>Firebase Console → Authentication → Sign-in method → Google → Web SDK configuration</strong> dan pastikan Client ID & Secret sama persis.
                      </li>
                    </ol>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Google Cloud Console Setup Guide */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowSetupGuide((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              Panduan Setting Google Cloud Console (@sekolahmakarios.id)
            </span>
            {showSetupGuide ? (
              <ChevronUp className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showSetupGuide && (
            <div className="mt-3 bg-slate-50 border border-slate-200/80 rounded-xl p-4 text-xs text-slate-700 space-y-2.5 leading-relaxed">
              <div>
                <p className="font-semibold text-slate-900">1. Aktifkan API di Google Cloud Console</p>
                <p className="text-slate-600">
                  Project: <code className="font-mono-tabular text-slate-800">{FIREBASE_PROJECT_ID}</code> — pastikan{' '}
                  <strong>Google Classroom API</strong>, <strong>Google Sheets API</strong>, dan{' '}
                  <strong>Google Drive API</strong> berstatus Enabled.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">2. Batasi Domain di OAuth Consent Screen</p>
                <p className="text-slate-600">
                  Pilih <strong>User Type: Internal</strong> (khusus Google Workspace{' '}
                  <code className="font-mono-tabular text-slate-800">sekolahmakarios.id</code>) agar hanya akun sekolah yang bisa masuk tanpa perlu verifikasi publik.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-900">3. Authorized Domains (Firebase Auth)</p>
                <p className="text-slate-600">
                  Pastikan domain <code className="font-mono-tabular text-slate-800">{currentHost}</code> terdaftar di{' '}
                  <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
