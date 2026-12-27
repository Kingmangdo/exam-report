import { supabase } from './supabase.js';
import { withGrade } from '../utils/grade.js';

const toInt = (value) => {
  const n = Number(value);
  return Number.isInteger(n) ? n : null;
};

const isDate = (value) => /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));

// 한 교재의 index번째 이후 범위를 계산한다. 끝 단원을 넘으면 1부터 이어지고 회독이 올라간다.
export const computePart = (row, index = 0) => {
  const total = row.word_books.total_units;
  const offset = row.current_unit - 1 + row.step_size * index;
  const start = (offset % total) + 1;
  const cycle = row.cycle_no + Math.floor(offset / total);
  const units = Array.from({ length: row.window_size }, (_, i) => ((start - 1 + i) % total) + 1);
  return {
    book_id: row.book_id,
    book_name: row.word_books.name,
    cycle,
    unit_label: row.word_books.unit_label,
    units
  };
};

const advanceValues = (row) => {
  const total = row.word_books.total_units;
  const offset = row.current_unit - 1 + row.step_size;
  return {
    current_unit: (offset % total) + 1,
    cycle_no: row.cycle_no + Math.floor(offset / total)
  };
};

const splitClassNames = (value) =>
  String(value || '').split(',').map(v => v.trim()).filter(Boolean);

// 학생 본인 번호: 학생 관리의 `학생 번호(student_no)`를 우선 쓰고, 없으면 `phone`을 쓴다.
export const studentPhoneOf = (student) => {
  for (const v of [student?.student_no, student?.phone]) {
    const digits = String(v || '').replace(/\D/g, '');
    if (digits) return digits;
  }
  return '';
};

export class WordScheduleRun {
  static async getClass(classId) {
    const { data, error } = await supabase.from('classes').select('id, name').eq('id', classId).single();
    if (error || !data) throw new Error('반을 찾을 수 없습니다.');
    return data;
  }

  static async classAssignments(classId) {
    const { data, error } = await supabase
      .from('class_word_books')
      .select('*, word_books(*)')
      .eq('class_id', classId)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  static async classStudents(className) {
    const { data, error } = await supabase
      .from('students')
      .select('id, name, class_name, phone, student_no, parent_phone, school, grade, grade_seq, grade_base_year')
      .ilike('class_name', `%${className}%`)
      .order('name', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).filter(s => splitClassNames(s.class_name).includes(className)).map(s => withGrade(s));
  }

  static async tracksFor(studentIds) {
    if (!studentIds.length) return [];
    const { data, error } = await supabase
      .from('student_word_tracks')
      .select('*, word_books(*)')
      .in('student_id', studentIds)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  // 반 학생 목록: 진행 방식, 마지막 기록, 반 이동 감지, 연락처 유무
  static async listClassStudents(classId) {
    const cls = await this.getClass(classId);
    const [students, assignments] = await Promise.all([this.classStudents(cls.name), this.classAssignments(classId)]);
    const ids = students.map(s => s.id);
    const tracks = await this.tracksFor(ids);

    let logs = [];
    if (ids.length) {
      const { data, error } = await supabase
        .from('word_send_logs')
        .select('id, student_id, class_id, class_name, kind, test_date, parts, note, send_status, send_error')
        .in('student_id', ids)
        .order('id', { ascending: false });
      if (error) throw new Error(error.message);
      logs = data || [];
    }

    const latestByStudent = new Map();
    logs.forEach(l => { if (!latestByStudent.has(l.student_id)) latestByStudent.set(l.student_id, l); });

    return students.map(s => {
      const own = tracks.filter(t => t.student_id === s.id);
      const rows = own.length ? own : assignments;
      const latest = latestByStudent.get(s.id) || null;
      const currentNames = splitClassNames(s.class_name);
      const pendingMove = latest && !currentNames.includes(latest.class_name)
        ? { from_class_id: latest.class_id, from_class_name: latest.class_name }
        : null;

      return {
        id: s.id,
        name: s.name,
        school: s.school,
        grade: s.grade,
        has_phone: Boolean(studentPhoneOf(s)),
        mode: own.length ? 'individual' : 'class',
        tracks: own,
        next_parts: rows.map(r => computePart(r, 0)),
        latest_log: latest,
        pending_move: pendingMove
      };
    });
  }

  static async studentLogs(studentId) {
    const { data, error } = await supabase
      .from('word_send_logs')
      .select('*')
      .eq('student_id', studentId)
      .order('test_date', { ascending: false })
      .order('id', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  // 시험 범위 확정: 학생별 기록을 남기고 위치를 한 칸 이동한다.
  static async confirm(classId, { test_date, note }, userName) {
    if (!isDate(test_date)) throw new Error('시험일을 선택해 주세요.');

    const cls = await this.getClass(classId);
    const [students, assignments] = await Promise.all([this.classStudents(cls.name), this.classAssignments(classId)]);
    if (!students.length) throw new Error('이 반에 학생이 없습니다.');

    const { data: plan } = await supabase.from('class_word_plans').select('*').eq('class_id', classId).maybeSingle();
    const paused = Boolean(plan?.paused);
    const koreanRatio = plan?.korean_ratio ?? 100;
    const cleanNote = String(note || '').trim();

    if (paused && !cleanNote) throw new Error('내신 기간입니다. 교과서 범위를 입력해 주세요.');
    if (!paused && !assignments.length) throw new Error('이 반에 연결된 단어장이 없습니다.');

    const { data: already } = await supabase
      .from('word_send_logs')
      .select('id')
      .eq('class_id', classId)
      .eq('test_date', test_date)
      .eq('kind', 'test')
      .limit(1);
    if (already && already.length) throw new Error('이 반은 해당 시험일에 이미 확정되었습니다.');

    const tracks = await this.tracksFor(students.map(s => s.id));
    const rowsFor = (studentId) => {
      const own = tracks.filter(t => t.student_id === studentId);
      return own.length ? own : assignments;
    };

    const records = students.map(s => ({
      student_id: s.id,
      class_id: classId,
      class_name: cls.name,
      kind: 'test',
      test_date,
      parts: paused ? [] : rowsFor(s.id).map(r => computePart(r, 0)),
      note: paused ? cleanNote : (cleanNote || null),
      korean_ratio: koreanRatio,
      created_by: userName || null
    }));

    // 기록을 먼저 저장한다. 중복 확정이면 여기서 막혀 위치가 이동하지 않는다.
    const { error: insertError } = await supabase.from('word_send_logs').insert(records);
    if (insertError) {
      if (insertError.code === '23505') throw new Error('이미 확정된 시험일이 있습니다. 새로고침 후 확인해 주세요.');
      throw new Error(insertError.message);
    }

    if (!paused) {
      for (const row of assignments) {
        const { error } = await supabase.from('class_word_books').update(advanceValues(row)).eq('id', row.id);
        if (error) throw new Error(`기록은 저장됐지만 반 위치 이동에 실패했습니다: ${error.message}`);
      }
      for (const row of tracks) {
        const { error } = await supabase.from('student_word_tracks').update(advanceValues(row)).eq('id', row.id);
        if (error) throw new Error(`기록은 저장됐지만 학생 위치 이동에 실패했습니다: ${error.message}`);
      }
    }

    return { count: records.length, paused, test_date };
  }

  static async classConfirmedDates(classId) {
    const { data, error } = await supabase
      .from('word_send_logs')
      .select('test_date')
      .eq('class_id', classId)
      .eq('kind', 'test')
      .order('test_date', { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    return [...new Set((data || []).map(r => r.test_date))].slice(0, 10);
  }

  // 학생을 개인 위치로 전환: 지정한 반의 현재 위치를 복사한다.
  static async makeIndividual(studentId, classId) {
    const rows = await this.classAssignments(classId);
    if (!rows.length) throw new Error('복사할 반 단어장이 없습니다. 먼저 반에 단어장을 연결해 주세요.');
    await this.copyToTracks(studentId, rows);
  }

  static async copyToTracks(studentId, rows) {
    await supabase.from('student_word_tracks').delete().eq('student_id', studentId);
    const payload = rows.map((r, i) => ({
      student_id: studentId,
      book_id: r.book_id,
      window_size: r.window_size,
      step_size: r.step_size,
      current_unit: r.current_unit,
      cycle_no: r.cycle_no,
      sort_order: i
    }));
    const { error } = await supabase.from('student_word_tracks').insert(payload);
    if (error) throw new Error(error.message);
  }

  static async returnToClass(studentId) {
    const { error } = await supabase.from('student_word_tracks').delete().eq('student_id', studentId);
    if (error) throw new Error(error.message);
  }

  static async addTrack(studentId, bookId) {
    const { data: book, error: bookError } = await supabase.from('word_books').select('*').eq('id', bookId).single();
    if (bookError || !book) throw new Error('단어장을 찾을 수 없습니다.');

    const existing = await this.tracksFor([studentId]);
    if (existing.some(t => t.book_id === bookId)) return existing.find(t => t.book_id === bookId);

    const { data, error } = await supabase
      .from('student_word_tracks')
      .insert({ student_id: studentId, book_id: bookId, sort_order: existing.length })
      .select('*, word_books(*)')
      .single();
    if (error) {
      if (error.code === '23505') {
        const again = await this.tracksFor([studentId]);
        const found = again.find(t => t.book_id === bookId);
        if (found) return found;
      }
      throw new Error(error.message);
    }
    return data;
  }

  static async updateTrack(trackId, body) {
    const { data: current, error: findError } = await supabase
      .from('student_word_tracks')
      .select('*, word_books(*)')
      .eq('id', trackId)
      .single();
    if (findError || !current) throw new Error('개인 진행 단어장을 찾을 수 없습니다.');

    const total = current.word_books.total_units;
    const payload = {};
    for (const key of ['window_size', 'step_size', 'current_unit', 'cycle_no']) {
      if (body[key] === undefined) continue;
      const value = toInt(body[key]);
      if (!value || value < 1) throw new Error('범위, 이동, 현재 위치, 회독은 1 이상의 숫자여야 합니다.');
      payload[key] = value;
    }
    if (payload.current_unit && payload.current_unit > total) throw new Error(`현재 위치는 총 단원 수(${total})를 넘을 수 없습니다.`);
    if (payload.window_size && payload.window_size > total) throw new Error(`시험 범위는 총 단원 수(${total})를 넘을 수 없습니다.`);

    const { data, error } = await supabase
      .from('student_word_tracks')
      .update(payload)
      .eq('id', trackId)
      .select('*, word_books(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  static async removeTrack(trackId) {
    const { error } = await supabase.from('student_word_tracks').delete().eq('id', trackId);
    if (error) throw new Error(error.message);
  }

  // 반관리에서 반이 바뀐 학생의 단어 진행 선택
  static async resolveMove(studentId, classId, mode, userName) {
    const cls = await this.getClass(classId);

    const { data: last } = await supabase
      .from('word_send_logs')
      .select('class_id, class_name')
      .eq('student_id', studentId)
      .order('id', { ascending: false })
      .limit(1);
    const previous = last && last[0];

    let note;
    if (mode === 'join') {
      await this.returnToClass(studentId);
      note = `새 반(${cls.name}) 범위에 합류`;
    } else if (mode === 'keep') {
      if (!previous?.class_id) throw new Error('이전 반 정보를 찾을 수 없어 기존 위치를 유지할 수 없습니다. 개인 위치를 직접 설정해 주세요.');
      const rows = await this.classAssignments(previous.class_id);
      if (!rows.length) throw new Error('이전 반의 단어장 설정이 없어 기존 위치를 가져올 수 없습니다.');
      await this.copyToTracks(studentId, rows);
      note = `기존 위치 유지 (이전 반: ${previous.class_name})`;
    } else {
      throw new Error('선택 값이 올바르지 않습니다.');
    }

    const today = new Date().toISOString().slice(0, 10);
    const { error } = await supabase.from('word_send_logs').insert({
      student_id: studentId,
      class_id: classId,
      class_name: cls.name,
      kind: 'move',
      test_date: today,
      parts: [],
      note,
      send_status: 'skipped',
      created_by: userName || null
    });
    if (error) throw new Error(error.message);
  }
}
