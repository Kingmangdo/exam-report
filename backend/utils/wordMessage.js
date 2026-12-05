// 단어시험 안내 알림톡 문구.
// 알리고에 등록할 템플릿은 WORD_TEMPLATE_TEXT와 글자·줄바꿈이 똑같아야 한다.
// 템플릿이 승인되면 이 문구를 승인된 원문으로 교체한다.

export const WORD_TEMPLATE_TEXT = `[독강영어 단어시험 안내]

#{학생명} 학생의 단어시험 범위입니다.

▶ 시험일: #{시험일}
▶ 범위
#{범위}
▶ 기준: #{기준}

지난 범위와 다음 두 번의 시험 범위는 아래 링크에서 다시 확인할 수 있습니다.
#{링크}`;

export const WORD_TEMPLATE_VARIABLES = ['학생명', '시험일', '범위', '기준', '링크'];

export const formatPart = (p) => `${p.book_name} ${p.cycle}회독 ${p.unit_label} ${p.units.join('·')}`;

export const formatTestDate = (value) => {
  const d = new Date(`${value}T00:00:00`);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${days[d.getDay()]})`;
};

export const renderWordMessage = ({ studentName, testDate, parts, note, koreanRatio, link }) => {
  const range = parts && parts.length
    ? parts.map(p => `- ${formatPart(p)}`).join('\n')
    : `- 교과서 범위: ${note || ''}`;
  const basis = `한국어 ${koreanRatio ?? 100}% · 영어 ${100 - (koreanRatio ?? 100)}%`;

  const values = {
    학생명: studentName,
    시험일: formatTestDate(testDate),
    범위: range,
    기준: basis,
    링크: link
  };

  return WORD_TEMPLATE_TEXT.replace(/#\{([^}]+)\}/g, (_, key) => values[key] ?? '');
};

export const isAligoSuccess = (result) => {
  if (!result) return false;
  if (result.result_code == 1 || String(result.result_code) === '1') return true;
  if (result.code == 0 || String(result.code) === '0') return true;
  if (result.message && (result.message.includes('성공') || result.message.toLowerCase().includes('success'))) return true;
  return false;
};
