-- 학생 학년 자동 상승용 컬럼 추가
-- grade_seq       : 입력한 시점의 이어 붙인 학년 (초1~6 = 1~6, 중1~3 = 7~9, 고1~3 = 10~12)
-- grade_base_year : 그 학년을 입력한 학원 연도 (3월 1일에 바뀜, 예: 2027년 2월까지는 2026)
-- 현재 학년 = grade_seq + (올해 학원 연도 - grade_base_year) 로 서버가 계산한다.
-- 여러 번 실행해도 안전하다.

ALTER TABLE public.students ADD COLUMN IF NOT EXISTS grade_seq SMALLINT;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS grade_base_year SMALLINT;

ALTER TABLE public.students DROP CONSTRAINT IF EXISTS students_grade_seq_check;
ALTER TABLE public.students ADD CONSTRAINT students_grade_seq_check
  CHECK (grade_seq IS NULL OR grade_seq BETWEEN 1 AND 12);

-- 1) 기존 학생: 현재 학년 숫자 + 학교 이름(…초/…중/…고)으로 변환한다. 2026학년도 기준.
UPDATE public.students
SET
  grade_seq = CASE
    WHEN school ~ '(초|초등학교)$' AND grade ~ '^[1-6]$' THEN grade::int
    WHEN school ~ '(중|중학교)$'   AND grade ~ '^[1-3]$' THEN 6 + grade::int
    WHEN school ~ '(고|고등학교)$' AND grade ~ '^[1-3]$' THEN 9 + grade::int
    ELSE NULL
  END,
  grade_base_year = 2026
WHERE grade_seq IS NULL;

-- 변환하지 못한 학생은 base_year도 비워 둔다.
UPDATE public.students SET grade_base_year = NULL WHERE grade_seq IS NULL;

-- 2) 직접 확인한 학생 (예비고1 반 = 중3, 김민재 = 중1)
UPDATE public.students SET grade_seq = 9, grade_base_year = 2026
WHERE id IN (513, 514, 515, 516) AND grade_seq IS NULL;

UPDATE public.students SET grade_seq = 7, grade_base_year = 2026
WHERE id = 522 AND grade_seq IS NULL;

-- 확인: 아직 학년이 정해지지 않은 학생 (재원생은 학생 관리에서 학년을 선택해 주세요)
SELECT id, name, grade, school, class_name, status
FROM public.students
WHERE grade_seq IS NULL
ORDER BY status, id;
