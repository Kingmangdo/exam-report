import { supabase } from './supabase.js';
import { withGrade } from '../utils/grade.js';

export class Statistics {
  // 학생별 통계
  static async getStudentStatistics(studentId, startDate = null, endDate = null) {
    let query = supabase
      .from('scores')
      .select('exam_date, rt_score, word_score, assignment_score, attitude_score, total_score, average_score, class_average')
      .eq('student_id', studentId)
      .order('exam_date', { ascending: true });

    if (startDate && endDate) {
      query = query.gte('exam_date', startDate).lte('exam_date', endDate);
    }

    const { data: scores, error } = await query;
    if (error) throw new Error(error.message);

    if (!scores || scores.length === 0) {
      return {
        student_id: studentId,
        total_exams: 0,
        average_scores: {
          rt: 0,
          word: 0,
          assignment: 0,
          attitude: 0,
          total: 0,
          average: 0
        },
        trend: 'no_data',
        scores: []
      };
    }

    const rtSum = scores.reduce((sum, s) => sum + (s.rt_score || 0), 0);
    const wordSum = scores.reduce((sum, s) => sum + (s.word_score || 0), 0);
    const assignmentSum = scores.reduce((sum, s) => sum + (s.assignment_score || 0), 0);
    const attitudeSum = scores.reduce((sum, s) => sum + (s.attitude_score || 0), 0);
    const totalSum = scores.reduce((sum, s) => sum + (s.total_score || 0), 0);
    const averageSum = scores.reduce((sum, s) => sum + (s.average_score || 0), 0);

    const count = scores.length;

    let trend = 'stable';
    if (scores.length >= 2) {
      const recent = scores[scores.length - 1].average_score;
      const previous = scores[scores.length - 2].average_score;
      if (recent > previous) {
        trend = 'up';
      } else if (recent < previous) {
        trend = 'down';
      }
    }

    return {
      student_id: studentId,
      total_exams: count,
      average_scores: {
        rt: Math.round((rtSum / count) * 100) / 100,
        word: Math.round((wordSum / count) * 100) / 100,
        assignment: Math.round((assignmentSum / count) * 100) / 100,
        attitude: Math.round((attitudeSum / count) * 100) / 100,
        total: Math.round((totalSum / count) * 100) / 100,
        average: Math.round((averageSum / count) * 100) / 100
      },
      trend,
      scores
    };
  }

  // 반별 통계
  static async getClassStatistics(className, examDate = null) {
    let query = supabase
      .from('scores')
      .select('student_id, exam_date, rt_score, word_score, assignment_score, attitude_score, total_score, average_score, class_average, students!inner(name)')
      .eq('students.class_name', className)
      .order('exam_date', { ascending: false })
      .order('name', { foreignTable: 'students', ascending: true });

    if (examDate) {
      query = query.eq('exam_date', examDate);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const scores = (data || []).map(row => ({
      student_id: row.student_id,
      student_name: row.students?.name,
      exam_date: row.exam_date,
      rt_score: row.rt_score,
      word_score: row.word_score,
      assignment_score: row.assignment_score,
      attitude_score: row.attitude_score,
      total_score: row.total_score,
      average_score: row.average_score,
      class_average: row.class_average
    }));

    if (scores.length === 0) {
      return {
        class_name: className,
        total_students: 0,
        total_exams: 0,
        class_average: 0,
        scores: []
      };
    }

    const uniqueDates = [...new Set(scores.map(s => s.exam_date))];
    const classAverages = uniqueDates.map(date => {
      const dateScores = scores.filter(s => s.exam_date === date);
      const avg = dateScores.reduce((sum, s) => sum + (s.average_score || 0), 0) / dateScores.length;
      return { date, average: Math.round(avg * 100) / 100 };
    });

    const overallAverage = scores.reduce((sum, s) => sum + (s.average_score || 0), 0) / scores.length;

    return {
      class_name: className,
      total_students: new Set(scores.map(s => s.student_id)).size,
      total_exams: scores.length,
      class_average: Math.round(overallAverage * 100) / 100,
      class_averages_by_date: classAverages,
      scores
    };
  }

  // 전체 통계 (대시보드용)
  static async getOverallStatistics() {
    const { count: totalStudents, error: studentsError } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true });
    if (studentsError) throw new Error(studentsError.message);

    const { count: totalScores, error: scoresError } = await supabase
      .from('scores')
      .select('*', { count: 'exact', head: true });
    if (scoresError) throw new Error(scoresError.message);

      const kstTime = new Date(new Date().getTime() + (9 * 60 * 60 * 1000));
      const today = kstTime.toISOString().split('T')[0].slice(2).replace(/-/g, '-');
    const { count: todayScores, error: todayError } = await supabase
      .from('scores')
      .select('*', { count: 'exact', head: true })
      .eq('exam_date', today);
    if (todayError) throw new Error(todayError.message);

    const recentStart = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: recentScores, error: recentError } = await supabase
      .from('scores')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', recentStart);
    if (recentError) throw new Error(recentError.message);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
    
    const { count: todaySends, error: sendsError } = await supabase
      .from('kakao_send_history')
      .select('*', { count: 'exact', head: true })
      .eq('send_status', 'success')
      .gte('send_at', startOfToday.toISOString())
      .lt('send_at', startOfTomorrow.toISOString());
    if (sendsError) throw new Error(sendsError.message);

    // 오늘 등원해야 하는 총원 (반이 배정된 학생 수)
    const { count: attendingStudents, error: attendingError } = await supabase
      .from('students')
      .select('*', { count: 'exact', head: true })
      .not('class_name', 'is', null)
      .not('class_name', 'eq', '');
    if (attendingError) throw new Error(attendingError.message);

    return {
      total_students: totalStudents || 0,
      attending_students: attendingStudents || 0,
      today_scores: todayScores || 0,
      today_sends: todaySends || 0
    };
  }

  // 이달의 단어왕: 중등 TOP 3, 고등 TOP 3 (이번 달 누적 맞힌 단어 개수 순)
  // - 첫 시험 점수만 센다. 재시험 표시된 시험, 해당없음(면제) 시험, 결석은 제외한다.
  // - 동점이면 시험 횟수가 적은 학생이 앞선다.
  static async getWordKings() {
    const kstTime = new Date(new Date().getTime() + (9 * 60 * 60 * 1000));
    const year = kstTime.getFullYear().toString().slice(2);
    const month = String(kstTime.getMonth() + 1).padStart(2, '0');
    // exam_date 포맷이 "26-07-17" 형태이므로 "26-07-"로 시작하는 데이터 조회
    const monthPrefix = `${year}-${month}-`;

    const { data: scores, error } = await supabase
      .from('scores')
      .select(`
        word_correct,
        word_details,
        average_score,
        students!inner(
          id, name, grade, grade_seq, grade_base_year, status
        )
      `)
      .like('exam_date', `${monthPrefix}%`)
      .gt('average_score', 0); // 결석 데이터 제외

    if (error) throw new Error(error.message);

    // 학교급: 자동 상승이 반영된 현재 학년으로 구분한다. (초등, 학년 미정 학생은 순위에서 제외)
    const levelOf = (student) => {
      const level = withGrade(student).school_level;
      return level === '중등' || level === '고등' ? level : '';
    };

    // 한 성적 행에서 맞힌 개수: 재시험·해당없음 시험은 빼고 첫 점수만 더한다.
    const countCorrect = (row) => {
      const details = Array.isArray(row.word_details) ? row.word_details : [];
      if (!details.length) return { correct: Number(row.word_correct) || 0, counted: Number(row.word_correct) > 0 ? 1 : 0 };
      let correct = 0;
      let counted = 0;
      details.forEach(d => {
        if (d.exempt || d.retest) return;
        correct += Number(d.correct) || 0;
        counted++;
      });
      return { correct, counted };
    };

    const stats = {};
    scores.forEach(row => {
      const student = row.students;
      if (student.status === 'withdrawn') return; // 퇴원생 제외
      const level = levelOf(student);
      if (!level) return;

      const { correct, counted } = countCorrect(row);
      if (!counted) return; // 집계할 시험이 없는 행(전부 재시험·면제)

      if (!stats[student.id]) {
        stats[student.id] = {
          name: student.name,
          level,
          grade: withGrade(student).grade_label,
          correct: 0,
          tests: 0
        };
      }
      stats[student.id].correct += correct;
      stats[student.id].tests += 1;
    });

    const rank = (level) =>
      Object.values(stats)
        .filter(s => s.level === level)
        .sort((a, b) => b.correct - a.correct || a.tests - b.tests || a.name.localeCompare(b.name, 'ko'))
        .slice(0, 3)
        .map((s, i) => ({ rank: i + 1, name: s.name, grade: s.grade, correct: s.correct, tests: s.tests }));

    return {
      middleSchool: rank('중등'),
      highSchool: rank('고등'),
      // 화면에서 "데이터 없음"의 이유를 보여 주기 위한 정보
      scoreCount: scores.length,
      studentCount: Object.keys(stats).length,
      monthLabel: `${year}년 ${month}월`
    };
  }

  // 반별 상담 현황: 재원생 중 마지막 상담이 30일 넘은 학생, 상담 기록이 없는 학생 수
  static async getCounselingStatus(staleDays = 30) {
    const [studentsRes, classesRes, logsRes] = await Promise.all([
      supabase.from('students').select('id, class_name').eq('status', 'active').not('class_name', 'is', null),
      supabase.from('classes').select('name, teacher_name'),
      supabase.from('counseling_logs').select('student_id, consultation_date')
    ]);
    if (studentsRes.error) throw new Error(studentsRes.error.message);
    if (classesRes.error) throw new Error(classesRes.error.message);
    if (logsRes.error) throw new Error(logsRes.error.message);

    const lastByStudent = new Map();
    (logsRes.data || []).forEach(l => {
      const cur = lastByStudent.get(l.student_id);
      if (!cur || l.consultation_date > cur) lastByStudent.set(l.student_id, l.consultation_date);
    });

    const teacherByClass = new Map((classesRes.data || []).map(c => [c.name, c.teacher_name]));
    const kst = new Date(Date.now() + 9 * 60 * 60 * 1000);
    const limit = new Date(kst.getTime() - staleDays * 86400000).toISOString().slice(0, 10);

    const byClass = new Map();
    // 여러 반에 다니는 학생도 한 번만 세기 위한 전체 합계
    const allStudentIds = new Set();
    const needStudentIds = new Set();
    (studentsRes.data || []).forEach(s => {
      allStudentIds.add(s.id);
      const lastDate = lastByStudent.get(s.id);
      if (!lastDate || lastDate < limit) needStudentIds.add(s.id);
      String(s.class_name).split(',').map(c => c.trim()).filter(Boolean).forEach(name => {
        if (!byClass.has(name)) {
          byClass.set(name, { class_name: name, teacher_name: teacherByClass.get(name) || '', total: 0, never: 0, stale: 0 });
        }
        const row = byClass.get(name);
        row.total += 1;
        const last = lastByStudent.get(s.id);
        if (!last) row.never += 1;
        else if (last < limit) row.stale += 1;
      });
    });

    const classes = [...byClass.values()]
      .map(r => ({ ...r, needs: r.never + r.stale }))
      .sort((a, b) => b.needs - a.needs || a.class_name.localeCompare(b.class_name, 'ko'));

    return {
      staleDays,
      totalStudents: allStudentIds.size,
      totalNeeds: needStudentIds.size,
      classes
    };
  }
}
