import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import {
  classifyAuthError,
  getAccessToken,
  googleSignIn,
  initAuth,
  isPrivilegedTeacher,
  logout,
} from './services/auth';
import { syncClassroomData } from './services/classroom';
import {
  AuthErrorInfo,
  ClassroomSyncResult,
  GoogleUserProfile,
  LoadingProgress,
} from './types/classroom';
import { LoginScreen } from './components/LoginScreen';
import { Navbar } from './components/Navbar';
import { StudentClearanceTab } from './components/StudentClearanceTab';
import { TeacherGradingHubTab } from './components/TeacherGradingHubTab';
import { AssignmentTrackerTab } from './components/AssignmentTrackerTab';
import { StudentAnalyticsTab } from './components/StudentAnalyticsTab';
import { StudentMonthlyScoresTab } from './components/StudentMonthlyScoresTab';

type ActiveTab = 'student' | 'teacher' | 'assignment' | 'analytics' | 'scores';

export default function App() {
  const [user, setUser] = useState<GoogleUserProfile | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('student');
  const [syncData, setSyncData] = useState<ClassroomSyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [progress, setProgress] = useState<LoadingProgress>({
    stage: 'idle',
    message: '',
    current: 0,
    total: 0,
    percentage: 0,
  });

  const isSyncing =
    progress.stage === 'courses' ||
    progress.stage === 'details' ||
    progress.stage === 'processing';

  const runSync = useCallback(async (tokenOverride?: string) => {
    const token = tokenOverride || getAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }

    setSyncError(null);
    try {
      const result = await syncClassroomData(token, (p) => setProgress(p));
      setSyncData(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyinkronkan data Google Classroom.';
      setSyncError(message);
      setProgress({
        stage: 'error',
        message,
        current: 0,
        total: 0,
        percentage: 0,
      });
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (profile, token) => {
        setUser(profile);
        setNeedsAuth(false);
        setAuthError(null);
        runSync(token);
      },
      () => {
        setUser(null);
        setNeedsAuth(true);
      }
    );
    return () => unsubscribe();
  }, [runSync]);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const { user: profile, accessToken } = await googleSignIn();
      setUser(profile);
      setNeedsAuth(false);
      await runSync(accessToken);
    } catch (err) {
      setAuthError(classifyAuthError(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setSyncData(null);
    setSyncError(null);
    setProgress({ stage: 'idle', message: '', current: 0, total: 0, percentage: 0 });
    setNeedsAuth(true);
  };

  const isStudentAccount = !isPrivilegedTeacher(user?.email);

  useEffect(() => {
    if (user && isStudentAccount && activeTab !== 'analytics' && activeTab !== 'scores') {
      setActiveTab('analytics');
    }
  }, [user, isStudentAccount, activeTab]);

  if (needsAuth || !user) {
    return (
      <LoginScreen
        onLogin={handleLogin}
        isLoggingIn={isLoggingIn}
        authError={authError}
      />
    );
  }

  const studentCount = syncData?.studentRecords.length ?? 0;
  const teacherCount = syncData?.teacherSummaries.length ?? 0;

  return (
    <div className="min-h-screen bg-[#efd996] text-slate-900">
      <Navbar
        user={user}
        isSyncing={isSyncing}
        onSync={() => runSync()}
        onLogout={handleLogout}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Real-time LoadingProgress Bar */}
        {isSyncing && (
          <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-2xs">
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-4 h-4 text-amber-600 animate-spin shrink-0" />
                <p className="text-sm font-semibold text-slate-900 truncate">
                  {progress.message}
                </p>
              </div>
              <span className="text-xs font-mono-tabular font-semibold text-amber-700 shrink-0">
                {progress.percentage}%
              </span>
            </div>
            <div className="w-full h-2 bg-amber-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#FFC800] transition-all duration-300"
                style={{ width: `${progress.percentage}%` }}
              />
            </div>
            {progress.currentCourseName && (
              <p className="text-xs text-slate-500 mt-1.5 truncate">
                Memproses kelas: <span className="font-medium text-slate-700">{progress.currentCourseName}</span>
              </p>
            )}
          </div>
        )}

        {/* Sync Error Alert */}
        {syncError && !isSyncing && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div className="text-xs text-red-800">
              <p className="font-semibold text-red-900">Sinkronisasi Gagal</p>
              <p className="mt-0.5">{syncError}</p>
            </div>
          </div>
        )}

        {/* Navigation Tabs: Students ONLY see Student Analytics; Teachers see all 4 tabs */}
        <div className="border-b border-slate-200 no-print">
          <nav className="flex items-center gap-1 sm:gap-2 overflow-x-auto" aria-label="Navigasi Utama">
            {!isStudentAccount && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveTab('student')}
                  className={`relative px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 border-b-2 ${
                    activeTab === 'student'
                      ? 'border-[#FFC800] text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>Student Clearance</span>
                  <span className="font-mono-tabular text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                    {studentCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('teacher')}
                  className={`relative px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 border-b-2 ${
                    activeTab === 'teacher'
                      ? 'border-[#FFC800] text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>Teacher Grading Hub</span>
                  <span className="font-mono-tabular text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                    {teacherCount}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('assignment')}
                  className={`relative px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 border-b-2 ${
                    activeTab === 'assignment'
                      ? 'border-[#FFC800] text-slate-950'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span>Classroom Assignment Tracker</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`relative px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 border-b-2 ${
                activeTab === 'analytics'
                  ? 'border-[#FFC800] text-slate-950'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Student Analytics</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('scores')}
              className={`relative px-4 py-3 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-2 border-b-2 ${
                activeTab === 'scores'
                  ? 'border-[#FFC800] text-slate-950'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <span>Monthly Average Score</span>
            </button>
          </nav>
        </div>

        {/* Active Tab Content */}
        {!isStudentAccount && activeTab === 'student' && (
          <StudentClearanceTab
            records={syncData?.studentRecords ?? []}
            isSyncing={isSyncing}
          />
        )}

        {!isStudentAccount && activeTab === 'teacher' && (
          <TeacherGradingHubTab
            summaries={syncData?.teacherSummaries ?? []}
            records={syncData?.teacherRecords ?? []}
            assignments={syncData?.assignments ?? []}
            isSyncing={isSyncing}
          />
        )}

        {!isStudentAccount && activeTab === 'assignment' && (
          <AssignmentTrackerTab
            studentRecords={syncData?.studentRecords ?? []}
            isSyncing={isSyncing}
          />
        )}

        {activeTab === 'analytics' && (
          <StudentAnalyticsTab
            user={user}
            records={syncData?.studentRecords ?? []}
            isSyncing={isSyncing}
            isStudentAccount={isStudentAccount}
          />
        )}

        {activeTab === 'scores' && (
          <StudentMonthlyScoresTab
            user={user}
            records={syncData?.studentRecords ?? []}
            isSyncing={isSyncing}
            isStudentAccount={isStudentAccount}
          />
        )}
      </main>
    </div>
  );
}
