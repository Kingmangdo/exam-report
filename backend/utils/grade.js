// 학생 학년 계산 공용 함수
//
// 저장하는 값: grade_seq (입력한 시점의 이어 붙인 학년), grade_base_year (그 학년을 입력한 학원 연도)
//   이어 붙인 학년: 초1~6 = 1~6, 중1~3 = 7~9, 고1~3 = 10~12
// 현재 학년 = grade_seq + (올해 학원 연도 - grade_base_year)
// 학원 연도는 3월 1일에 바뀐다. (예: 2027년 2월까지는 2026학년도)
// "예비고1"은 부르는 말일 뿐이며 학년 계산에서는 중3이다.

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

export const academicYearOf = (date = new Date()) => {
  const kst = new Date(date.getTime() + KST_OFFSET_MS);
  const year = kst.getUTCFullYear();
  const month = kst.getUTCMonth() + 1;
  return month >= 3 ? year : year - 1;
};

export const seqToLabel = (seq) => {
  if (seq == null) return '';
  if (seq >= 1 && seq <= 6) return `초${seq}`;
  if (seq >= 7 && seq <= 9) return `중${seq - 6}`;
  if (seq >= 10 && seq <= 12) return `고${seq - 9}`;
  if (seq > 12) return '졸업';
  return '';
};

export const seqToLevel = (seq) => {
  if (seq == null) return '';
  if (seq >= 1 && seq <= 6) return '초등';
  if (seq >= 7 && seq <= 9) return '중등';
  if (seq >= 10 && seq <= 12) return '고등';
  return '';
};

// 기존 화면과 호환되는 숫자 학년 ("1", "2", "3", "6")
const seqToDigit = (seq) => {
  if (seq == null || seq < 1 || seq > 12) return '';
  if (seq <= 6) return String(seq);
  if (seq <= 9) return String(seq - 6);
  return String(seq - 9);
};

// "중2", "고1", "예비고1", "2"(+학교) 같은 입력을 이어 붙인 학년으로 바꾼다. 해석할 수 없으면 null.
export const parseGradeSeq = (input, school = '') => {
  const text = String(input ?? '').trim().replace(/학년/g, '').replace(/\s/g, '');
  if (!text) return null;

  if (/^예비고1?$/.test(text)) return 9;

  const labeled = text.match(/^(초|중|고)(\d)$/);
  if (labeled) {
    const n = Number(labeled[2]);
    if (labeled[1] === '초' && n >= 1 && n <= 6) return n;
    if (labeled[1] === '중' && n >= 1 && n <= 3) return 6 + n;
    if (labeled[1] === '고' && n >= 1 && n <= 3) return 9 + n;
    return null;
  }

  if (/^\d$/.test(text)) {
    const n = Number(text);
    const name = String(school || '').trim();
    if (/(초|초등학교)$/.test(name) && n >= 1 && n <= 6) return n;
    if (/(중|중학교)$/.test(name) && n >= 1 && n <= 3) return 6 + n;
    if (/(고|고등학교)$/.test(name) && n >= 1 && n <= 3) return 9 + n;
  }
  return null;
};

// 현재 이어 붙인 학년 (계산 불가 시 null)
export const effectiveSeq = (row, date = new Date()) => {
  if (!row || row.grade_seq == null || row.grade_base_year == null) return null;
  return Number(row.grade_seq) + (academicYearOf(date) - Number(row.grade_base_year));
};

// 학생 행에 계산된 학년 정보를 붙인다. grade는 기존 화면 호환을 위해 현재 숫자 학년으로 덮어쓴다.
export const withGrade = (row, date = new Date()) => {
  if (!row) return row;
  const seq = effectiveSeq(row, date);
  if (seq == null) {
    return { ...row, grade_seq_now: null, grade_label: row.grade ? String(row.grade) : '', school_level: '' };
  }
  return {
    ...row,
    grade: seqToDigit(seq) || row.grade,
    grade_seq_now: seq,
    grade_label: seqToLabel(seq),
    school_level: seqToLevel(seq)
  };
};

// 저장용 컬럼 값 만들기. 해석이 안 되면 null.
export const gradeColumnsFor = (input, school) => {
  const seq = parseGradeSeq(input, school);
  if (seq == null) return null;
  return {
    grade_seq: seq,
    grade_base_year: academicYearOf(),
    grade: seqToDigit(seq)
  };
};
