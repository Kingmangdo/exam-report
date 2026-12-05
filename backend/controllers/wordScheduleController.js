import { WordSchedule } from '../models/WordSchedule.js';
import { WordScheduleRun } from '../models/WordScheduleRun.js';
import { WordScheduleSend } from '../models/WordScheduleSend.js';

const wrap = (handler) => async (req, res) => {
  try {
    const data = await handler(req);
    res.json({ success: true, data });
  } catch (error) {
    console.error('[word-schedule]', error.message);
    res.status(400).json({ success: false, message: error.message });
  }
};

const id = (value) => Number(value);

export const listBooks = wrap(() => WordSchedule.listBooks());
export const createBook = wrap((req) => WordSchedule.createBook(req.body || {}));
export const listClassPlans = wrap(() => WordSchedule.listClassPlans());
export const updateClassPlan = wrap((req) => WordSchedule.updateClassPlan(id(req.params.classId), req.body || {}));
export const attachBook = wrap((req) => WordSchedule.attachBook(id(req.params.classId), id(req.body?.book_id)));
export const updateAssignment = wrap((req) => WordSchedule.updateAssignment(id(req.params.assignmentId), req.body || {}));
export const detachBook = wrap(async (req) => {
  await WordSchedule.detachBook(id(req.params.assignmentId));
  return null;
});

// 2단계: 학생 목록, 기록, 확정, 개인 진행, 반 이동
export const listClassStudents = wrap((req) => WordScheduleRun.listClassStudents(id(req.params.classId)));
export const classConfirmedDates = wrap((req) => WordScheduleRun.classConfirmedDates(id(req.params.classId)));
export const confirmClass = wrap((req) => WordScheduleRun.confirm(id(req.params.classId), req.body || {}, req.user?.name));
export const studentLogs = wrap((req) => WordScheduleRun.studentLogs(id(req.params.studentId)));
export const makeIndividual = wrap(async (req) => {
  await WordScheduleRun.makeIndividual(id(req.params.studentId), id(req.body?.class_id));
  return null;
});
export const returnToClass = wrap(async (req) => {
  await WordScheduleRun.returnToClass(id(req.params.studentId));
  return null;
});
export const addTrack = wrap((req) => WordScheduleRun.addTrack(id(req.params.studentId), id(req.body?.book_id)));
export const updateTrack = wrap((req) => WordScheduleRun.updateTrack(id(req.params.trackId), req.body || {}));
export const removeTrack = wrap(async (req) => {
  await WordScheduleRun.removeTrack(id(req.params.trackId));
  return null;
});
// 3단계: 알림톡 발송, 문구 미리보기, 학생 개인 페이지
export const sendConfig = wrap(() => WordScheduleSend.config());
export const previewLog = wrap((req) => WordScheduleSend.preview(id(req.params.logId)));
export const sendLog = wrap((req) => WordScheduleSend.sendLog(id(req.params.logId)));
export const sendClass = wrap((req) => WordScheduleSend.sendClass(id(req.params.classId), req.body?.test_date));
export const publicData = wrap((req) => WordScheduleSend.publicData(req.params.token));

export const resolveMove = wrap(async (req) => {
  await WordScheduleRun.resolveMove(id(req.params.studentId), id(req.body?.class_id), req.body?.mode, req.user?.name);
  return null;
});
