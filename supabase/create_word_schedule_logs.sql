-- 단어 스케줄 2단계: 학생별 기록, 학생 개인 진행 위치
-- create_word_schedule.sql 실행 후, Supabase SQL Editor에서 한 번 실행한다.

-- 학생별 단어 기록. 학생이 반을 옮겨도 남는다.
-- kind: test(시험 범위 확정), move(반 이동 반영)
CREATE TABLE IF NOT EXISTS public.word_send_logs (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  class_id BIGINT REFERENCES public.classes(id) ON DELETE SET NULL,
  class_name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'test' CHECK (kind IN ('test', 'move')),
  test_date DATE NOT NULL,
  -- 교재별 범위 기록: [{ "book_id": 1, "book_name": "...", "cycle": 2, "unit_label": "Day", "units": [55, 56] }]
  parts JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- 내신 기간 교과서 범위 등 자유 입력
  note TEXT,
  korean_ratio INTEGER,
  -- 3단계 알림톡 발송 결과: pending, sent, failed, skipped
  send_status TEXT NOT NULL DEFAULT 'pending' CHECK (send_status IN ('pending', 'sent', 'failed', 'skipped')),
  send_error TEXT,
  sent_at TIMESTAMPTZ,
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_word_send_logs_student ON public.word_send_logs(student_id, test_date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_word_send_logs_class_date ON public.word_send_logs(class_id, test_date);

-- 같은 학생의 같은 시험일은 한 번만 확정된다. (더블클릭 방지)
CREATE UNIQUE INDEX IF NOT EXISTS uq_word_send_logs_test_once
  ON public.word_send_logs(student_id, test_date) WHERE kind = 'test';

-- 학생 개인 진행 위치. 행이 있는 학생은 반 설정 대신 이 위치로 계산한다.
CREATE TABLE IF NOT EXISTS public.student_word_tracks (
  id BIGSERIAL PRIMARY KEY,
  student_id BIGINT NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES public.word_books(id) ON DELETE RESTRICT,
  window_size INTEGER NOT NULL DEFAULT 1 CHECK (window_size > 0),
  step_size INTEGER NOT NULL DEFAULT 1 CHECK (step_size > 0),
  current_unit INTEGER NOT NULL DEFAULT 1 CHECK (current_unit > 0),
  cycle_no INTEGER NOT NULL DEFAULT 1 CHECK (cycle_no > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_student_word_tracks_student ON public.student_word_tracks(student_id);

ALTER TABLE public.word_send_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "word_send_logs_service_role_only" ON public.word_send_logs;
CREATE POLICY "word_send_logs_service_role_only" ON public.word_send_logs
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

ALTER TABLE public.student_word_tracks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "student_word_tracks_service_role_only" ON public.student_word_tracks;
CREATE POLICY "student_word_tracks_service_role_only" ON public.student_word_tracks
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP TRIGGER IF EXISTS trg_word_send_logs_updated_at ON public.word_send_logs;
CREATE TRIGGER trg_word_send_logs_updated_at
  BEFORE UPDATE ON public.word_send_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_student_word_tracks_updated_at ON public.student_word_tracks;
CREATE TRIGGER trg_student_word_tracks_updated_at
  BEFORE UPDATE ON public.student_word_tracks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
