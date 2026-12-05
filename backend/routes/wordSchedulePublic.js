import express from 'express';
import * as controller from '../controllers/wordScheduleController.js';

const router = express.Router();

// 로그인 없이 개인 링크로 접속한다. GET /api/word-public/:token
router.get('/:token', controller.publicData);

export default router;
