import express from 'express';
import { Setting } from '../models/Setting.js';
import { authenticate, adminOnly } from '../middleware/auth.js';

const router = express.Router();
const KEY = 'daily_board_notice';
const MAX_LENGTH = 5000;

router.use(authenticate);

const parse = (raw) => {
  if (!raw) return { content: '', updated_by: '', updated_at: null };
  try {
    const v = JSON.parse(raw);
    return { content: v.content || '', updated_by: v.updated_by || '', updated_at: v.updated_at || null };
  } catch {
    return { content: String(raw), updated_by: '', updated_at: null };
  }
};

// GET /api/notice  (로그인한 모든 사용자)
router.get('/', async (req, res) => {
  try {
    res.json({ success: true, data: parse(await Setting.get(KEY)) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/notice  (관리자만)
router.put('/', adminOnly, async (req, res) => {
  try {
    const content = String(req.body?.content ?? '');
    if (content.length > MAX_LENGTH) {
      return res.status(400).json({ success: false, message: `공지는 ${MAX_LENGTH}자까지 저장할 수 있습니다.` });
    }
    const value = { content, updated_by: req.user?.name || req.user?.username || '', updated_at: new Date().toISOString() };
    await Setting.set(KEY, JSON.stringify(value));
    res.json({ success: true, data: value });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
