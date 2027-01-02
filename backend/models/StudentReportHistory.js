import { supabase } from './supabase.js';

const digits = (value) => String(value || '').replace(/\D/g, '');

// KST 기준 날짜(YYYY-MM-DD)를 UTC 시각 범위로 바꾼다.
const kstStart = (date) => new Date(`${date}T00:00:00+09:00`).toISOString();
const kstEnd = (date) => new Date(`${date}T23:59:59.999+09:00`).toISOString();

// 학생별 성적표 이력: 데일리(daily), 바이먼슬리(bimonthly), 레벨테스트(leveltest)
export class StudentReportHistory {
  static async getStudent(studentId) {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, student_no, phone, parent_phone')
      .eq('id', studentId)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }
    return data;
  }

  // 발송 성공한 데일리 성적표 (발송일 기준)
  static async daily(studentId, from, to) {
    const { data, error } = await supabase
      .from('kakao_send_history')
      .select('id, score_id, send_at, scores(id, exam_date, class_name, rt_score, word_score, assignment_score, average_score)')
      .eq('student_id', studentId)
      .eq('send_status', 'success')
      .gte('send_at', kstStart(from))
      .lte('send_at', kstEnd(to))
      .order('send_at', { ascending: false });
    if (error) throw new Error(error.message);

    // 같은 성적표를 여러 번 보낸 경우 가장 최근 발송만 보여준다.
    const seen = new Set();
    const rows = [];
    for (const row of data || []) {
      if (!row.scores || seen.has(row.score_id)) continue;
      seen.add(row.score_id);
      rows.push({
        key: `daily-${row.score_id}`,
        target_id: row.score_id,
        sent_at: row.send_at,
        exam_date: row.scores.exam_date,
        class_name: row.scores.class_name,
        rt_score: row.scores.rt_score,
        word_score: row.scores.word_score,
        assignment_score: row.scores.assignment_score,
        average_score: row.scores.average_score
      });
    }
    return rows;
  }

  // 발송 성공한 바이먼슬리 성적표 (발송일 기준)
  static async bimonthly(studentId, from, to) {
    const { data, error } = await supabase
      .from('bimonthly_kakao_send_history')
      .select('id, bimonthly_score_id, send_at, bimonthly_scores(id, exam_date, class_name, total_score, average_score)')
      .eq('student_id', studentId)
      .eq('send_status', 'success')
      .gte('send_at', kstStart(from))
      .lte('send_at', kstEnd(to))
      .order('send_at', { ascending: false });
    if (error) throw new Error(error.message);

    const seen = new Set();
    const rows = [];
    for (const row of data || []) {
      if (!row.bimonthly_scores || seen.has(row.bimonthly_score_id)) continue;
      seen.add(row.bimonthly_score_id);
      rows.push({
        key: `bimonthly-${row.bimonthly_score_id}`,
        target_id: row.bimonthly_score_id,
        sent_at: row.send_at,
        exam_date: row.bimonthly_scores.exam_date,
        class_name: row.bimonthly_scores.class_name,
        total_score: row.bimonthly_scores.total_score,
        average_score: row.bimonthly_scores.average_score
      });
    }
    return rows;
  }

  // 레벨테스트: 발송 조건 없이 모두 보여준다. 예약자 정보와 이름 + 연락처로 연결한다.
  static async levelTest(student) {
    const { data: reservations, error } = await supabase
      .from('reservations')
      .select('id, name, status, student_phone, parent_phone')
      .eq('name', student.name);
    if (error) throw new Error(error.message);

    const parent = digits(student.parent_phone);
    const own = [digits(student.student_no), digits(student.phone)].filter(Boolean);
    const matched = (reservations || []).filter(r => {
      const rp = digits(r.parent_phone);
      const rs = digits(r.student_phone);
      if (parent && rp && parent === rp) return true;
      if (rs && own.includes(rs)) return true;
      // 연락처로 확인할 수 없어도 입학 처리된 같은 이름의 예약자는 본인으로 본다.
      return r.status === '입학';
    });
    if (!matched.length) return [];

    const byId = new Map(matched.map(r => [r.id, r]));
    const { data: tests, error: testError } = await supabase
      .from('level_test_scores')
      .select('id, reservation_id, test_date, total_score, average_score')
      .in('reservation_id', [...byId.keys()])
      .order('test_date', { ascending: false });
    if (testError) throw new Error(testError.message);

    return (tests || []).map(t => {
      const r = byId.get(t.reservation_id);
      const last4 = digits(r.parent_phone).slice(-4) || '0000';
      return {
        key: `leveltest-${t.id}`,
        target_id: t.id,
        sent_at: null,
        exam_date: t.test_date,
        class_name: null,
        total_score: t.total_score,
        average_score: t.average_score,
        access_name: r.name,
        access_last4: last4
      };
    });
  }
}
