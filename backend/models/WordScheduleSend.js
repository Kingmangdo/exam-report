import crypto from 'crypto';
import { supabase } from './supabase.js';
import { WordScheduleRun, computePart, studentPhoneOf } from './WordScheduleRun.js';
import { sendAligoAlimtalk } from '../utils/kakaoHandler.js';
import { renderWordMessage, isAligoSuccess } from '../utils/wordMessage.js';

const linkBase = () => String(process.env.WORD_LINK_BASE_URL || 'https://exam-report.vercel.app').replace(/\/+$/, '');
const templateCode = () => String(process.env.ALIGO_WORD_TEMPLATE_CODE || '').trim();

export class WordScheduleSend {
  // 알리고 템플릿이 연결되었는지 (ALIGO_WORD_TEMPLATE_CODE 설정 여부)
  static config() {
    return { template_ready: Boolean(templateCode()) };
  }

  static async getOrCreateToken(studentId) {
    const { data: existing } = await supabase
      .from('word_student_links')
      .select('token')
      .eq('student_id', studentId)
      .maybeSingle();
    if (existing?.token) return existing.token;

    const token = crypto.randomBytes(24).toString('hex');
    const { error } = await supabase.from('word_student_links').insert({ student_id: studentId, token });
    if (error) {
      if (error.code === '23505') {
        const { data: again } = await supabase.from('word_student_links').select('token').eq('student_id', studentId).single();
        if (again?.token) return again.token;
      }
      throw new Error(error.message);
    }
    return token;
  }

  static async loadLog(logId) {
    const { data, error } = await supabase
      .from('word_send_logs')
      .select('*, students(id, name, phone, student_no)')
      .eq('id', logId)
      .single();
    if (error || !data) throw new Error('발송 기록을 찾을 수 없습니다.');
    if (data.kind !== 'test') throw new Error('시험 범위 기록만 발송할 수 있습니다.');
    return data;
  }

  static async buildMessage(log) {
    const token = await this.getOrCreateToken(log.student_id);
    return renderWordMessage({
      studentName: log.students?.name || '',
      testDate: log.test_date,
      parts: log.parts,
      note: log.note,
      koreanRatio: log.korean_ratio,
      link: `${linkBase()}/word/${token}`
    });
  }

  static async preview(logId) {
    const log = await this.loadLog(logId);
    return {
      message: await this.buildMessage(log),
      receiver: studentPhoneOf(log.students) || null,
      template_ready: this.config().template_ready
    };
  }

  static async sendOne(log) {
    const code = templateCode();
    if (!code) throw new Error('알리고 단어시험 템플릿이 아직 연결되지 않았습니다.');

    const phone = studentPhoneOf(log.students);
    if (!phone) {
      await supabase.from('word_send_logs').update({ send_status: 'skipped', send_error: '학생 번호 없음' }).eq('id', log.id);
      return { status: 'skipped', reason: '학생 번호 없음' };
    }

    const message = await this.buildMessage(log);
    try {
      const result = await sendAligoAlimtalk({
        receiver_1: phone,
        subject_1: '단어시험 안내',
        message_1: message,
        tpl_code: code
      });
      if (isAligoSuccess(result)) {
        await supabase
          .from('word_send_logs')
          .update({ send_status: 'sent', send_error: null, sent_at: new Date().toISOString() })
          .eq('id', log.id);
        return { status: 'sent' };
      }
      const reason = result?.message || '알리고 응답 실패';
      await supabase.from('word_send_logs').update({ send_status: 'failed', send_error: reason }).eq('id', log.id);
      return { status: 'failed', reason };
    } catch (error) {
      await supabase.from('word_send_logs').update({ send_status: 'failed', send_error: error.message }).eq('id', log.id);
      return { status: 'failed', reason: error.message };
    }
  }

  static async sendLog(logId) {
    const log = await this.loadLog(logId);
    if (log.send_status === 'sent') throw new Error('이미 발송된 기록입니다.');
    const result = await this.sendOne(log);
    return result;
  }

  // 한 반의 해당 시험일 기록을 발송한다. 이미 성공한 학생은 건너뛰어 재시도해도 중복 발송되지 않는다.
  static async sendClass(classId, testDate) {
    if (!templateCode()) throw new Error('알리고 단어시험 템플릿이 아직 연결되지 않았습니다.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(testDate || ''))) throw new Error('시험일을 선택해 주세요.');

    const { data: logs, error } = await supabase
      .from('word_send_logs')
      .select('*, students(id, name, phone, student_no)')
      .eq('class_id', classId)
      .eq('test_date', testDate)
      .eq('kind', 'test')
      .in('send_status', ['pending', 'failed', 'skipped'])
      .order('id', { ascending: true });
    if (error) throw new Error(error.message);
    if (!logs || !logs.length) throw new Error('발송할 기록이 없습니다. 이미 모두 발송했거나 범위를 확정하지 않았습니다.');

    const summary = { sent: 0, failed: 0, skipped: 0, failures: [] };
    for (const log of logs) {
      const r = await this.sendOne(log);
      summary[r.status] += 1;
      if (r.status !== 'sent') summary.failures.push({ student: log.students?.name, reason: r.reason });
    }
    return summary;
  }

  // 학생 개인 페이지: 이번 시험과 다음 두 번의 범위
  static async publicData(token) {
    if (!/^[a-f0-9]{48}$/.test(String(token || ''))) throw new Error('유효하지 않은 링크입니다.');

    const { data: link } = await supabase
      .from('word_student_links')
      .select('student_id, students(id, name)')
      .eq('token', token)
      .maybeSingle();
    if (!link) throw new Error('유효하지 않은 링크입니다.');

    const studentId = link.student_id;
    const { data: tests } = await supabase
      .from('word_send_logs')
      .select('class_id, class_name, test_date, parts, note, korean_ratio')
      .eq('student_id', studentId)
      .eq('kind', 'test')
      .order('test_date', { ascending: false })
      .order('id', { ascending: false })
      .limit(1);
    const current = tests && tests[0] ? tests[0] : null;

    let upcoming = [];
    let paused = false;
    if (current) {
      const own = await WordScheduleRun.tracksFor([studentId]);
      let rows = own;
      if (!rows.length && current.class_id) rows = await WordScheduleRun.classAssignments(current.class_id);
      if (current.class_id) {
        const { data: plan } = await supabase.from('class_word_plans').select('paused').eq('class_id', current.class_id).maybeSingle();
        paused = Boolean(plan?.paused);
      }
      if (!paused) upcoming = [0, 1].map(i => rows.map(r => computePart(r, i))).filter(parts => parts.length);
    }

    return {
      student_name: link.students?.name || '',
      current,
      upcoming,
      paused
    };
  }
}
