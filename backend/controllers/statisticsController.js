import { Statistics } from '../models/Statistics.js';

// 이달의 단어왕 조회
export const getCounselingStatus = async (req, res) => {
  try {
    const data = await Statistics.getCounselingStatus();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: '상담 현황 조회 중 오류가 발생했습니다.', error: error.message });
  }
};

export const getWordKings = async (req, res) => {
  try {
    const data = await Statistics.getWordKings();
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: '단어왕 통계 조회 중 오류가 발생했습니다.', error: error.message });
  }
};

// 학생별 통계
export const getStudentStatistics = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { start_date, end_date } = req.query;

    const statistics = await Statistics.getStudentStatistics(
      studentId,
      start_date || null,
      end_date || null
    );

    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: '학생별 통계 조회 중 오류가 발생했습니다.',
      error: error.message
    });
  }
};

// 반별 통계
export const getClassStatistics = async (req, res) => {
  try {
    const { classId } = req.params;
    const { exam_date } = req.query;

    const statistics = await Statistics.getClassStatistics(classId, exam_date || null);

    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: '반별 통계 조회 중 오류가 발생했습니다.',
      error: error.message
    });
  }
};

// 전체 통계 (대시보드용)
export const getOverallStatistics = async (req, res) => {
  try {
    const statistics = await Statistics.getOverallStatistics();

    res.json({
      success: true,
      data: statistics
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: '전체 통계 조회 중 오류가 발생했습니다.',
      error: error.message
    });
  }
};
