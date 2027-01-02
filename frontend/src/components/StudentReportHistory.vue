<template>
  <div>
    <!-- 1단계: 성적표 종류 선택 -->
    <div v-if="!reportType">
      <p class="text-sm text-gray-600 mb-4">조회할 성적표 종류를 선택해주세요.</p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          v-for="(label, key) in reportTypeLabels"
          :key="key"
          type="button"
          @click="selectReportType(key as ReportType)"
          class="p-5 border-2 rounded-xl text-center hover:border-blue-500 hover:bg-blue-50 transition"
        >
          <div class="text-lg font-bold text-gray-900">{{ label }}</div>
          <div class="text-xs text-gray-500 mt-2">{{ reportTypeHints[key as ReportType] }}</div>
        </button>
      </div>
    </div>

    <!-- 2단계: 기간 설정 + 목록 -->
    <div v-else>
      <div class="flex flex-wrap items-end gap-3 mb-4">
        <button type="button" @click="backToReportTypeSelect" class="px-3 py-2 text-sm border rounded-lg text-gray-700 hover:bg-gray-50">
          ← 종류 다시 선택
        </button>
        <span class="px-3 py-2 text-sm font-bold text-blue-700 bg-blue-50 rounded-lg">{{ reportTypeLabels[reportType] }}</span>
        <template v-if="reportType !== 'leveltest'">
          <div>
            <label class="block text-xs text-gray-500 mb-1">발송일 (시작)</label>
            <input v-model="reportFrom" type="date" class="px-3 py-2 text-sm border rounded-lg" />
          </div>
          <div>
            <label class="block text-xs text-gray-500 mb-1">발송일 (종료)</label>
            <input v-model="reportTo" type="date" class="px-3 py-2 text-sm border rounded-lg" />
          </div>
          <button
            type="button"
            @click="fetchReportHistory"
            :disabled="reportLoading"
            class="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700 disabled:opacity-50"
          >
            조회
          </button>
          <span class="text-xs text-gray-400">기본값은 최근 1개월, 발송 성공한 성적표만 표시됩니다.</span>
        </template>
        <span v-else class="text-xs text-gray-400">레벨테스트는 발송 여부와 기간에 관계없이 모두 표시됩니다.</span>
      </div>

      <div v-if="reportLoading" class="text-center py-10 text-gray-400 text-sm">불러오는 중...</div>
      <div v-else-if="reportError" class="text-center py-10 text-red-500 text-sm">{{ reportError }}</div>
      <div v-else-if="reportRows.length === 0" class="text-center py-10 text-gray-400 text-sm">
        조회된 성적표가 없습니다.
      </div>
      <div v-else class="overflow-x-auto border rounded-lg">
        <table class="min-w-full divide-y divide-gray-200 text-sm">
          <thead class="bg-gray-50">
            <tr>
              <th v-if="reportType !== 'leveltest'" class="px-3 py-2 text-left font-bold text-gray-700">발송일시</th>
              <th class="px-3 py-2 text-left font-bold text-gray-700">{{ reportType === 'leveltest' ? '테스트일' : '시험일' }}</th>
              <th v-if="reportType !== 'leveltest'" class="px-3 py-2 text-left font-bold text-gray-700">반</th>
              <template v-if="reportType === 'daily'">
                <th class="px-3 py-2 text-right font-bold text-gray-700">RT</th>
                <th class="px-3 py-2 text-right font-bold text-gray-700">단어</th>
                <th class="px-3 py-2 text-right font-bold text-gray-700">과제</th>
              </template>
              <th v-else class="px-3 py-2 text-right font-bold text-gray-700">총점</th>
              <th class="px-3 py-2 text-right font-bold text-gray-700">평균</th>
              <th class="px-3 py-2 text-center font-bold text-gray-700">성적표</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100">
            <tr v-for="row in reportRows" :key="row.key" class="hover:bg-gray-50">
              <td v-if="reportType !== 'leveltest'" class="px-3 py-2 whitespace-nowrap text-gray-600">{{ formatSentAt(row.sent_at) }}</td>
              <td class="px-3 py-2 whitespace-nowrap text-gray-900 font-medium">{{ row.exam_date }}</td>
              <td v-if="reportType !== 'leveltest'" class="px-3 py-2 whitespace-nowrap text-gray-600">{{ row.class_name || '-' }}</td>
              <template v-if="reportType === 'daily'">
                <td class="px-3 py-2 text-right">{{ formatReportScore(row.rt_score) }}</td>
                <td class="px-3 py-2 text-right">{{ formatReportScore(row.word_score) }}</td>
                <td class="px-3 py-2 text-right">{{ formatReportScore(row.assignment_score) }}</td>
              </template>
              <td v-else class="px-3 py-2 text-right">{{ formatReportScore(row.total_score) }}</td>
              <td class="px-3 py-2 text-right font-bold">{{ formatReportScore(row.average_score) }}</td>
              <td class="px-3 py-2 text-center">
                <button
                  type="button"
                  @click="openReport(row)"
                  :disabled="openingReportKey === row.key"
                  class="px-3 py-1 text-xs bg-blue-600 text-white rounded font-bold hover:bg-blue-700 disabled:opacity-50"
                >
                  {{ openingReportKey === row.key ? '여는 중...' : '보기' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="!reportLoading && reportRows.length" class="text-xs text-gray-400 mt-2">총 {{ reportRows.length }}건</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { studentApi, reportApi, kakaoApi, reservationApi } from '../services/api';

type ReportType = 'daily' | 'bimonthly' | 'leveltest';

const props = defineProps<{ studentId: number }>();

const reportTypeLabels: Record<ReportType, string> = {
  daily: '데일리',
  bimonthly: '바이먼슬리',
  leveltest: '레벨테스트'
};
const reportTypeHints: Record<ReportType, string> = {
  daily: '발송 성공한 성적표 (기간 조회)',
  bimonthly: '발송 성공한 성적표 (기간 조회)',
  leveltest: '발송과 관계없이 전체'
};

const reportType = ref<ReportType | null>(null);
const reportFrom = ref('');
const reportTo = ref('');
const reportRows = ref<any[]>([]);
const reportAccess = ref<{ name: string; last4: string } | null>(null);
const reportLoading = ref(false);
const reportError = ref('');
const openingReportKey = ref('');

const toYmd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// 학생이 바뀌면 처음 상태(종류 선택, 최근 1개월)로 되돌린다.
const reset = () => {
  reportType.value = null;
  reportRows.value = [];
  reportError.value = '';
  const today = new Date();
  const monthAgo = new Date(today);
  monthAgo.setMonth(monthAgo.getMonth() - 1);
  reportFrom.value = toYmd(monthAgo);
  reportTo.value = toYmd(today);
};
watch(() => props.studentId, reset, { immediate: true });

const backToReportTypeSelect = () => {
  reportType.value = null;
  reportRows.value = [];
  reportError.value = '';
};

const selectReportType = async (type: ReportType) => {
  reportType.value = type;
  await fetchReportHistory();
};

const fetchReportHistory = async () => {
  if (!reportType.value) return;
  reportError.value = '';
  reportRows.value = [];
  if (reportType.value !== 'leveltest') {
    if (!reportFrom.value || !reportTo.value) {
      reportError.value = '조회 기간을 입력해주세요.';
      return;
    }
    if (reportFrom.value > reportTo.value) {
      reportError.value = '시작일이 종료일보다 늦을 수 없습니다.';
      return;
    }
  }
  reportLoading.value = true;
  try {
    const res = await studentApi.getReportHistory(props.studentId, {
      type: reportType.value,
      from: reportFrom.value,
      to: reportTo.value
    });
    reportRows.value = res.data.data || [];
    reportAccess.value = (res.data as any).access || null;
  } catch (err: any) {
    reportError.value = err.response?.data?.message || '성적표 이력을 불러오지 못했습니다.';
  } finally {
    reportLoading.value = false;
  }
};

const formatSentAt = (iso?: string | null) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const yy = String(d.getFullYear()).slice(2);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${yy}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const formatReportScore = (value: any) => {
  if (value === null || value === undefined || value === '') return '-';
  const n = Number(value);
  return Number.isNaN(n) ? '-' : n.toFixed(1);
};

// 성적표 링크를 만들어 새 탭에서 바로 보여준다. (이름·연락처 인증은 자동 처리)
const openReport = async (row: any) => {
  if (!reportType.value || !reportAccess.value) return;
  const type = reportType.value;
  // 팝업 차단을 피하려고 클릭 직후 빈 창을 먼저 연다.
  const win = window.open('', '_blank');
  openingReportKey.value = row.key;
  try {
    let token = '';
    let path = '';
    let name = reportAccess.value.name;
    let last4 = reportAccess.value.last4;

    if (type === 'daily') {
      const res = await reportApi.generateLink(row.target_id);
      token = res.data.data?.token || '';
      path = `/report/${token}`;
    } else if (type === 'bimonthly') {
      const res = await kakaoApi.generateBimonthlyLink(row.target_id);
      token = res.data.data?.token || '';
      path = `/report/bimonthly/${token}`;
    } else {
      name = row.access_name;
      last4 = row.access_last4;
      const res = await reservationApi.generateReportLink(row.target_id, name, last4);
      token = res.data.data?.token || '';
      path = `/report/level-test/${token}`;
    }
    if (!token) throw new Error('링크를 만들지 못했습니다.');

    const url = `${window.location.origin}${path}?n=${encodeURIComponent(name)}&p=${encodeURIComponent(last4)}`;
    if (win) win.location.href = url;
    else window.open(url, '_blank');
  } catch (err: any) {
    win?.close();
    alert(err.response?.data?.message || err.message || '성적표를 열 수 없습니다.');
  } finally {
    openingReportKey.value = '';
  }
};
</script>
