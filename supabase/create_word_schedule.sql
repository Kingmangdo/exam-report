-- 단어 스케줄 1단계: 단어장, 반별 설정, 반별 단어장 배정
-- 기존 테이블은 수정하지 않는다. Supabase SQL Editor에서 한 번 실행한다.

-- 단어장: 운영 관리자가 화면에서 직접 추가한다.
CREATE TABLE IF NOT EXISTS public.word_books (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  unit_label TEXT NOT NULL DEFAULT 'Day' CHECK (unit_label IN ('Day', '강', '번호')),
  total_units INTEGER NOT NULL CHECK (total_units > 0),
  words_per_unit INTEGER NOT NULL CHECK (words_per_unit > 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 반별 공통 설정 (반 1개당 1행)
CREATE TABLE IF NOT EXISTS public.class_word_plans (
  class_id BIGINT PRIMARY KEY REFERENCES public.classes(id) ON DELETE CASCADE,
  korean_ratio INTEGER NOT NULL DEFAULT 100 CHECK (korean_ratio BETWEEN 0 AND 100),
  paused BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 반에 연결된 단어장. 한 반에 여러 권을 동시에 쓸 수 있고, 같은 단어장은 한 번만 연결된다.
CREATE TABLE IF NOT EXISTS public.class_word_books (
  id BIGSERIAL PRIMARY KEY,
  class_id BIGINT NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  book_id BIGINT NOT NULL REFERENCES public.word_books(id) ON DELETE RESTRICT,
  window_size INTEGER NOT NULL DEFAULT 1 CHECK (window_size > 0),
  step_size INTEGER NOT NULL DEFAULT 1 CHECK (step_size > 0),
  current_unit INTEGER NOT NULL DEFAULT 1 CHECK (current_unit > 0),
  cycle_no INTEGER NOT NULL DEFAULT 1 CHECK (cycle_no > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, book_id)
);

CREATE INDEX IF NOT EXISTS idx_class_word_books_class ON public.class_word_books(class_id);

ALTER TABLE public.word_books ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "word_books_service_role_only" ON public.word_books;
CREATE POLICY "word_books_service_role_only" ON public.word_books
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

ALTER TABLE public.class_word_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "class_word_plans_service_role_only" ON public.class_word_plans;
CREATE POLICY "class_word_plans_service_role_only" ON public.class_word_plans
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

ALTER TABLE public.class_word_books ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "class_word_books_service_role_only" ON public.class_word_books;
CREATE POLICY "class_word_books_service_role_only" ON public.class_word_books
  FOR ALL USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

DROP TRIGGER IF EXISTS trg_word_books_updated_at ON public.word_books;
CREATE TRIGGER trg_word_books_updated_at
  BEFORE UPDATE ON public.word_books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_class_word_plans_updated_at ON public.class_word_plans;
CREATE TRIGGER trg_class_word_plans_updated_at
  BEFORE UPDATE ON public.class_word_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_class_word_books_updated_at ON public.class_word_books;
CREATE TRIGGER trg_class_word_books_updated_at
  BEFORE UPDATE ON public.class_word_books
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
