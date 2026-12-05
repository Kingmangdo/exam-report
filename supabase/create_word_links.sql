-- 단어 스케줄 3단계: 학생 개인 확인 링크
-- create_word_schedule_logs.sql 실행 후, Supabase SQL Editor에서 한 번 실행한다.

-- 학생 1명당 링크 1개. 토큰은 추측할 수 없는 무작위 문자열이다.
CREATE TABLE IF NOT EXISTS public.word_student_links (
  student_id BIGINT PRIMARY KEY REFERENCES public.students(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.word_student_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "word_student_links_service_role_only" ON public.word_student_links;
CREATE POLICY "word_student_links_service_role_only" ON public.word_student_links
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');
