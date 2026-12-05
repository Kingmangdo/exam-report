import { supabase } from './supabase.js';

const UNIT_LABELS = ['Day', '강', '번호'];

const toInt = (value, fallback = null) => {
  const n = Number(value);
  return Number.isInteger(n) ? n : fallback;
};

export class WordSchedule {
  static async listBooks() {
    const { data, error } = await supabase
      .from('word_books')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  }

  static async createBook({ name, unit_label, total_units, words_per_unit }) {
    const cleanName = String(name || '').trim();
    const total = toInt(total_units);
    const words = toInt(words_per_unit);
    const unit = UNIT_LABELS.includes(unit_label) ? unit_label : 'Day';

    if (!cleanName) throw new Error('교재명을 입력해 주세요.');
    if (!total || total < 1) throw new Error('총 단원 수는 1 이상이어야 합니다.');
    if (!words || words < 1) throw new Error('단원당 단어 수는 1 이상이어야 합니다.');

    const { data, error } = await supabase
      .from('word_books')
      .insert({ name: cleanName, unit_label: unit, total_units: total, words_per_unit: words })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') throw new Error('이미 등록된 교재명입니다.');
      throw new Error(error.message);
    }
    return data;
  }

  // 반 목록과 각 반의 단어 설정 요약
  static async listClassPlans() {
    const [classesRes, plansRes, booksRes] = await Promise.all([
      supabase.from('classes').select('id, name, teacher_name, category, weekdays').order('name', { ascending: true }),
      supabase.from('class_word_plans').select('*'),
      supabase.from('class_word_books').select('*, word_books(*)').order('sort_order', { ascending: true }).order('id', { ascending: true })
    ]);

    if (classesRes.error) throw new Error(classesRes.error.message);
    if (plansRes.error) throw new Error(plansRes.error.message);
    if (booksRes.error) throw new Error(booksRes.error.message);

    const planMap = new Map((plansRes.data || []).map(p => [p.class_id, p]));
    const booksByClass = new Map();
    (booksRes.data || []).forEach(row => {
      if (!booksByClass.has(row.class_id)) booksByClass.set(row.class_id, []);
      booksByClass.get(row.class_id).push(row);
    });

    return (classesRes.data || []).map(c => ({
      ...c,
      korean_ratio: planMap.get(c.id)?.korean_ratio ?? 100,
      paused: planMap.get(c.id)?.paused ?? false,
      books: booksByClass.get(c.id) || []
    }));
  }

  static async updateClassPlan(classId, { korean_ratio, paused }) {
    const payload = { class_id: classId };
    if (korean_ratio !== undefined) {
      const ratio = toInt(korean_ratio);
      if (ratio === null || ratio < 0 || ratio > 100) throw new Error('한국어 비율은 0에서 100 사이여야 합니다.');
      payload.korean_ratio = ratio;
    }
    if (paused !== undefined) payload.paused = Boolean(paused);

    const { data, error } = await supabase
      .from('class_word_plans')
      .upsert(payload, { onConflict: 'class_id' })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  static async getBook(bookId) {
    const { data, error } = await supabase.from('word_books').select('*').eq('id', bookId).single();
    if (error || !data) throw new Error('단어장을 찾을 수 없습니다.');
    return data;
  }

  // 반에 단어장 연결. 이미 연결되어 있으면 기존 행을 그대로 돌려준다.
  static async attachBook(classId, bookId) {
    const book = await this.getBook(bookId);

    const { data: existing } = await supabase
      .from('class_word_books')
      .select('*, word_books(*)')
      .eq('class_id', classId)
      .eq('book_id', bookId)
      .maybeSingle();
    if (existing) return existing;

    const { data: last } = await supabase
      .from('class_word_books')
      .select('sort_order')
      .eq('class_id', classId)
      .order('sort_order', { ascending: false })
      .limit(1);
    const sortOrder = last && last.length ? last[0].sort_order + 1 : 0;

    const { data, error } = await supabase
      .from('class_word_books')
      .insert({ class_id: classId, book_id: book.id, sort_order: sortOrder })
      .select('*, word_books(*)')
      .single();
    if (error) {
      // 빠르게 두 번 눌러 동시에 들어온 경우: 먼저 저장된 행을 돌려준다.
      if (error.code === '23505') {
        const { data: dup } = await supabase
          .from('class_word_books')
          .select('*, word_books(*)')
          .eq('class_id', classId)
          .eq('book_id', bookId)
          .single();
        if (dup) return dup;
      }
      throw new Error(error.message);
    }

    await supabase.from('class_word_plans').upsert({ class_id: classId }, { onConflict: 'class_id', ignoreDuplicates: true });
    return data;
  }

  static async updateAssignment(assignmentId, body) {
    const { data: current, error: findError } = await supabase
      .from('class_word_books')
      .select('*, word_books(*)')
      .eq('id', assignmentId)
      .single();
    if (findError || !current) throw new Error('연결된 단어장을 찾을 수 없습니다.');

    const total = current.word_books.total_units;
    const payload = {};
    const fields = [
      ['window_size', 'window_size'],
      ['step_size', 'step_size'],
      ['current_unit', 'current_unit'],
      ['cycle_no', 'cycle_no']
    ];

    for (const [key, column] of fields) {
      if (body[key] === undefined) continue;
      const value = toInt(body[key]);
      if (!value || value < 1) throw new Error('범위, 이동, 현재 위치, 회독은 1 이상의 숫자여야 합니다.');
      payload[column] = value;
    }

    if (payload.current_unit && payload.current_unit > total) {
      throw new Error(`현재 위치는 총 단원 수(${total})를 넘을 수 없습니다.`);
    }
    if (payload.window_size && payload.window_size > total) {
      throw new Error(`시험 범위는 총 단원 수(${total})를 넘을 수 없습니다.`);
    }

    const { data, error } = await supabase
      .from('class_word_books')
      .update(payload)
      .eq('id', assignmentId)
      .select('*, word_books(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  }

  static async detachBook(assignmentId) {
    const { error } = await supabase.from('class_word_books').delete().eq('id', assignmentId);
    if (error) throw new Error(error.message);
  }
}
