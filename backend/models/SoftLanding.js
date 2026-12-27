import crypto from 'crypto';
import { supabase } from './supabase.js';
import { withGrade } from '../utils/grade.js';

export class SoftLanding {
  static generateToken() {
    return crypto.randomBytes(32).toString('hex');
  }

  // 연락처에서 숫자만 추출한 뒤 뒷 4자리 반환
  static extractPhoneLast4(...phones) {
    for (const p of phones) {
      if (!p) continue;
      const digits = String(p).replace(/\D/g, '');
      if (digits.length >= 4) return digits.slice(-4);
    }
    return null;
  }

  static normalizeName(name) {
    return String(name || '').trim().replace(/\s+/g, '');
  }

  // 학생 DB에서 인증용 뒷4자리 후보 목록 (학부모1, 학부모2, 학생연락처)
  static async getStudentPhoneLast4Candidates(studentId) {
    const { data: student, error } = await supabase
      .from('students')
      .select('name, parent_phone, phone, student_no')
      .eq('id', studentId)
      .single();

    if (error || !student) return { student: null, candidates: [] };

    const candidates = [
      this.extractPhoneLast4(student.parent_phone),
      this.extractPhoneLast4(student.phone),
      this.extractPhoneLast4(student.student_no)
    ].filter(Boolean);

    return { student, candidates: [...new Set(candidates)] };
  }

  // 리포트 접근 링크 생성
  static async createAccessLink(studentId, phase, studentName, phoneLast4) {
    const token = this.generateToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    // 프론트에서 잘못된 값을 보내도 DB 학생 연락처 기준으로 보정
    const { student, candidates } = await this.getStudentPhoneLast4Candidates(studentId);
    const resolvedName = (student?.name || studentName || '').trim();
    const resolvedPhone =
      this.extractPhoneLast4(phoneLast4) ||
      candidates[0] ||
      null;

    if (!resolvedPhone) {
      throw new Error('학생/학부모 연락처가 등록되지 않아 리포트 링크를 생성할 수 없습니다. 학생 관리에서 연락처를 먼저 등록해 주세요.');
    }

    // 기존 토큰 삭제
    await supabase
      .from('soft_landing_report_access')
      .delete()
      .eq('student_id', studentId)
      .eq('phase', phase);

    // 새 토큰 생성
    const { error } = await supabase
      .from('soft_landing_report_access')
      .insert({
        access_token: token,
        student_id: studentId,
        phase: phase,
        student_name: resolvedName,
        phone_last4: resolvedPhone,
        expires_at: expiresAt.toISOString()
      });
      
    if (error) throw new Error(error.message);
    return { token, phone_last4: resolvedPhone, student_name: resolvedName };
  }

  // 접근 인증 확인
  static async verifyAccess(token, studentName, phoneLast4) {
    const { data: access, error } = await supabase
      .from('soft_landing_report_access')
      .select('*')
      .eq('access_token', token)
      .single();

    if (error || !access) {
      return { valid: false, message: '유효하지 않은 링크입니다.' };
    }

    if (new Date() > new Date(access.expires_at)) {
      return { valid: false, message: '링크가 만료되었습니다. (발송 후 7일)' };
    }

    const inputName = this.normalizeName(studentName);
    const storedName = this.normalizeName(access.student_name);
    const inputPhone = this.extractPhoneLast4(phoneLast4);

    if (!inputName || !inputPhone) {
      return { valid: false, message: '학생 이름과 연락처 뒷 4자리를 모두 입력해 주세요.' };
    }

    if (inputName !== storedName) {
      return { valid: false, message: '학생 이름 또는 연락처가 일치하지 않습니다.' };
    }

    // 저장된 뒷자리 + 학생 DB의 학부모/학생 연락처 뒷자리 모두 허용
    const { candidates } = await this.getStudentPhoneLast4Candidates(access.student_id);
    const allowedPhones = new Set([
      this.extractPhoneLast4(access.phone_last4),
      ...candidates
    ].filter(Boolean));

    if (!allowedPhones.has(inputPhone)) {
      return { valid: false, message: '학생 이름 또는 연락처가 일치하지 않습니다.' };
    }

    await supabase
      .from('soft_landing_report_access')
      .update({ accessed_at: new Date().toISOString() })
      .eq('access_token', token);

    return { valid: true, access };
  }

  // 토큰으로 접근 정보 조회 (미리보기 용도)
  static async getAccessByToken(token) {
    const { data, error } = await supabase
      .from('soft_landing_report_access')
      .select('*')
      .eq('access_token', token)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }
    return data || null;
  }

  // 소프트랜딩 대상 학생 조회 (중등부만, 제외되지 않은 최근 12주 이내 등록 학생 등)
  static async getTargetStudents() {
    // 서버 시간 기준으로 84일 전 날짜 계산
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 84);
    const dateString = targetDate.toISOString().split('T')[0];

    // students 테이블과 soft_landing_settings 조인
    // 테스트 환경이거나 최근 등록일 필터링이 잘 안 될 경우를 대비해 쿼리 재확인
    let { data, error } = await supabase
      .from('students')
      .select(`
        *,
        soft_landing_settings(excluded, excluded_reason, excluded_at, initial_level),
        soft_landing_checkpoints(id, phase, status, scheduled_date, completed_date, consult_method, ratings, english_score, teacher_memo, focus_memo, parent_memo, parent_report_sent, high_school_readiness)
      `)
      .eq('status', 'active')
      .gte('created_at', `${dateString}T00:00:00.000Z`);

    if (error) throw new Error(error.message);
    
    return data || [];
  }

  // 소프트랜딩 설정 가져오기/생성
  static async getSettings(studentId) {
    const { data, error } = await supabase
      .from('soft_landing_settings')
      .select('*')
      .eq('student_id', studentId)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw new Error(error.message);
    }
    return data;
  }

  // 제외 처리 또는 복구
  static async updateExclusion(studentId, excluded, excludedReason = null) {
    const payload = {
      student_id: studentId,
      excluded,
      excluded_reason: excluded ? excludedReason : null,
      excluded_at: excluded ? new Date().toISOString() : null
    };

    const { data, error } = await supabase
      .from('soft_landing_settings')
      .upsert(payload, { onConflict: 'student_id' })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  }

  // 입학 당시 레벨 설정
  static async updateInitialLevel(studentId, initialLevel) {
    const { data, error } = await supabase
      .from('soft_landing_settings')
      .upsert({ student_id: studentId, initial_level: initialLevel }, { onConflict: 'student_id' })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  }

  // 특정 학생의 전체 체크포인트 가져오기
  static async getCheckpoints(studentId) {
    const { data, error } = await supabase
      .from('soft_landing_checkpoints')
      .select('*')
      .eq('student_id', studentId)
      .order('phase', { ascending: true });

    if (error) throw new Error(error.message);
    return data || [];
  }

  // 체크포인트 저장 (생성/수정)
  static async upsertCheckpoint(studentId, phase, payload) {
    const dataToSave = {
      student_id: studentId,
      phase,
      ...payload
    };

    const { data, error } = await supabase
      .from('soft_landing_checkpoints')
      .upsert(dataToSave, { onConflict: 'student_id, phase' })
      .select()
      .single();

    if (error) throw new Error(error.message);
    return data;
  }

  // 리포트용 학생/체크포인트 직접 조회 (대상 목록 기간 필터와 무관)
  static async getReportPayload(studentId, phase) {
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('id, name, grade, grade_seq, grade_base_year, school')
      .eq('id', studentId)
      .single();

    if (studentError || !student) return null;

    const { data: settings } = await supabase
      .from('soft_landing_settings')
      .select('initial_level')
      .eq('student_id', studentId)
      .maybeSingle();

    const { data: checkpoint } = await supabase
      .from('soft_landing_checkpoints')
      .select('*')
      .eq('student_id', studentId)
      .eq('phase', Number(phase))
      .maybeSingle();

    let ratings = checkpoint?.ratings || {};
    if (typeof ratings === 'string') {
      try { ratings = JSON.parse(ratings); } catch { ratings = {}; }
    }

    return {
      student: {
        name: student.name,
        grade: withGrade(student).grade,
        school: student.school,
        initialLevel: settings?.initial_level || ''
      },
      phase: Number(phase),
      checkpoint: checkpoint
        ? { ...checkpoint, ratings }
        : { ratings: {} }
    };
  }
}
