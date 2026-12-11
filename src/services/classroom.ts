import {
  AssignmentRecord,
  ClassroomSyncResult,
  LoadingProgress,
  MissingAssignmentDetail,
  StudentAssignmentItem,
  StudentClearanceRecord,
  TeacherClearanceRecord,
  TeacherSummaryRecord,
} from '../types/classroom';

const BASE_URL = 'https://classroom.googleapis.com/v1';

interface RawCourse {
  id: string;
  name: string;
  section?: string;
  courseState?: string;
  ownerId?: string;
  alternateLink?: string;
}

interface RawUserProfile {
  id: string;
  name?: { fullName?: string };
  emailAddress?: string;
  photoUrl?: string;
}

interface RawStudent {
  courseId: string;
  userId: string;
  profile?: RawUserProfile;
}

interface RawTeacher {
  courseId: string;
  userId: string;
  profile?: RawUserProfile;
}

interface RawDueDate {
  year?: number;
  month?: number;
  day?: number;
}

interface RawDueTime {
  hours?: number;
  minutes?: number;
}

interface RawCourseWork {
  id: string;
  courseId: string;
  title: string;
  description?: string;
  dueDate?: RawDueDate;
  dueTime?: RawDueTime;
  maxPoints?: number;
  alternateLink?: string;
  creationTime?: string;
  state?: string;
}

interface RawSubmission {
  id: string;
  courseId: string;
  courseWorkId: string;
  userId: string;
  state: 'NEW' | 'CREATED' | 'TURNED_IN' | 'RETURNED' | 'RECLAIMED_BY_STUDENT' | string;
  late?: boolean;
  assignedGrade?: number;
  draftGrade?: number;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  accessToken: string,
  maxRetries = 4
): Promise<Response> {
  let attempt = 0;
  while (true) {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const isTransient = response.status === 429 || response.status >= 500;
    if (!isTransient || attempt >= maxRetries) {
      return response;
    }

    const baseDelay = 800 * Math.pow(2, attempt);
    const jitter = Math.floor(Math.random() * 300);
    await sleep(baseDelay + jitter);
    attempt += 1;
  }
}

async function fetchPaginated<T>(
  url: string,
  accessToken: string,
  listKey: string
): Promise<T[]> {
  const results: T[] = [];
  let pageToken: string | undefined;

  do {
    const separator = url.includes('?') ? '&' : '?';
    const pagedUrl = pageToken
      ? `${url}${separator}pageToken=${encodeURIComponent(pageToken)}`
      : url;

    const response = await fetchWithRetry(pagedUrl, accessToken);

    if (response.status === 401) {
      throw new Error('Sesi token Google Anda telah berakhir. Silakan keluar dan masuk kembali.');
    }

    if (response.status === 403 || response.status === 404) {
      // Some courses may restrict access to rosters/submissions depending on role
      return results;
    }

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Gagal memuat data Classroom (${response.status}): ${errText.slice(0, 140)}`);
    }

    const data = await response.json();
    const items = data[listKey];
    if (Array.isArray(items)) {
      results.push(...items);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return results;
}

function formatDueDate(dueDate?: RawDueDate, dueTime?: RawDueTime): {
  text: string;
  timestamp: number | null;
} {
  if (!dueDate?.year || !dueDate?.month || !dueDate?.day) {
    return { text: 'Tanpa tenggat', timestamp: null };
  }

  const hours = dueTime?.hours ?? 23;
  const minutes = dueTime?.minutes ?? 59;
  const dateObj = new Date(Date.UTC(dueDate.year, dueDate.month - 1, dueDate.day, hours, minutes));

  const formattedDate = dateObj.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = dateObj.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    text: `${formattedDate}, ${formattedTime}`,
    timestamp: dateObj.getTime(),
  };
}

export async function syncClassroomData(
  accessToken: string,
  onProgress: (progress: LoadingProgress) => void
): Promise<ClassroomSyncResult> {
  onProgress({
    stage: 'courses',
    message: 'Mengambil daftar kelas aktif yang diikuti oleh akun Anda...',
    current: 0,
    total: 1,
    percentage: 5,
  });

  const [teacherCourses, studentCourses] = await Promise.all([
    fetchPaginated<RawCourse>(
      `${BASE_URL}/courses?courseStates=ACTIVE&teacherId=me&pageSize=100`,
      accessToken,
      'courses'
    ),
    fetchPaginated<RawCourse>(
      `${BASE_URL}/courses?courseStates=ACTIVE&studentId=me&pageSize=100`,
      accessToken,
      'courses'
    ),
  ]);

  const uniqueCourseMap = new Map<string, RawCourse>();
  for (const course of [...teacherCourses, ...studentCourses]) {
    if (!uniqueCourseMap.has(course.id)) {
      uniqueCourseMap.set(course.id, course);
    }
  }
  const courses = Array.from(uniqueCourseMap.values());

  if (courses.length === 0) {
    onProgress({
      stage: 'done',
      message: 'Sinkronisasi selesai. Tidak ditemukan kelas aktif.',
      current: 0,
      total: 0,
      percentage: 100,
    });

    return {
      studentRecords: [],
      teacherRecords: [],
      teacherSummaries: [],
      assignments: [],
      courseCount: 0,
      studentCourseCount: studentCourses.length,
      teacherCourseCount: teacherCourses.length,
      syncedAt: new Date().toISOString(),
    };
  }

  const studentRecords: StudentClearanceRecord[] = [];
  const teacherRecords: TeacherClearanceRecord[] = [];
  const assignments: AssignmentRecord[] = [];

  const teacherSummaryMap = new Map<
    string,
    {
      teacherId: string;
      teacherName: string;
      teacherEmail: string;
      courseNames: Set<string>;
      totalAssignments: number;
      totalTurnedIn: number;
      totalGraded: number;
      totalUngraded: number;
    }
  >();

  let processedCourses = 0;
  const CONCURRENCY = 2;

  for (let i = 0; i < courses.length; i += CONCURRENCY) {
    const batch = courses.slice(i, i + CONCURRENCY);

    await Promise.all(
      batch.map(async (course) => {
        const [students, teachers, courseWorkList, submissions] = await Promise.all([
          fetchPaginated<RawStudent>(
            `${BASE_URL}/courses/${course.id}/students?pageSize=100`,
            accessToken,
            'students'
          ),
          fetchPaginated<RawTeacher>(
            `${BASE_URL}/courses/${course.id}/teachers?pageSize=100`,
            accessToken,
            'teachers'
          ),
          fetchPaginated<RawCourseWork>(
            `${BASE_URL}/courses/${course.id}/courseWork?courseWorkStates=PUBLISHED&pageSize=100`,
            accessToken,
            'courseWork'
          ),
          fetchPaginated<RawSubmission>(
            `${BASE_URL}/courses/${course.id}/courseWork/-/studentSubmissions?pageSize=100`,
            accessToken,
            'studentSubmissions'
          ),
        ]);

        // Index submissions by studentId and by courseWorkId
        const submissionsByStudent = new Map<string, Map<string, RawSubmission>>();
        const submissionsByWork = new Map<string, RawSubmission[]>();

        for (const sub of submissions) {
          if (!submissionsByStudent.has(sub.userId)) {
            submissionsByStudent.set(sub.userId, new Map());
          }
          submissionsByStudent.get(sub.userId)!.set(sub.courseWorkId, sub);

          if (!submissionsByWork.has(sub.courseWorkId)) {
            submissionsByWork.set(sub.courseWorkId, []);
          }
          submissionsByWork.get(sub.courseWorkId)!.push(sub);
        }

        const totalAssignments = courseWorkList.length;
        const className = course.section?.trim() || course.name;
        const subjectName = course.name;
        const nowTs = Date.now();
        const primaryTeacherObj =
          (course.ownerId
            ? teachers.find((t) => t.userId === course.ownerId)
            : teachers[0]) || teachers[0];
        const primaryTeacherName =
          primaryTeacherObj?.profile?.name?.fullName || 'Guru Pengampu';

        // 1. Build StudentClearanceRecord per student in this course
        for (const student of students) {
          const studentSubs = submissionsByStudent.get(student.userId) || new Map();
          let turnedInCount = 0;
          let gradedCount = 0;
          let missingCount = 0;
          let lateCount = 0;
          let earnedPoints = 0;
          let possiblePoints = 0;
          const missingAssignments: MissingAssignmentDetail[] = [];
          const studentAssignments: StudentAssignmentItem[] = [];

          for (const cw of courseWorkList) {
            const sub = studentSubs.get(cw.id);
            const rawState = sub?.state || 'NEW';
            const due = formatDueDate(cw.dueDate, cw.dueTime);
            const creationTimestamp = cw.creationTime ? Date.parse(cw.creationTime) : null;
            const late = Boolean(sub?.late);
            const isReturned = rawState === 'RETURNED';
            const assignedGrade =
              typeof sub?.assignedGrade === 'number' ? sub.assignedGrade : null;
            const isGraded = isReturned || assignedGrade !== null;
            const isCompleted = rawState === 'TURNED_IN' || rawState === 'RETURNED';
            const isPastDue = due.timestamp !== null && due.timestamp < nowTs;
            const isMissing = !isCompleted && (isPastDue || late);

            if (late) {
              lateCount += 1;
            }

            let scorePercent: number | null = null;
            if (assignedGrade !== null && typeof cw.maxPoints === 'number' && cw.maxPoints > 0) {
              earnedPoints += assignedGrade;
              possiblePoints += cw.maxPoints;
              scorePercent = Math.round((assignedGrade / cw.maxPoints) * 100);
            }

            let statusKey: StudentAssignmentItem['statusKey'] = 'ASSIGNED';
            let statusLabel = 'Ditugaskan';

            if (isReturned) {
              statusKey = 'RETURNED';
              statusLabel = 'Dikembalikan';
            } else if (isGraded) {
              statusKey = 'GRADED';
              statusLabel = 'Sudah Dinilai';
            } else if (isCompleted && late) {
              statusKey = 'LATE';
              statusLabel = 'Terlambat';
            } else if (isCompleted) {
              statusKey = 'TURNED_IN';
              statusLabel = 'Diserahkan';
            } else if (isMissing) {
              statusKey = 'MISSING';
              statusLabel = 'Missing';
            } else {
              statusKey = 'ASSIGNED';
              statusLabel = 'Ditugaskan';
            }

            studentAssignments.push({
              courseWorkId: cw.id,
              courseId: course.id,
              courseName: course.name,
              className,
              subjectName,
              title: cw.title,
              description: cw.description || '',
              dueDateText: due.text,
              dueTimestamp: due.timestamp,
              creationTimestamp: Number.isNaN(creationTimestamp) ? null : creationTimestamp,
              maxPoints: cw.maxPoints ?? null,
              assignedGrade,
              scorePercent,
              alternateLink: cw.alternateLink || '',
              rawState,
              late,
              isCompleted,
              isMissing,
              isGraded,
              isReturned,
              statusLabel,
              statusKey,
            });

            if (isCompleted) {
              turnedInCount += 1;
              if (isGraded) {
                gradedCount += 1;
              }
            } else {
              missingCount += 1;
              missingAssignments.push({
                courseWorkId: cw.id,
                title: cw.title,
                dueDateText: due.text,
                alternateLink: cw.alternateLink,
                state: rawState,
              });
            }
          }

          const completionRate =
            totalAssignments > 0
              ? Math.round((turnedInCount / totalAssignments) * 100)
              : 100;

          const overallScore =
            possiblePoints > 0 ? Math.round((earnedPoints / possiblePoints) * 100) : null;

          studentRecords.push({
            id: `${course.id}_${student.userId}`,
            studentId: student.userId,
            studentName: student.profile?.name?.fullName || 'Siswa Tanpa Nama',
            studentEmail: student.profile?.emailAddress || '-',
            studentPhotoUrl: student.profile?.photoUrl
              ? student.profile.photoUrl.startsWith('//')
                ? `https:${student.profile.photoUrl}`
                : student.profile.photoUrl
              : undefined,
            courseId: course.id,
            courseName: course.name,
            className,
            subjectName,
            primaryTeacherName,
            section: course.section || '',
            totalAssignments,
            turnedInCount,
            gradedCount,
            missingCount,
            lateCount,
            completionRate,
            overallScore,
            status: missingCount === 0 ? 'CLEAR' : 'PENDING',
            missingAssignments,
            assignments: studentAssignments,
          });
        }

        // 2. Build AssignmentRecord per courseWork
        let courseTotalTurnedIn = 0;
        let courseTotalGraded = 0;
        let courseTotalUngraded = 0;

        for (const cw of courseWorkList) {
          const workSubs = submissionsByWork.get(cw.id) || [];
          let turnedInCount = 0;
          let gradedCount = 0;
          let ungradedCount = 0;

          for (const sub of workSubs) {
            if (sub.state === 'TURNED_IN' || sub.state === 'RETURNED') {
              turnedInCount += 1;
              if (sub.state === 'RETURNED' || typeof sub.assignedGrade === 'number') {
                gradedCount += 1;
              } else {
                ungradedCount += 1;
              }
            }
          }

          courseTotalTurnedIn += turnedInCount;
          courseTotalGraded += gradedCount;
          courseTotalUngraded += ungradedCount;

          const missingCount = Math.max(0, students.length - turnedInCount);
          const due = formatDueDate(cw.dueDate, cw.dueTime);

          assignments.push({
            id: `${course.id}_${cw.id}`,
            courseId: course.id,
            courseName: course.name,
            section: course.section || '',
            title: cw.title,
            description: cw.description || '',
            dueDateText: due.text,
            dueTimestamp: due.timestamp,
            maxPoints: cw.maxPoints ?? null,
            alternateLink: cw.alternateLink || '',
            creationTime: cw.creationTime || '',
            totalStudents: students.length,
            turnedInCount,
            gradedCount,
            missingCount,
            ungradedCount,
          });
        }

        // 3. Build TeacherClearanceRecord & aggregate into TeacherSummaryRecord (Primary Teacher ONLY)
        const gradingRate =
          courseTotalTurnedIn > 0
            ? Math.round((courseTotalGraded / courseTotalTurnedIn) * 100)
            : 100;

        const primaryTeachers = course.ownerId
          ? teachers.filter((t) => t.userId === course.ownerId)
          : teachers.slice(0, 1);
        const resolvedPrimaryTeachers =
          primaryTeachers.length > 0 ? primaryTeachers : teachers.slice(0, 1);

        for (const teacher of resolvedPrimaryTeachers) {
          const teacherName = teacher.profile?.name?.fullName || 'Guru Tanpa Nama';
          const teacherEmail = teacher.profile?.emailAddress || '-';

          teacherRecords.push({
            id: `${course.id}_${teacher.userId}`,
            teacherId: teacher.userId,
            teacherName,
            teacherEmail,
            courseId: course.id,
            courseName: course.name,
            courseLink: course.alternateLink || `https://classroom.google.com/c/${course.id}`,
            section: course.section || '',
            studentCount: students.length,
            totalAssignments,
            totalTurnedIn: courseTotalTurnedIn,
            gradedCount: courseTotalGraded,
            ungradedCount: courseTotalUngraded,
            gradingRate,
            status: courseTotalUngraded === 0 ? 'CLEAR' : 'NEEDS_GRADING',
          });

          const existing = teacherSummaryMap.get(teacher.userId);
          if (existing) {
            existing.courseNames.add(course.name);
            existing.totalAssignments += totalAssignments;
            existing.totalTurnedIn += courseTotalTurnedIn;
            existing.totalGraded += courseTotalGraded;
            existing.totalUngraded += courseTotalUngraded;
          } else {
            teacherSummaryMap.set(teacher.userId, {
              teacherId: teacher.userId,
              teacherName,
              teacherEmail,
              courseNames: new Set([course.name]),
              totalAssignments,
              totalTurnedIn: courseTotalTurnedIn,
              totalGraded: courseTotalGraded,
              totalUngraded: courseTotalUngraded,
            });
          }
        }

        processedCourses += 1;
        const pct = Math.min(95, Math.round(10 + (processedCourses / courses.length) * 85));
        onProgress({
          stage: 'details',
          message: `Menyinkronkan kelas ${processedCourses} dari ${courses.length}...`,
          current: processedCourses,
          total: courses.length,
          percentage: pct,
          currentCourseName: course.name,
        });
      })
    );
  }

  onProgress({
    stage: 'processing',
    message: 'Menyusun rekap Student Clearance & Teacher Grading Hub...',
    current: courses.length,
    total: courses.length,
    percentage: 98,
  });

  const teacherSummaries: TeacherSummaryRecord[] = Array.from(teacherSummaryMap.values())
    .map((item) => {
      const overallGradingRate =
        item.totalTurnedIn > 0
          ? Math.round((item.totalGraded / item.totalTurnedIn) * 100)
          : 100;
      return {
        teacherId: item.teacherId,
        teacherName: item.teacherName,
        teacherEmail: item.teacherEmail,
        totalCourses: item.courseNames.size,
        courseNames: Array.from(item.courseNames).sort(),
        totalAssignments: item.totalAssignments,
        totalTurnedIn: item.totalTurnedIn,
        totalGraded: item.totalGraded,
        totalUngraded: item.totalUngraded,
        overallGradingRate,
        status: item.totalUngraded === 0 ? ('CLEAR' as const) : ('NEEDS_GRADING' as const),
      };
    })
    .sort((a, b) => b.totalUngraded - a.totalUngraded || a.teacherName.localeCompare(b.teacherName));

  studentRecords.sort(
    (a, b) => b.missingCount - a.missingCount || a.studentName.localeCompare(b.studentName)
  );
  teacherRecords.sort(
    (a, b) => b.ungradedCount - a.ungradedCount || a.teacherName.localeCompare(b.teacherName)
  );
  assignments.sort((a, b) => (b.dueTimestamp || 0) - (a.dueTimestamp || 0));

  onProgress({
    stage: 'done',
    message: `Sinkronisasi selesai (${courses.length} kelas aktif).`,
    current: courses.length,
    total: courses.length,
    percentage: 100,
  });

  return {
    studentRecords,
    teacherRecords,
    teacherSummaries,
    assignments,
    courseCount: courses.length,
    studentCourseCount: studentCourses.length,
    teacherCourseCount: teacherCourses.length,
    syncedAt: new Date().toISOString(),
  };
}
