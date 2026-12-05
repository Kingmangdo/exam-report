<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h2 class="text-2xl font-bold text-gray-800">단어 스케줄</h2>
    </div>

    <div v-if="loading" class="text-center py-8 text-gray-500">데이터를 불러오는 중입니다...</div>

    <div v-else-if="loadError" class="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 text-sm">
      {{ loadError }}
    </div>

    <div v-else class="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-4">
      <!-- 반 목록 -->
      <aside class="bg-white border rounded-xl overflow-hidden self-start">
        <input
          v-model="classFilter"
          type="text"
          placeholder="반 이름 검색 (전체 반에서 찾기)"
          class="w-full px-4 py-3 border-b text-sm focus:outline-none"
        />
        <div v-if="!classFilter.trim()" class="flex flex-wrap gap-1.5 p-3 border-b bg-gray-50">
          <button
            v-for="t in categoryTabs"
            :key="t.id"
            class="px-2.5 py-1 rounded-full border text-xs"
            :class="currentTab === t.id ? 'bg-primary text-white border-primary font-bold' : 'bg-white text-gray-700'"
            @click="currentTab = t.id"
          >
            {{ t.label }} {{ countOf(t.id) }}
          </button>
        </div>
        <div v-else class="px-4 py-2 text-xs text-gray-500 border-b bg-gray-50">검색 결과 {{ filteredClasses.length }}개 (전체 분류)</div>
        <div class="max-h-[70vh] overflow-y-auto">
          <button
            v-for="c in filteredClasses"
            :key="c.id"
            class="w-full text-left px-4 py-3 border-b hover:bg-gray-50"
            :class="c.id === selectedId ? 'bg-blue-50' : ''"
            @click="selectClass(c.id)"
          >
            <div class="font-bold text-sm text-gray-800">{{ c.name }}</div>
            <div class="text-xs text-gray-500 mt-1">
              <template v-if="c.books.length">{{ c.books.map((b: any) => b.word_books.name).join(' + ') }}</template>
              <template v-else>단어장 미설정</template>
            </div>
          </button>
          <div v-if="!filteredClasses.length" class="px-4 py-6 text-sm text-gray-500">반이 없습니다.</div>
        </div>
      </aside>

      <!-- 반 설정 -->
      <section v-if="selected" class="bg-white border rounded-xl p-5">
        <h3 class="text-lg font-bold text-gray-800">{{ selected.name }}</h3>
        <p class="text-xs text-gray-500 mt-1">검색해서 단어장을 고르고, 고른 단어장마다 시험 범위와 현재 회독을 정합니다.</p>

        <div class="mt-5 max-w-xs">
          <label class="block text-xs font-bold text-gray-500 mb-1">한국어 시험 비율</label>
          <select
            :value="selected.korean_ratio"
            class="w-full px-3 py-2 border rounded text-sm"
            @change="changeRatio(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="r in ratioOptions" :key="r" :value="r">한국어 {{ r }}% · 영어 {{ 100 - r }}%</option>
          </select>
        </div>

        <!-- 연결된 단어장 -->
        <div class="mt-5 flex flex-wrap gap-2">
          <button
            v-for="b in selected.books"
            :key="b.id"
            class="px-3 py-1.5 rounded-full border text-sm"
            :class="b.id === openAssignmentId ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold' : 'text-gray-700'"
            @click="openAssignmentId = b.id"
          >
            {{ b.word_books.name }}
          </button>
          <span v-if="!selected.books.length" class="text-sm text-gray-400">연결된 단어장이 없습니다.</span>
        </div>

        <!-- 단어장 검색 -->
        <div class="mt-5">
          <label class="block text-xs font-bold text-gray-500 mb-1">단어장 검색</label>
          <input
            v-model="bookQuery"
            type="text"
            placeholder="키워드를 입력하세요"
            class="w-full px-3 py-2 border rounded text-sm"
          />
          <div v-if="bookQuery.trim()" class="flex flex-wrap gap-2 mt-2">
            <button
              v-for="book in foundBooks"
              :key="book.id"
              class="px-3 py-1.5 rounded-full border text-sm hover:bg-gray-50"
              @click="attach(book.id)"
            >
              {{ book.name }}
              <span class="text-xs text-gray-400 ml-1">{{ book.total_units }}{{ book.unit_label }} · {{ book.words_per_unit }}개</span>
            </button>
            <span v-if="!foundBooks.length" class="text-sm text-gray-500">일치하는 단어장이 없습니다.</span>
          </div>
          <p v-else class="text-xs text-gray-400 mt-2">검색어를 입력하면 해당 단어장만 표시됩니다.</p>

          <button class="mt-3 px-3 py-1.5 border rounded text-sm text-gray-700 hover:bg-gray-50" @click="showNewBook = !showNewBook">
            단어장 추가
          </button>

          <div v-if="showNewBook" class="mt-3 border rounded-lg p-4 bg-gray-50">
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">교재명</label>
                <input v-model="newBook.name" type="text" class="w-full px-3 py-2 border rounded text-sm bg-white" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">단원 단위</label>
                <select v-model="newBook.unit_label" class="w-full px-3 py-2 border rounded text-sm bg-white">
                  <option>Day</option>
                  <option>강</option>
                  <option>번호</option>
                </select>
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">총 단원 수</label>
                <input v-model.number="newBook.total_units" type="number" min="1" class="w-full px-3 py-2 border rounded text-sm bg-white" />
              </div>
              <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">단원당 단어 수</label>
                <input v-model.number="newBook.words_per_unit" type="number" min="1" class="w-full px-3 py-2 border rounded text-sm bg-white" />
              </div>
            </div>
            <div class="mt-3 flex gap-2">
              <button class="px-3 py-1.5 rounded bg-primary text-white text-sm font-bold" @click="createBook">등록</button>
              <button class="px-3 py-1.5 rounded border text-sm bg-white" @click="showNewBook = false">닫기</button>
            </div>
          </div>
        </div>

        <!-- 선택한 단어장 기준 -->
        <div v-if="openAssignment" class="mt-6 border rounded-lg p-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="font-bold text-gray-800">{{ openAssignment.word_books.name }} 기준</div>
              <div class="text-xs text-gray-500 mt-1">
                총 {{ openAssignment.word_books.total_units }}{{ openAssignment.word_books.unit_label }} ·
                {{ openAssignment.word_books.unit_label }}당 {{ openAssignment.word_books.words_per_unit }}개
              </div>
            </div>
            <button class="text-sm text-red-600 hover:underline" @click="detach(openAssignment.id)">이 교재 빼기</button>
          </div>

          <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
            <div v-for="f in assignmentFields" :key="f.key">
              <label class="block text-xs font-bold text-gray-500 mb-1">{{ f.label }}</label>
              <input
                :value="openAssignment[f.key]"
                type="number"
                min="1"
                class="w-full px-3 py-2 border rounded text-sm"
                @change="saveField(openAssignment, f.key, ($event.target as HTMLInputElement).value)"
              />
            </div>
          </div>
        </div>

        <!-- 내신 일시정지 -->
        <div class="mt-5 flex items-center gap-3">
          <label class="flex items-center gap-2 text-sm font-bold text-gray-700 cursor-pointer">
            <input type="checkbox" :checked="selected.paused" @change="togglePause(($event.target as HTMLInputElement).checked)" />
            내신 기간 (단어 위치 일시정지)
          </label>
          <span v-if="selected.paused" class="text-xs text-amber-700">확정하면 교과서 범위만 기록되고 단어 위치는 그대로입니다.</span>
        </div>

        <!-- 합산 단어 수 -->
        <div
          v-if="selected.books.length"
          class="mt-5 rounded-lg px-4 py-3 text-sm"
          :class="totalWords > 120 ? 'bg-amber-50 text-amber-800' : 'bg-green-50 text-green-800'"
        >
          한 회 예상 단어 수는 {{ totalWords }}개입니다.<span v-if="totalWords > 120"> 학원 기준 120개를 넘습니다.</span>
        </div>

        <!-- 다음 시험 범위 미리보기 -->
        <div v-if="selected.books.length" class="mt-5">
          <div class="text-sm font-bold text-gray-700 mb-2">다음 4회 범위 (계산 미리보기)</div>
          <table class="w-full text-sm">
            <tbody>
              <tr v-for="n in 4" :key="n" class="border-b align-top">
                <td class="py-2 pr-3 text-gray-500 w-16">{{ n === 1 ? '이번' : `+${n - 1}회` }}</td>
                <td class="py-2">
                  <div v-for="line in rangeLines(n - 1)" :key="line">{{ line }}</div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 시험 범위 확정 -->
        <div class="mt-6 border rounded-lg p-4 bg-gray-50">
          <div class="text-sm font-bold text-gray-800">시험 범위 확정</div>
          <p class="text-xs text-gray-500 mt-1">
            확정하면 이 반 학생 모두의 기록에 교재별 범위와 회독이 저장되고, 위치가 다음으로 이동합니다. 발송은 아래 알림톡 발송에서 따로 합니다.
          </p>
          <div class="flex flex-wrap items-end gap-3 mt-3">
            <div>
              <label class="block text-xs font-bold text-gray-500 mb-1">시험일</label>
              <input v-model="confirmDate" type="date" class="px-3 py-2 border rounded text-sm bg-white" />
            </div>
            <div v-if="selected.paused" class="flex-1 min-w-[200px]">
              <label class="block text-xs font-bold text-gray-500 mb-1">교과서 범위</label>
              <input v-model="confirmNote" type="text" placeholder="예: 3과 본문, 4과 본문" class="w-full px-3 py-2 border rounded text-sm bg-white" />
            </div>
            <button
              class="px-4 py-2 rounded bg-primary text-white text-sm font-bold disabled:opacity-50"
              :disabled="confirming || !students.length"
              @click="confirmClass"
            >
              {{ confirming ? '확정 중...' : '범위 확정' }}
            </button>
          </div>
          <div v-if="confirmedDates.length" class="text-xs text-gray-500 mt-3">최근 확정일: {{ confirmedDates.join(', ') }}</div>
        </div>

        <!-- 알림톡 발송 -->
        <div class="mt-4 border rounded-lg p-4">
          <div class="text-sm font-bold text-gray-800">알림톡 발송</div>
          <p class="text-xs text-gray-500 mt-1">확정한 시험일의 범위를 학생 번호로 발송합니다. 이미 성공한 학생은 다시 보내지 않고, 실패·번호 없음 학생만 다시 시도합니다.</p>
          <div v-if="!sendReady" class="mt-3 rounded bg-amber-50 text-amber-800 text-sm px-3 py-2">
            알림톡 발송은 준비 중입니다. (알리고 템플릿 승인 후 사용할 수 있습니다.) 문구 미리보기는 학생 상세에서 볼 수 있습니다.
          </div>
          <div class="flex flex-wrap items-end gap-3 mt-3">
            <div>
              <label class="block text-xs font-bold text-gray-500 mb-1">발송할 시험일</label>
              <select v-model="sendDate" class="px-3 py-2 border rounded text-sm bg-white">
                <option v-for="d in confirmedDates" :key="d" :value="d">{{ d }}</option>
              </select>
            </div>
            <button
              class="px-4 py-2 rounded bg-primary text-white text-sm font-bold disabled:opacity-50"
              :disabled="!sendReady || sending || !sendDate"
              @click="sendClass"
            >
              {{ sending ? '발송 중...' : '알림톡 발송' }}
            </button>
          </div>
        </div>

        <!-- 학생 목록 -->
        <div class="mt-6">
          <div class="text-sm font-bold text-gray-800 mb-2">학생 {{ students.length }}명</div>
          <div v-if="studentsLoading" class="text-sm text-gray-500">불러오는 중...</div>
          <table v-else class="w-full text-sm">
            <thead>
              <tr class="text-left text-xs text-gray-500 border-b">
                <th class="py-2 pr-2">이름</th>
                <th class="py-2 pr-2">진행</th>
                <th class="py-2 pr-2">이번 범위</th>
                <th class="py-2 pr-2">마지막 기록</th>
                <th class="py-2"></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in students" :key="s.id" class="border-b align-top">
                <td class="py-2 pr-2 font-bold text-gray-800">
                  {{ s.name }}
                  <span v-if="!s.has_phone" class="ml-1 text-[11px] font-normal text-red-600">번호 없음</span>
                </td>
                <td class="py-2 pr-2">
                  <span class="px-2 py-0.5 rounded-full text-xs" :class="s.mode === 'individual' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'">
                    {{ s.mode === 'individual' ? '개인 위치' : '반 범위' }}
                  </span>
                </td>
                <td class="py-2 pr-2 text-xs text-gray-700">
                  <div v-for="p in s.next_parts" :key="p.book_id">{{ partText(p) }}</div>
                  <span v-if="!s.next_parts.length" class="text-gray-400">-</span>
                </td>
                <td class="py-2 pr-2 text-xs text-gray-500">
                  <template v-if="s.latest_log">
                    {{ s.latest_log.test_date }} {{ s.latest_log.kind === 'move' ? '(반 이동 반영)' : '' }}
                    <span v-if="s.latest_log.kind === 'test'" class="ml-1 px-1.5 py-0.5 rounded text-[11px]" :class="statusClass(s.latest_log.send_status)">
                      {{ statusLabel(s.latest_log.send_status) }}
                    </span>
                  </template>
                  <template v-else>기록 없음</template>
                </td>
                <td class="py-2 text-right whitespace-nowrap">
                  <button class="text-xs text-blue-600 hover:underline" @click="openStudent(s)">기록·개인설정</button>
                </td>
              </tr>
              <tr v-for="s in studentsWithMove" :key="`move-${s.id}`" class="bg-amber-50 border-b">
                <td colspan="5" class="py-2 px-2 text-sm text-amber-900">
                  반관리에서 {{ s.name }} 학생의 반이 {{ s.pending_move.from_class_name }} → {{ selected.name }}(으)로 바뀐 것이 확인되었습니다. 단어 진행을 선택하세요.
                  <button class="ml-2 px-2 py-1 rounded bg-primary text-white text-xs font-bold" @click="resolveMove(s, 'join')">새 반 범위에 합류</button>
                  <button class="ml-1 px-2 py-1 rounded border bg-white text-xs font-bold" @click="resolveMove(s, 'keep')">기존 위치 유지</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- 학생 상세 -->
        <div v-if="detail" class="mt-4 border rounded-lg p-4">
          <div class="flex items-center justify-between">
            <div class="font-bold text-gray-800">{{ detail.name }}</div>
            <button class="text-sm text-gray-500 hover:underline" @click="detail = null">닫기</button>
          </div>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <template v-if="detail.mode === 'class'">
              <span class="text-xs text-gray-500">현재 반 범위를 따라갑니다. 신규·편입 학생은 개인 위치로 바꿔 진행 위치를 따로 정하세요.</span>
              <button class="px-3 py-1.5 rounded border text-xs font-bold" @click="makeIndividual">이 학생만 따로 진행</button>
            </template>
            <template v-else>
              <span class="text-xs text-purple-700">개인 위치로 진행 중입니다. 반 범위는 따라가지 않습니다.</span>
              <button class="px-3 py-1.5 rounded border text-xs font-bold" @click="returnToClass">반 범위로 복귀</button>
            </template>
          </div>

          <div v-if="detail.mode === 'individual'" class="mt-3 space-y-3">
            <div v-for="t in detail.tracks" :key="t.id" class="border rounded p-3">
              <div class="flex items-center justify-between">
                <div class="text-sm font-bold">{{ t.word_books.name }}</div>
                <button class="text-xs text-red-600 hover:underline" @click="removeTrack(t)">빼기</button>
              </div>
              <div class="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2">
                <div v-for="f in assignmentFields" :key="f.key">
                  <label class="block text-[11px] font-bold text-gray-500 mb-1">{{ f.label }}</label>
                  <input
                    :value="t[f.key]"
                    type="number"
                    min="1"
                    class="w-full px-2 py-1.5 border rounded text-sm"
                    @change="saveTrack(t, f.key, ($event.target as HTMLInputElement).value)"
                  />
                </div>
              </div>
            </div>
            <div>
              <input v-model="trackQuery" type="text" placeholder="개인 진행에 추가할 단어장 검색" class="w-full px-3 py-2 border rounded text-sm" />
              <div v-if="trackQuery.trim()" class="flex flex-wrap gap-2 mt-2">
                <button
                  v-for="book in foundTrackBooks"
                  :key="book.id"
                  class="px-3 py-1.5 rounded-full border text-sm hover:bg-gray-50"
                  @click="addTrack(book.id)"
                >{{ book.name }}</button>
                <span v-if="!foundTrackBooks.length" class="text-sm text-gray-500">일치하는 단어장이 없습니다.</span>
              </div>
            </div>
          </div>

          <div class="mt-4 text-sm font-bold text-gray-700">발송 기록</div>
          <div v-if="logsLoading" class="text-sm text-gray-500 mt-1">불러오는 중...</div>
          <div v-else-if="!logs.length" class="text-sm text-gray-400 mt-1">아직 기록이 없습니다.</div>
          <div v-else class="mt-1">
            <div v-for="l in logs" :key="l.id" class="py-2 border-b text-sm">
              <div class="font-bold text-gray-800">
                {{ l.test_date }}
                <span class="ml-1 text-xs font-normal text-gray-500">{{ l.class_name }}</span>
                <span v-if="l.kind === 'move'" class="ml-1 text-xs px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">반 이동</span>
              </div>
              <div v-for="p in l.parts" :key="p.book_id" class="text-gray-700">{{ partText(p) }}</div>
              <div v-if="l.note" class="text-xs text-gray-500">{{ l.note }}</div>
              <div v-if="l.kind === 'test'" class="mt-1 flex flex-wrap items-center gap-2 text-xs">
                <span class="px-1.5 py-0.5 rounded" :class="statusClass(l.send_status)">{{ statusLabel(l.send_status) }}</span>
                <span v-if="l.send_error" class="text-red-600">{{ l.send_error }}</span>
                <button class="text-blue-600 hover:underline" @click="previewLog(l)">알림톡 문구 보기</button>
                <button
                  v-if="l.send_status !== 'sent'"
                  class="text-blue-600 hover:underline disabled:text-gray-400"
                  :disabled="!sendReady"
                  @click="sendLog(l)"
                >이 기록만 발송</button>
              </div>
              <pre v-if="previewId === l.id" class="mt-2 p-3 rounded bg-gray-50 border text-xs whitespace-pre-wrap">{{ previewText }}</pre>
            </div>
          </div>
        </div>
      </section>

      <section v-else class="bg-white border rounded-xl p-8 text-sm text-gray-500">왼쪽에서 반을 선택하세요.</section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { wordScheduleApi } from '../services/api';

const loading = ref(true);
const loadError = ref('');
const classes = ref<any[]>([]);
const books = ref<any[]>([]);
const selectedId = ref<number | null>(null);
const openAssignmentId = ref<number | null>(null);
const classFilter = ref('');
const bookQuery = ref('');
const showNewBook = ref(false);
const newBook = ref({ name: '', unit_label: 'Day', total_units: 30, words_per_unit: 20 });

const ratioOptions = [100, 90, 80, 70, 50, 0];
const assignmentFields = [
  { key: 'window_size', label: '이번 시험 범위' },
  { key: 'step_size', label: '다음 이동' },
  { key: 'current_unit', label: '현재 시작' },
  { key: 'cycle_no', label: '현재 회독' }
];

const students = ref<any[]>([]);
const studentsLoading = ref(false);
const confirmedDates = ref<string[]>([]);
const confirmDate = ref(new Date().toISOString().slice(0, 10));
const confirmNote = ref('');
const confirming = ref(false);
const detail = ref<any>(null);
const logs = ref<any[]>([]);
const logsLoading = ref(false);
const trackQuery = ref('');

const sendReady = ref(false);
const sendDate = ref('');
const sending = ref(false);
const previewId = ref<number | null>(null);
const previewText = ref('');

const statusLabel = (status: string) =>
  ({ pending: '발송 전', sent: '발송 완료', failed: '발송 실패', skipped: '번호 없음' } as Record<string, string>)[status] || status;
const statusClass = (status: string) =>
  ({
    pending: 'bg-gray-100 text-gray-600',
    sent: 'bg-green-100 text-green-700',
    failed: 'bg-red-100 text-red-700',
    skipped: 'bg-amber-100 text-amber-700'
  } as Record<string, string>)[status] || 'bg-gray-100 text-gray-600';

const studentsWithMove = computed(() => students.value.filter(s => s.pending_move));
const foundTrackBooks = computed(() => {
  const q = trackQuery.value.trim().toLowerCase();
  return q ? books.value.filter(b => b.name.toLowerCase().includes(q)) : [];
});

const partText = (p: any) => `${p.book_name} ${p.cycle}회독 ${p.unit_label} ${p.units.join('·')}`;

const errorMessage = (e: any) => e?.response?.data?.message || e?.message || '요청에 실패했습니다.';

// 반관리와 같은 분류 기준
const categoryTabs = [
  { id: 'regular_MWF', label: '정규 월수금' },
  { id: 'regular_TTS', label: '정규 화목토' },
  { id: 'exam_MWF', label: '내신 월수금' },
  { id: 'exam_TTS', label: '내신 화목토' },
  { id: 'ongoing', label: 'On-going' }
];
const currentTab = ref('regular_MWF');

const isMWF = (weekdays: string[] | null) => !!weekdays && weekdays.some(d => ['월', '수', '금'].includes(d));
const isTTS = (weekdays: string[] | null) => !!weekdays && weekdays.some(d => ['화', '목', '토'].includes(d));

const inTab = (c: any, tabId: string) => {
  const cat = c.category || 'regular';
  if (tabId === 'regular_MWF') return cat === 'regular' && isMWF(c.weekdays);
  if (tabId === 'regular_TTS') return cat === 'regular' && (!isMWF(c.weekdays) || isTTS(c.weekdays));
  if (tabId === 'exam_MWF') return cat === 'exam' && isMWF(c.weekdays);
  if (tabId === 'exam_TTS') return cat === 'exam' && (!isMWF(c.weekdays) || isTTS(c.weekdays));
  return cat === tabId;
};
const countOf = (tabId: string) => classes.value.filter(c => inTab(c, tabId)).length;

const filteredClasses = computed(() => {
  const q = classFilter.value.trim();
  if (q) return classes.value.filter(c => c.name.includes(q));
  return classes.value.filter(c => inTab(c, currentTab.value));
});
const selected = computed(() => classes.value.find(c => c.id === selectedId.value) || null);
const openAssignment = computed(() => selected.value?.books.find((b: any) => b.id === openAssignmentId.value) || null);
const foundBooks = computed(() => {
  const q = bookQuery.value.trim().toLowerCase();
  return q ? books.value.filter(b => b.name.toLowerCase().includes(q)) : [];
});
const totalWords = computed(() =>
  (selected.value?.books || []).reduce((sum: number, b: any) => sum + b.window_size * b.word_books.words_per_unit, 0)
);

const load = async () => {
  try {
    const [classRes, bookRes] = await Promise.all([wordScheduleApi.getClasses(), wordScheduleApi.getBooks()]);
    classes.value = classRes.data.data || [];
    books.value = bookRes.data.data || [];
    if (!selectedId.value && classes.value.length) selectedId.value = classes.value[0].id;
    loadError.value = '';
  } catch (e: any) {
    loadError.value = `${errorMessage(e)} (supabase/create_word_schedule.sql 실행 여부를 확인하세요.)`;
  } finally {
    loading.value = false;
  }
};

const loadStudents = async () => {
  if (!selectedId.value) return;
  const classId = selectedId.value;
  studentsLoading.value = true;
  try {
    const [studentRes, dateRes] = await Promise.all([
      wordScheduleApi.getStudents(classId),
      wordScheduleApi.getConfirmedDates(classId)
    ]);
    if (classId !== selectedId.value) return;
    students.value = studentRes.data.data || [];
    confirmedDates.value = dateRes.data.data || [];
    if (!confirmedDates.value.includes(sendDate.value)) sendDate.value = confirmedDates.value[0] || '';
    if (detail.value) {
      detail.value = students.value.find(s => s.id === detail.value.id) || null;
    }
  } catch (e: any) {
    students.value = [];
    alert(errorMessage(e));
  } finally {
    studentsLoading.value = false;
  }
};

const selectClass = (id: number) => {
  selectedId.value = id;
  openAssignmentId.value = null;
  bookQuery.value = '';
  showNewBook.value = false;
  detail.value = null;
  confirmNote.value = '';
};

watch(selectedId, loadStudents);

const togglePause = async (value: boolean) => {
  if (!selected.value) return;
  try {
    await wordScheduleApi.updatePlan(selected.value.id, { paused: value });
    selected.value.paused = value;
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const confirmClass = async () => {
  if (!selected.value) return;
  const lines = selected.value.paused
    ? [`교과서 범위: ${confirmNote.value || '(미입력)'}`]
    : rangeLines(0);
  if (!confirm(`${confirmDate.value} 시험 범위를 확정할까요?\n\n${lines.join('\n')}\n\n학생 ${students.value.length}명의 기록에 저장되고 위치가 이동합니다.`)) return;
  confirming.value = true;
  try {
    await wordScheduleApi.confirm(selected.value.id, { test_date: confirmDate.value, note: confirmNote.value });
    confirmNote.value = '';
    await load();
    await loadStudents();
  } catch (e: any) {
    alert(errorMessage(e));
  } finally {
    confirming.value = false;
  }
};

const sendClass = async () => {
  if (!selected.value || !sendDate.value) return;
  if (!confirm(`${selected.value.name} ${sendDate.value} 시험 범위를 학생 번호로 알림톡 발송할까요?`)) return;
  sending.value = true;
  try {
    const res = await wordScheduleApi.sendClass(selected.value.id, sendDate.value);
    const r = res.data.data;
    const failures = (r.failures || []).map((f: any) => `${f.student}: ${f.reason}`).join('\n');
    alert(`발송 완료 ${r.sent}명, 실패 ${r.failed}명, 번호 없음 ${r.skipped}명${failures ? `\n\n${failures}` : ''}`);
    await loadStudents();
    if (detail.value) await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  } finally {
    sending.value = false;
  }
};

const sendLog = async (log: any) => {
  if (!confirm(`${log.test_date} 기록을 발송할까요?`)) return;
  try {
    const res = await wordScheduleApi.sendLog(log.id);
    const r = res.data.data;
    if (r.status !== 'sent') alert(`발송되지 않았습니다: ${r.reason}`);
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const previewLog = async (log: any) => {
  if (previewId.value === log.id) {
    previewId.value = null;
    return;
  }
  try {
    const res = await wordScheduleApi.previewLog(log.id);
    previewText.value = res.data.data.message;
    previewId.value = log.id;
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const openStudent = async (s: any) => {
  previewId.value = null;
  detail.value = s;
  trackQuery.value = '';
  logsLoading.value = true;
  try {
    const res = await wordScheduleApi.getStudentLogs(s.id);
    logs.value = res.data.data || [];
  } catch (e: any) {
    logs.value = [];
    alert(errorMessage(e));
  } finally {
    logsLoading.value = false;
  }
};

const refreshDetail = async () => {
  const id = detail.value?.id;
  await loadStudents();
  const s = students.value.find(item => item.id === id);
  if (s) await openStudent(s);
};

const makeIndividual = async () => {
  if (!selected.value || !detail.value) return;
  try {
    await wordScheduleApi.makeIndividual(detail.value.id, selected.value.id);
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const returnToClass = async () => {
  if (!detail.value || !confirm('개인 위치를 지우고 반 범위로 복귀할까요? 과거 기록은 그대로 남습니다.')) return;
  try {
    await wordScheduleApi.returnToClass(detail.value.id);
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const addTrack = async (bookId: number) => {
  if (!detail.value) return;
  try {
    await wordScheduleApi.addTrack(detail.value.id, bookId);
    trackQuery.value = '';
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const saveTrack = async (track: any, key: string, value: string) => {
  try {
    await wordScheduleApi.updateTrack(track.id, { [key]: Number(value) });
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
    await refreshDetail();
  }
};

const removeTrack = async (track: any) => {
  if (!confirm(`${track.word_books.name}을(를) 이 학생의 개인 진행에서 뺄까요?`)) return;
  try {
    await wordScheduleApi.removeTrack(track.id);
    await refreshDetail();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const resolveMove = async (s: any, mode: 'join' | 'keep') => {
  if (!selected.value) return;
  try {
    await wordScheduleApi.resolveMove(s.id, selected.value.id, mode);
    await loadStudents();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const replaceAssignment = (row: any) => {
  const target = classes.value.find(c => c.id === row.class_id);
  if (!target) return;
  const index = target.books.findIndex((b: any) => b.id === row.id);
  if (index >= 0) target.books[index] = row;
  else target.books.push(row);
};

const attach = async (bookId: number) => {
  if (!selected.value) return;
  try {
    const res = await wordScheduleApi.attachBook(selected.value.id, bookId);
    replaceAssignment(res.data.data);
    openAssignmentId.value = res.data.data.id;
    bookQuery.value = '';
    await loadStudents();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const detach = async (assignmentId: number) => {
  if (!selected.value || !confirm('이 교재를 반에서 뺄까요? 이미 발송한 학생 기록은 영향받지 않습니다.')) return;
  try {
    await wordScheduleApi.detachBook(assignmentId);
    selected.value.books = selected.value.books.filter((b: any) => b.id !== assignmentId);
    openAssignmentId.value = null;
    await loadStudents();
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const saveField = async (assignment: any, key: string, value: string) => {
  try {
    const res = await wordScheduleApi.updateAssignment(assignment.id, { [key]: Number(value) });
    replaceAssignment(res.data.data);
    await loadStudents();
  } catch (e: any) {
    alert(errorMessage(e));
    await load();
  }
};

const changeRatio = async (value: string) => {
  if (!selected.value) return;
  try {
    await wordScheduleApi.updatePlan(selected.value.id, { korean_ratio: Number(value) });
    selected.value.korean_ratio = Number(value);
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

const createBook = async () => {
  try {
    const res = await wordScheduleApi.createBook(newBook.value);
    books.value.push(res.data.data);
    books.value.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    bookQuery.value = res.data.data.name;
    showNewBook.value = false;
    newBook.value = { name: '', unit_label: 'Day', total_units: 30, words_per_unit: 20 };
  } catch (e: any) {
    alert(errorMessage(e));
  }
};

// 범위 계산: 끝 단원을 넘으면 1부터 이어지고 회독이 올라간다.
const rangeLines = (index: number) => {
  if (!selected.value) return [];
  return selected.value.books.map((b: any) => {
    const total = b.word_books.total_units;
    const offset = b.current_unit - 1 + b.step_size * index;
    const start = (offset % total) + 1;
    const cycle = b.cycle_no + Math.floor(offset / total);
    const units = Array.from({ length: b.window_size }, (_, i) => ((start - 1 + i) % total) + 1);
    return `${b.word_books.name} ${cycle}회독 ${b.word_books.unit_label} ${units.join('·')}`;
  });
};

onMounted(async () => {
  try {
    const res = await wordScheduleApi.getSendConfig();
    sendReady.value = Boolean(res.data.data?.template_ready);
  } catch {
    sendReady.value = false;
  }
  await load();
});
</script>
