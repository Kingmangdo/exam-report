import { supabase } from './supabase.js';
import { AcademicWarning } from './AcademicWarning.js';
import { withGrade } from '../utils/grade.js';

// 시험 당시(exam_date "YY-MM-DD") 기준 학년. 날짜를 해석할 수 없으면 현재 기준으로 계산한다.
const gradeAt = (student, examDate) => {
  if (!student) return undefined;
  const m = String(examDate || '').match(/^(\d{2})-(\d{2})-(\d{2})$/);
  const at = m ? new Date(Date.UTC(2000 + Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : new Date();
  return withGrade(student, at).grade;
};

export class Score {
  // 모든 성적 조회 (필터링 가능)
  static async getAll(filters = {}) {
    let query = supabase
      .from('scores')
      .select('*, students!inner(name,class_name,grade,grade_seq,grade_base_year), kakao_send_history(send_status)')
      .order('exam_date', { ascending: false })
      .order('name', { foreignTable: 'students', ascending: true });

    if (filters.student_id) {
      query = query.eq('student_id', filters.student_id);
    }

    if (filters.student_name) {
      // students!inner를 사용하므로 joined table 필터링 가능
      query = query.ilike('students.name', `%${filters.student_name}%`);
    }

    if (filters.exam_date) {
      query = query.eq('exam_date', filters.exam_date);
    }

    if (filters.class_name) {
      query = query.eq('class_name', filters.class_name);
    }

    if (filters.start_date && filters.end_date) {
      query = query.gte('exam_date', filters.start_date).lte('exam_date', filters.end_date);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    return (data || []).map(row => {
      const { students, kakao_send_history, ...score } = row;
      // 가장 최근의 발송 상태를 가져옴
      const kakaoStatus = kakao_send_history && kakao_send_history.length > 0 
        ? kakao_send_history[kakao_send_history.length - 1].send_status 
        : null;

      return {
        ...score,
        assignment_exempt: score.assignment_score === null,
        student_name: students?.name,
        student_class_name: students?.class_name,
        grade: gradeAt(students, score.exam_date),
        kakao_status: kakaoStatus
      };
    });
  }

  // 성적 ID로 조회
  static async getById(id) {
    const { data, error } = await supabase
      .from('scores')
      .select('*, students!inner(name,class_name,grade,grade_seq,grade_base_year)')
      .eq('id', id)
      .single();
    if (error) {
      if (error.code === 'PGRST116') return null;
      throw new Error(error.message);
    }
    if (!data) return null;
    const { students, ...score } = data;
    return {
      ...score,
      assignment_exempt: score.assignment_score === null,
      student_name: students?.name,
      student_class_name: students?.class_name,
      grade: gradeAt(students, score.exam_date)
    };
  }

  // 학생 ID와 날짜로 조회
  static async getByStudentAndDate(studentId, examDate, className = null) {
    let query = supabase.from('scores').select('*').eq('student_id', Number(studentId)).eq('exam_date', examDate);
    if (className) {
      query = query.eq('class_name', className).maybeSingle();
    } else {
      query = query.order('id', { ascending: false }).limit(1).maybeSingle();
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (data) {
      data.assignment_exempt = data.assignment_score === null;
    }
    return data || null;
  }

  // 점수 계산 함수
  static calculateScore(correct, total) {
    const c = Number(correct) || 0;
    const t = Number(total) || 0;
    if (t === 0) return 0;
    return Math.round((c / t) * 100 * 100) / 100; // 소수점 2자리
  }

    // 총점 및 평균 계산
  static calculateTotalAndAverage(rtScore, wordScore, assignmentScore) {
    const s1 = Number(rtScore) || 0;
    const s2 = Number(wordScore) || 0;
    const s3 = Number(assignmentScore) || 0;
    
    let total = 0;
    let divider = 0;
    
    if (rtScore !== null) {
      total += s1;
      divider++;
    }
    if (wordScore !== null) {
      total += s2;
      divider++;
    }
    if (assignmentScore !== null) {
      total += s3;
      divider++;
    }
    
    let average = divider > 0 ? (total / divider) : null;

    return {
      total: Math.round(total * 100) / 100,
      average: average !== null ? Math.round(average * 100) / 100 : null
    };
  }

  // 반 평균 계산
  static async calculateClassAverage(className, examDate) {
    if (!className || !examDate) return 0;
    const { data, error } = await supabase
      .from('scores')
      .select('average_score')
      .eq('class_name', className)
      .eq('exam_date', examDate);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return 0;
    
    // average_score가 0인 경우 제외 (결석 학생)
    // average_score가 null, undefined, 0이 아닌 경우만 포함
    const validScores = data.filter(score => {
      const avg = Number(score.average_score);
      return !isNaN(avg) && avg > 0;
    });
    if (validScores.length === 0) return 0;
    
    const sum = validScores.reduce((acc, score) => acc + (score.average_score || 0), 0);
    return Math.round((sum / validScores.length) * 100) / 100;
  }

  // 성적 등록
  static async create(data) {
    const {
      student_id,
      exam_date,
      class_name,
      rt_total,
      rt_correct,
      rt_all_pf, // 클라이언트로부터 전달받음
      word_total,
      word_correct,
      rt_details,
      word_details,
      assignment_score,
      comment
    } = data;

    // 카테고리별 점수 계산
    let rtScore = 0;
    let isRtAllPf = rt_all_pf;
    
    if (rt_details && rt_details.length > 0) {
      // 프론트에서 전달받지 못했을 경우 자체 검사
      if (isRtAllPf === undefined) {
        isRtAllPf = rt_details.every(rt => rt.type === 'pf');
      }

      const rtScores = [];
      rt_details.forEach(rt => {
        if (rt.exempt) return; // 해당없음 제외
        if (rt.type === 'pf') {
          // PF의 경우 평균 점수 자체에서는 제외하지만, 로직 호환성을 위해 우선 계산
        } else {
          rtScores.push(Number(rt.correct) || 0);
        }
      });
      
      if (rtScores.length > 0) {
        rtScore = rtScores.reduce((a, b) => a + b, 0) / rtScores.length;
      } else {
        rtScore = null; // 모두 PF면 null 부여
      }
    } else {
      rtScore = rt_total === 100 ? rt_correct : (rt_total > 0 ? (rt_correct / rt_total) * 100 : 0);
    }

    let wordScore = 0;
    if (word_details && word_details.length > 0) {
      const validWords = word_details.filter(w => !w.exempt);
      if (validWords.length > 0) {
        const wordPercentages = validWords.map(word => (word.total > 0 ? (word.correct / word.total) * 100 : 0));
        wordScore = wordPercentages.reduce((a, b) => a + b, 0) / validWords.length;
      } else {
        wordScore = null;
      }
    } else {
      wordScore = word_total > 0 ? (word_correct / word_total) * 100 : 0;
    }

    // 총점 및 평균 계산 (RT가 null인 경우 단어+과제로만 평균 계산)
    const { total, average } = this.calculateTotalAndAverage(
      rtScore,
      wordScore,
      assignment_score
    );

    // is_absent 필드가 명시적으로 넘어온 경우, 총점과 평균을 0으로 덮어씌웁니다.
    const finalTotal = data.is_absent ? 0 : total;
    const finalAverage = data.is_absent ? 0 : average;

    // 학생 정보 조회 (반 평균 계산용)
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('class_name')
      .eq('id', Number(student_id))
      .single();
    if (studentError || !student) throw new Error('학생을 찾을 수 없습니다.');

    const targetClassName = data.is_standalone ? null : (class_name || (student.class_name ? student.class_name.split(',')[0].trim() : null));
    const existing = await this.getByStudentAndDate(Number(student_id), exam_date, targetClassName);

    // 반평균은 저장 후 일괄 계산하므로 임시로 0 저장
    const payload = {
      student_id: Number(student_id),
      exam_date,
      class_name: targetClassName,
      rt_total: Number(rt_total) || 0,
      rt_correct: Number(rt_correct) || 0,
      rt_score: rtScore,
      word_total: Number(word_total) || 0,
      word_correct: Number(word_correct) || 0,
      word_score: wordScore,
      rt_details: rt_details || [],
      word_details: word_details || [],
      assignment_score: data.assignment_exempt ? null : (assignment_score !== null && assignment_score !== undefined ? Number(assignment_score) : 0),
      total_score: finalTotal,
      average_score: finalAverage,
      class_average: data.is_standalone ? null : 0, // 단독 성적은 반평균 null
      comment: comment || '',
      updated_at: new Date().toISOString()
    };

    let savedScore;
    if (existing) {
      const { error } = await supabase.from('scores').update(payload).eq('id', existing.id);
      if (error) throw new Error(error.message);
      savedScore = await this.getById(existing.id);
    } else {
      const { data: inserted, error } = await supabase
        .from('scores')
        .insert(payload)
        .select('id')
        .single();
      if (error) throw new Error(error.message);
      savedScore = await this.getById(inserted.id);
    }

    // 저장 후 정확한 반평균 계산 및 일괄 업데이트
    if (targetClassName && !data.is_standalone) {
      const classAverage = await this.calculateClassAverage(targetClassName, exam_date);
      // 해당 반/날짜의 모든 성적 레코드의 반평균을 동일하게 업데이트
      const { error: updateError } = await supabase
        .from('scores')
        .update({ class_average: classAverage })
        .eq('class_name', targetClassName)
        .eq('exam_date', exam_date);
      if (updateError) {
        console.error('반평균 일괄 업데이트 실패:', updateError);
        // 에러가 발생해도 저장된 성적은 반환 (반평균만 업데이트 실패)
      }
      // 반환할 데이터에 정확한 반평균 반영
      if (savedScore) {
        savedScore.class_average = classAverage;
      }
    }

    // 비동기로 학습 경고 백그라운드 체크 실행 (성능 저하 없음)
    AcademicWarning.checkWarningsInBackground(payload.student_id, payload.class_name, payload.exam_date);

    return savedScore;
  }

  // 성적 수정
  static async update(id, data) {
    const {
      rt_total,
      rt_correct,
      rt_all_pf, // 클라이언트로부터 전달받음
      word_total,
      word_correct,
      rt_details,
      word_details,
      assignment_score,
      comment
    } = data;

    const existing = await this.getById(id);
    if (!existing) {
      return null;
    }

    // 카테고리별 점수 계산
    let rtScore = 0;
    let isRtAllPf = rt_all_pf;

    if (rt_details && rt_details.length > 0) {
      if (isRtAllPf === undefined) {
        isRtAllPf = rt_details.every(rt => rt.type === 'pf');
      }

      const rtScores = [];
      rt_details.forEach(rt => {
        if (rt.exempt) return;
        if (rt.type === 'pf') {
          // 제외
        } else {
          rtScores.push(Number(rt.correct) || 0);
        }
      });
      
      if (rtScores.length > 0) {
        rtScore = rtScores.reduce((a, b) => a + b, 0) / rtScores.length;
      } else {
        rtScore = null;
      }
    } else {
      rtScore = rt_total === 100 ? rt_correct : (rt_total > 0 ? (rt_correct / rt_total) * 100 : 0);
    }

    let wordScore = 0;
    if (word_details && word_details.length > 0) {
      const validWords = word_details.filter(w => !w.exempt);
      if (validWords.length > 0) {
        const wordPercentages = validWords.map(word => (word.total > 0 ? (word.correct / word.total) * 100 : 0));
        wordScore = wordPercentages.reduce((a, b) => a + b, 0) / validWords.length;
      } else {
        wordScore = null;
      }
    } else {
      wordScore = word_total > 0 ? (word_correct / word_total) * 100 : 0;
    }

    // 총점 및 평균 계산 (RT가 null인 경우 단어+과제로만 평균 계산)
    const { total, average } = this.calculateTotalAndAverage(
      rtScore,
      wordScore,
      assignment_score
    );

    // 먼저 성적 업데이트 (반평균은 임시로 0)
    const { error } = await supabase
      .from('scores')
      .update({
        rt_total: rt_total || 0,
        rt_correct: rt_correct || 0,
        rt_score: rtScore,
        word_total: word_total || 0,
        word_correct: word_correct || 0,
        word_score: wordScore,
        rt_details: rt_details || [],
        word_details: word_details || [],
        assignment_score: data.assignment_exempt ? null : (assignment_score !== null && assignment_score !== undefined ? Number(assignment_score) : 0),
        total_score: total,
        average_score: average,
        class_average: 0, // 임시값, 업데이트 후 재계산
        comment: comment || '',
        updated_at: new Date().toISOString()
      })
      .eq('id', id);
    if (error) throw new Error(error.message);

    // 업데이트 후 정확한 반평균 계산 및 일괄 업데이트
    if (existing.class_name && existing.exam_date) {
      const classAverage = await this.calculateClassAverage(existing.class_name, existing.exam_date);
      // 해당 반/날짜의 모든 성적 레코드의 반평균을 동일하게 업데이트
      const { error: updateError } = await supabase
        .from('scores')
        .update({ class_average: classAverage })
        .eq('class_name', existing.class_name)
        .eq('exam_date', existing.exam_date);
      if (updateError) {
        console.error('반평균 일괄 업데이트 실패:', updateError);
        // 에러가 발생해도 저장된 성적은 반환 (반평균만 업데이트 실패)
      }
    }

    const updatedScore = await this.getById(id);
    return updatedScore;
  }

  // 성적 삭제
  static async delete(id) {
    // 삭제 전 성적 정보 조회 (반평균 재계산용)
    const existing = await this.getById(id);
    const className = existing?.class_name;
    const examDate = existing?.exam_date;

    const deleteHistory = supabase.from('kakao_send_history').delete().eq('score_id', id);
    const deleteAccess = supabase.from('report_access').delete().eq('score_id', id);
    const deleteScore = supabase.from('scores').delete().eq('id', id);
    const results = await Promise.all([deleteHistory, deleteAccess, deleteScore]);
    const last = results[2];
    if (last.error) throw new Error(last.error.message);

    // 삭제 후 반평균 재계산 및 일괄 업데이트
    if (className && examDate) {
      const classAverage = await this.calculateClassAverage(className, examDate);
      // 해당 반/날짜의 모든 성적 레코드의 반평균을 동일하게 업데이트
      const { error: updateError } = await supabase
        .from('scores')
        .update({ class_average: classAverage })
        .eq('class_name', className)
        .eq('exam_date', examDate);
      if (updateError) {
        console.error('반평균 일괄 업데이트 실패:', updateError);
        // 에러가 발생해도 삭제는 성공 (반평균만 업데이트 실패)
      }
    }

    return true;
  }

  // 이전 성적 조회 (비교용)
  static async getPreviousScore(studentId, examDate) {
    const { data, error } = await supabase
      .from('scores')
      .select('*')
      .eq('student_id', studentId)
      .lt('exam_date', examDate)
      .order('exam_date', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data || null;
  }

  // 최근 성적 조회 (기준 날짜 포함, 제한 개수)
  static async getRecentScores(studentId, examDate, limit = 6, className = null) {
    let query = supabase
      .from('scores')
      .select('*')
      .eq('student_id', studentId)
      .lte('exam_date', examDate)
      .order('exam_date', { ascending: false })
      .limit(limit);
    if (className) {
      query = query.eq('class_name', className);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    if (data) {
      data.forEach(d => {
        d.assignment_exempt = d.assignment_score === null;
      });
    }
    return data || [];
  }

  // 임시저장 데이터 저장
  static async saveDraft(className, examDate, draftData, lastModifiedBy) {
    const { data: existing, error: findError } = await supabase
      .from('score_drafts')
      .select('id')
      .eq('class_name', className)
      .eq('exam_date', examDate)
      .maybeSingle();

    if (findError) throw new Error(findError.message);

    const payload = {
      class_name: className,
      exam_date: examDate,
      draft_data: draftData,
      last_modified_by: lastModifiedBy,
      updated_at: new Date().toISOString()
    };

    if (existing) {
      const { error } = await supabase
        .from('score_drafts')
        .update(payload)
        .eq('id', existing.id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase
        .from('score_drafts')
        .insert(payload);
      if (error) throw new Error(error.message);
    }
    return true;
  }

  // 임시저장 데이터 조회
  static async getDraft(className, examDate) {
    const { data, error } = await supabase
      .from('score_drafts')
      .select('*')
      .eq('class_name', className)
      .eq('exam_date', examDate)
      .maybeSingle();
    
    if (error) throw new Error(error.message);
    return data || null;
  }

  // 임시저장 데이터 삭제
  static async deleteDraft(className, examDate) {
    const { error } = await supabase
      .from('score_drafts')
      .delete()
      .eq('class_name', className)
      .eq('exam_date', examDate);
    
    if (error) throw new Error(error.message);
    return true;
  }
}
