<template>
  <div class="min-h-screen bg-gray-100 py-8 px-4">
    <div class="max-w-md mx-auto">
      <div v-if="loading" class="text-center text-gray-500 py-12">불러오는 중입니다...</div>

      <div v-else-if="error" class="bg-white rounded-2xl shadow p-6 text-center text-gray-700">
        {{ error }}
      </div>

      <div v-else class="space-y-4">
        <div class="bg-primary text-white rounded-2xl p-5">
          <div class="text-xs opacity-80">독강영어 단어시험 범위</div>
          <div class="text-xl font-bold mt-1">{{ data.student_name }} 학생</div>
        </div>

        <div v-if="!data.current" class="bg-white rounded-2xl shadow p-5 text-sm text-gray-600">
          아직 안내된 단어시험 범위가 없습니다.
        </div>

        <template v-else>
          <div class="bg-white rounded-2xl shadow p-5">
            <div class="text-xs font-bold text-gray-500">이번 시험</div>
            <div class="text-lg font-bold text-gray-800 mt-1">{{ formatDate(data.current.test_date) }}</div>
            <div class="mt-3 space-y-1">
              <template v-if="data.current.parts.length">
                <div v-for="p in data.current.parts" :key="p.book_id" class="text-sm text-gray-800">{{ partText(p) }}</div>
              </template>
              <div v-else class="text-sm text-gray-800">교과서 범위: {{ data.current.note }}</div>
            </div>
            <div class="mt-3 text-xs text-gray-500">
              기준: 한국어 {{ data.current.korean_ratio ?? 100 }}% · 영어 {{ 100 - (data.current.korean_ratio ?? 100) }}%
            </div>
          </div>

          <div v-if="data.paused" class="bg-amber-50 text-amber-800 rounded-2xl p-5 text-sm">
            내신 기간입니다. 단어 범위는 내신 이후 다시 안내됩니다.
          </div>

          <div v-for="(parts, i) in data.upcoming" :key="i" class="bg-white rounded-2xl shadow p-5">
            <div class="text-xs font-bold text-gray-500">{{ i === 0 ? '다음 시험' : '그다음 시험' }} 예정 범위</div>
            <div class="mt-2 space-y-1">
              <div v-for="p in parts" :key="p.book_id" class="text-sm text-gray-800">{{ partText(p) }}</div>
            </div>
          </div>
          <p v-if="data.upcoming.length" class="text-xs text-gray-500 px-1">예정 범위는 학원 일정에 따라 바뀔 수 있습니다.</p>
        </template>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { wordScheduleApi } from '../services/api';

const route = useRoute();
const loading = ref(true);
const error = ref('');
const data = ref<any>(null);

const partText = (p: any) => `${p.book_name} ${p.cycle}회독 ${p.unit_label} ${p.units.join('·')}`;
const formatDate = (value: string) => {
  const d = new Date(`${value}T00:00:00`);
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${days[d.getDay()]})`;
};

onMounted(async () => {
  try {
    const res = await wordScheduleApi.getPublic(String(route.params.token));
    data.value = res.data.data;
  } catch (e: any) {
    error.value = e?.response?.data?.message || '링크를 확인할 수 없습니다.';
  } finally {
    loading.value = false;
  }
});
</script>
