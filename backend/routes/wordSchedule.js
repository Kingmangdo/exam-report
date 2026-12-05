import express from 'express';
import * as controller from '../controllers/wordScheduleController.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(authenticate);

// 스태프 계정은 단어 스케줄을 사용하지 않는다. (프론트 메뉴 권한과 동일)
router.use((req, res, next) => {
  if (req.user?.role !== 'admin' && req.user?.username?.startsWith('staff')) {
    return res.status(403).json({ success: false, message: '접근 권한이 없습니다.' });
  }
  next();
});

router.get('/books', controller.listBooks);
router.post('/books', controller.createBook);
router.get('/classes', controller.listClassPlans);
router.put('/classes/:classId/plan', controller.updateClassPlan);
router.post('/classes/:classId/books', controller.attachBook);
router.put('/assignments/:assignmentId', controller.updateAssignment);
router.delete('/assignments/:assignmentId', controller.detachBook);

router.get('/classes/:classId/students', controller.listClassStudents);
router.get('/classes/:classId/confirmed-dates', controller.classConfirmedDates);
router.post('/classes/:classId/confirm', controller.confirmClass);
router.get('/students/:studentId/logs', controller.studentLogs);
router.post('/students/:studentId/individual', controller.makeIndividual);
router.delete('/students/:studentId/individual', controller.returnToClass);
router.post('/students/:studentId/tracks', controller.addTrack);
router.post('/students/:studentId/move', controller.resolveMove);
router.get('/send-config', controller.sendConfig);
router.post('/classes/:classId/send', controller.sendClass);
router.get('/logs/:logId/preview', controller.previewLog);
router.post('/logs/:logId/send', controller.sendLog);
router.put('/tracks/:trackId', controller.updateTrack);
router.delete('/tracks/:trackId', controller.removeTrack);

export default router;
