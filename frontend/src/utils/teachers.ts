// 상담자·담임 선택에 쓰는 선생님 이름 목록
export const TEACHER_NAMES = ['첼시원장', '제임스T', '마이크T'];

const LAST_COUNSELOR_KEY = 'lastCounselorName';

// 마지막으로 상담일지를 쓴 선생님 이름 (여러 선생님이 계정을 같이 쓰므로 브라우저에 기억해 둔다)
export const getLastCounselor = (): string => localStorage.getItem(LAST_COUNSELOR_KEY) || '';
export const setLastCounselor = (name: string) => {
  if (name) localStorage.setItem(LAST_COUNSELOR_KEY, name);
};
