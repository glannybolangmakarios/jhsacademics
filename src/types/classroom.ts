export interface GoogleUserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}

export interface LoadingProgress {
  stage: 'idle' | 'courses' | 'details' | 'processing' | 'done' | 'error';
  message: string;
  current: number;
  total: number;
  percentage: number;
  currentCourseName?: string;
}

export type AssignmentStatusKey =
  | 'ASSIGNED'
  | 'MISSING'
  | 'TURNED_IN'
  | 'LATE'
  | 'GRADED'
  | 'RETURNED'
  | 'CLEAR'
  | 'INCOMPLETE';

export interface MissingAssignmentDetail {
  courseWorkId: string;
  title: string;
  dueDateText: string;
  alternateLink?: string;
  state: string;
}

export interface StudentAssignmentItem {
  courseWorkId: string;
  courseId: string;
  courseName: string;
  className: string;
  subjectName: string;
  title: string;
  description: string;
  dueDateText: string;
  dueTimestamp: number | null;
  creationTimestamp: number | null;
  maxPoints: number | null;
  assignedGrade: number | null;
  scorePercent: number | null;
  alternateLink: string;
  rawState: string;
  late: boolean;
  isCompleted: boolean;
  isMissing: boolean;
  isGraded: boolean;
  isReturned: boolean;
  statusLabel: string;
  statusKey: AssignmentStatusKey;
}

export interface StudentClearanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  studentPhotoUrl?: string;
  courseId: string;
  courseName: string;
  className: string;
  subjectName: string;
  primaryTeacherName: string;
  section: string;
  totalAssignments: number;
  turnedInCount: number;
  gradedCount: number;
  missingCount: number;
  lateCount: number;
  completionRate: number;
  overallScore: number | null;
  status: 'CLEAR' | 'PENDING';
  missingAssignments: MissingAssignmentDetail[];
  assignments: StudentAssignmentItem[];
}

export interface TeacherClearanceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  courseId: string;
  courseName: string;
  courseLink: string;
  section: string;
  studentCount: number;
  totalAssignments: number;
  totalTurnedIn: number;
  gradedCount: number;
  ungradedCount: number;
  gradingRate: number;
  status: 'CLEAR' | 'NEEDS_GRADING';
}

export interface TeacherSummaryRecord {
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  totalCourses: number;
  courseNames: string[];
  totalAssignments: number;
  totalTurnedIn: number;
  totalGraded: number;
  totalUngraded: number;
  overallGradingRate: number;
  status: 'CLEAR' | 'NEEDS_GRADING';
}

export interface AssignmentRecord {
  id: string;
  courseId: string;
  courseName: string;
  section: string;
  title: string;
  description: string;
  dueDateText: string;
  dueTimestamp: number | null;
  maxPoints: number | null;
  alternateLink: string;
  creationTime: string;
  totalStudents: number;
  turnedInCount: number;
  gradedCount: number;
  missingCount: number;
  ungradedCount: number;
}

export interface ClassroomSyncResult {
  studentRecords: StudentClearanceRecord[];
  teacherRecords: TeacherClearanceRecord[];
  teacherSummaries: TeacherSummaryRecord[];
  assignments: AssignmentRecord[];
  courseCount: number;
  studentCourseCount: number;
  teacherCourseCount: number;
  syncedAt: string;
}

export type AuthErrorCode =
  | 'auth/unauthorized-domain'
  | 'auth/popup-blocked'
  | 'auth/access-denied'
  | 'auth/oauth-mismatch'
  | 'auth/invalid-domain'
  | 'auth/popup-closed-by-user'
  | 'auth/unknown';

export interface AuthErrorInfo {
  code: AuthErrorCode;
  rawCode?: string;
  message: string;
}
