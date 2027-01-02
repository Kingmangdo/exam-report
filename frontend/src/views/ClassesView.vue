
<template>
  <div>
    <div class="flex justify-between items-center mb-6">
      <h2 class="text-2xl font-bold text-gray-800">반 관리</h2>
      <button
        @click="openClassModal('create')"
        class="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition"
      >
        + 새 반 추가
      </button>
    </div>

    <div
      v-if="homeworkDueToday.length > 0"
      class="mb-6 bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden"
    >
      <div class="bg-gradient-to-r from-blue-50 to-blue-100 px-4 py-3 border-b flex items-center gap-2">
        <span class="text-2xl">📋</span>
        <h3 class="text-lg font-bold text-blue-800">오늘 숙제 및 RT 검사 현황</h3>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left text-gray-600">
          <thead class="text-xs text-gray-700 bg-gray-50 border-b">
            <tr>
              <th scope="col" class="px-4 py-3 w-[15%]">담당 선생님</th>
              <th scope="col" class="px-4 py-3 w-[10%] text-center">구분</th>
              <th scope="col" class="px-4 py-3 w-[20%]">반 이름</th>
              <th scope="col" class="px-4 py-3 w-[45%]">내용</th>
              <th scope="col" class="px-4 py-3 w-[10%] text-center">확인</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="(items, teacher) in homeworkDueByTeacher" :key="teacher">
              <tr
                v-for="(item, index) in items"
                :key="item.id"
                class="hover:bg-gray-50 transition-colors"
                :class="index === items.length - 1 ? 'border-b-[3px] border-gray-400' : 'border-b border-gray-100'"
              >
                <!-- 선생님 이름은 첫 번째 행에만 표시하고 rowspan 적용 -->
                <th v-if="index === 0" :rowspan="items.length" scope="row" class="px-4 py-3 font-bold text-gray-900 bg-gray-50 border-r-[3px] border-gray-400 align-top">
                  {{ teacher }}
                </th>
                <td class="px-4 py-3 text-center">
                  <span
                    class="px-2.5 py-1 text-xs font-bold rounded-full"
                    :class="item.type === 'rt' ? 'bg-purple-100 text-purple-800' : 'bg-red-100 text-red-800'"
                  >
                    {{ item.type === 'rt' ? 'RT' : '숙제' }}
                  </span>
                </td>
                <td class="px-4 py-3 font-medium text-gray-800">{{ item.class_name }}</td>
                <td class="px-4 py-3 truncate max-w-[300px]" :title="item.content">{{ item.content }}</td>
                <td class="px-4 py-3 text-center">
                  <button
                    @click="goToClassHomeworkCheck(item)"
                    class="inline-flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-bold hover:bg-blue-700 transition"
                  >
                    바로가기
                  </button>
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </div>


    <!-- 카테고리 탭 -->
    <div class="flex space-x-1 mb-6 border-b border-gray-200">
      <button
        v-for="tab in tabs"
        :key="tab.id"
        @click="currentTab = tab.id"
        class="px-6 py-3 text-base font-bold transition-colors relative"
        :class="currentTab === tab.id ? 'text-primary border-b-2 border-primary' : 'text-gray-500 hover:text-gray-700'"
      >
        {{ tab.label }}
        <span class="ml-1 text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{{ getClassCountByCategory(tab.id) }}</span>
      </button>
    </div>

    <!-- 반 리스트 (최대 20개 대응 - 컴팩트) -->
    <div class="flex flex-wrap gap-3 mb-6">
      <div
        v-for="item in filteredClasses"
        :key="item.id"
        class="bg-white rounded-lg shadow-sm px-4 py-3 border-l-4 hover:shadow-md transition cursor-pointer relative flex-shrink-0"
        :class="[
          selectedClass?.id === item.id ? 'ring-2 ring-primary bg-blue-50' : '',
          getCategoryColor(item.category)
        ]"
        @click="toggleClassSelection(item)"
      >
        <!-- 숙제 검사일 배지 -->
        <div v-if="hasHomeworkDue(item.id)" class="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold px-1.5 py-0.5 rounded-full shadow animate-bounce">
          📝
        </div>

        <div class="flex items-center gap-3 mb-2">
          <div>
            <h3 class="text-base font-bold text-gray-800">{{ item.name }}</h3>
            <p class="text-xs text-gray-500">{{ item.teacher_name ? `담임: ${item.teacher_name}` : '담임 미지정' }} · {{ item.student_count || 0 }}명</p>
          </div>
          <div class="flex space-x-1 ml-2">
            <button @click.stop="openClassModal('edit', item)" class="text-gray-400 hover:text-primary">
              <span class="text-xs">수정</span>
            </button>
            <button @click.stop="deleteClass(item.id)" class="text-gray-400 hover:text-red-600">
              <span class="text-xs">삭제</span>
            </button>
          </div>
        </div>
        <!-- 오늘 일지 작성 상태 표시 -->
        <div v-if="classesExpectedToday.some(c => c.id === item.id)" class="mt-1 pt-1 border-t border-gray-100 flex items-center justify-center">
          <span v-if="item.has_today_log" class="text-[11px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded-full flex items-center gap-1">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>
            오늘 완료
          </span>
          <span v-else class="text-[11px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full flex items-center gap-1">
            <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>
            오늘 미입력
          </span>
        </div>
      </div>
      <div v-if="filteredClasses.length === 0" class="w-full py-8 text-center text-gray-400">
        해당 카테고리에 등록된 반이 없습니다.
      </div>
    </div>

    <!-- 선택된 반의 학생 목록 / 최근 4주 진도 / 학습 관리 -->
    <div
      v-if="selectedClass"
      class="class-detail-grid"
      :class="{ 'students-collapsed': isStudentListCollapsed }"
    >
      <!-- 왼쪽: 접을 수 있는 학생 목록 -->
      <div class="bg-white rounded-lg shadow-lg overflow-hidden border flex flex-col min-w-0">
        <div class="p-3 bg-gray-50 border-b flex justify-between items-center">
          <div>
            <h3 class="text-base font-bold text-gray-800">{{ isStudentListCollapsed ? '학생' : '학생 목록' }}</h3>
            <p v-if="!isStudentListCollapsed" class="text-[11px] text-gray-500">이름을 누르면 성적표 · 상담일지</p>
          </div>
          <div class="flex items-center gap-1">
            <button
              type="button"
              @click="toggleStudentList"
              class="px-2 py-1 bg-white border text-gray-700 rounded hover:bg-gray-100 transition text-xs font-bold"
              :title="isStudentListCollapsed ? '학생 상세 펼치기' : '학생 이름만 보기'"
            >
              {{ isStudentListCollapsed ? '펼치기' : '접기' }}
            </button>
            <button
              v-if="!isStaff && !isStudentListCollapsed"
              @click="openStudentAssignModal"
              class="px-2 py-1 bg-green-600 text-white rounded hover:bg-green-700 transition text-sm"
            >
              추가/변경
            </button>
          </div>
        </div>
        <div class="flex-1 overflow-y-auto max-h-[720px]">
          <div v-if="isStudentListCollapsed" class="divide-y divide-gray-100">
            <button
              v-for="student in sortedClassStudents"
              :key="student.id"
              type="button"
              class="w-full px-3 py-2.5 text-left text-sm font-bold text-gray-900 hover:bg-blue-50 hover:text-primary transition break-words"
              @click="openCounselingModal(student)"
            >
              {{ student.name }}
            </button>
          </div>
          <table v-else class="w-full divide-y divide-gray-200 table-fixed">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-2 py-2 text-left text-sm font-bold text-gray-600 w-[18%]">이름</th>
                <th class="px-2 py-2 text-left text-sm font-bold text-gray-600 w-[22%]">학교/학년</th>
                <th class="px-2 py-2 text-left text-sm font-bold text-gray-600 w-[38%]">연락처</th>
                <th class="px-2 py-2 text-left text-sm font-bold text-gray-600 w-[22%]">최근상담</th>
              </tr>
            </thead>
            <tbody class="bg-white divide-y divide-gray-200">
              <tr v-for="student in sortedClassStudents" :key="student.id" class="hover:bg-gray-50">
                <td class="px-2 py-2.5 text-sm font-bold text-gray-900 truncate cursor-pointer" @click="openCounselingModal(student)">
                  {{ student.name }}
                </td>
                <td class="px-2 py-2.5 text-sm text-gray-700 font-bold cursor-pointer" @click="openCounselingModal(student)">
                  {{ student.school || '-' }}<br/>{{ student.grade_label || student.grade || '-' }}
                </td>
                <td class="px-2 py-2.5 text-sm text-gray-600 cursor-pointer" @click="openCounselingModal(student)">
                  <div class="flex flex-col gap-0.5">
                    <span class="font-bold">학: {{ formatPhone((student as any).student_no) }}</span>
                    <span class="font-extrabold text-blue-700">부: {{ formatPhone(student.parent_phone) }}</span>
                  </div>
                </td>
                <td class="px-2 py-2.5 text-sm text-gray-600 font-bold cursor-pointer hover:bg-blue-50 transition-colors" @click.stop="openCounselingModal(student)">
                  <div
                    v-if="student.last_counseling_date"
                    class="flex flex-col"
                    :class="daysSince(student.last_counseling_date) > 30 ? 'text-red-600' : 'text-primary'"
                  >
                    <span>{{ student.last_counseling_date }}</span>
                    <span v-if="daysSince(student.last_counseling_date) > 30" class="text-[11px] font-bold">{{ daysSince(student.last_counseling_date) }}일 경과</span>
                  </div>
                  <div v-else class="text-red-500 text-xs flex items-center justify-center h-full min-h-[2rem] border border-dashed border-red-300 rounded hover:border-blue-400 hover:text-blue-500">
                    상담 없음 · 입력
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
          <div v-if="classStudents.length === 0" class="text-center py-8 text-gray-400 text-sm">
            배정된 학생 없음
          </div>
        </div>
      </div>

      <!-- 가운데: 최근 4주 진도. 내용은 자르지 않고 전체 표시 -->
      <div class="bg-white rounded-lg shadow-lg overflow-hidden border flex flex-col min-w-0">
        <div class="p-3 bg-indigo-50 border-b">
          <h3 class="text-base font-bold text-indigo-900">최근 4주 진도</h3>
          <p class="text-[11px] text-indigo-600 mt-0.5">오늘 기준 28일 · 최신순</p>
        </div>
        <div class="divide-y divide-gray-100">
          <button
            v-for="log in fourWeekProgressLogs"
            :key="log.id || `${log.class_id}-${log.log_date}`"
            type="button"
            class="w-full p-3 text-left hover:bg-indigo-50 transition"
            :class="{ 'bg-blue-50': learningLogDate === log.log_date }"
            @click="selectLogDate(log.log_date)"
            title="이 날짜의 학습일지 열기"
          >
            <div class="text-xs font-extrabold text-indigo-700 mb-1.5">
              {{ formatDateWithDay(log.log_date) }}
            </div>
            <div class="text-sm leading-6 text-gray-800 font-medium whitespace-pre-wrap break-words">{{ log.progress }}</div>
          </button>
          <div v-if="fourWeekProgressLogs.length === 0" class="px-4 py-12 text-center text-sm text-gray-400">
            최근 4주간 입력된 진도가 없습니다.
          </div>
        </div>
      </div>

      <!-- 오른쪽: 기존 학습 관리 -->
      <div class="bg-white rounded-lg shadow-lg overflow-hidden border flex flex-col min-w-0">
        <!-- 탭 메뉴 -->
        <div class="flex border-b">
          <button 
            @click="activeRightTab = 'learning'" 
            class="flex-1 py-3 text-center font-bold text-sm transition-colors bg-primary text-white"
          >
            📚 학습 관리
          </button>
        </div>

        <!-- 학습 관리 내용 -->
        <div v-if="activeRightTab === 'learning'">
          <div class="p-4 bg-primary text-white flex justify-between items-center">
            <h3 class="text-lg font-bold">{{ selectedClass.name }} 학습 일지</h3>
          <div class="flex items-center gap-2">
              <label class="text-xs opacity-90">선택 날짜:</label>
              <input v-model="learningLogDate" type="date" class="px-2 py-1 text-xs border rounded text-gray-800" @change="fetchLearningLog" />
            <button
              type="button"
              @click.stop="clearSelectedClass"
              class="ml-2 text-xs px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold"
            >
              ✕ 닫기
            </button>
            </div>
          </div>
          
          <div class="min-h-[400px]">
            <!-- 기존 입력 및 상세 내용 -->
            <div class="p-5 space-y-6">
              <div class="grid grid-cols-1 gap-6">
                <div class="flex gap-4">
                  <div class="w-[65%]">
                    <label class="block text-base font-bold text-gray-700 mb-2">진도</label>
                    <textarea v-model="learningLog.progress" rows="2" class="w-full px-4 py-3 text-base border rounded-lg focus:ring-2 focus:ring-primary outline-none font-medium resize-none" placeholder="오늘 나간 진도를 입력하세요"></textarea>
                  </div>
                  <div class="w-[35%]">
                    <label class="block text-base font-bold text-gray-700 mb-2">교재</label>
                    <input v-model="learningLog.textbook" type="text" class="w-full px-4 py-3 text-base border rounded-lg focus:ring-2 focus:ring-primary outline-none font-medium" placeholder="교재명" />
                  </div>
                </div>
                <div>
                  <div class="space-y-4">
                    <!-- 일반 숙제 -->
                    <div>
                      <div class="flex items-center justify-between mb-2">
                        <label class="block text-base font-bold text-gray-700">오늘 내준 숙제</label>
                        <button
                          type="button"
                          class="text-xs px-3 py-1 rounded-full bg-blue-50 text-blue-700 font-bold hover:bg-blue-100 disabled:opacity-40"
                          @click="addHomework('homework')"
                          :disabled="homeworkItems.length >= 3"
                        >
                          + 추가
                        </button>
                      </div>
                      <div v-if="homeworkItems.length === 0" class="text-xs text-gray-400">
                        등록된 숙제가 없습니다. (+ 추가 버튼으로 추가하세요)
                      </div>
                      <div
                        v-for="(hw, idx) in homeworkItems"
                        :key="`hw-${idx}`"
                        class="flex items-center gap-2 mb-2"
                      >
                        <span class="text-xs font-bold text-gray-400 w-5 flex-shrink-0">{{ idx + 1 }}</span>
                        <input
                          v-model="hw.content"
                          type="text"
                          class="flex-1 px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-primary outline-none font-medium"
                          :placeholder="`숙제 ${idx + 1}`"
                        />
                        <div class="flex items-center gap-1 flex-shrink-0">
                          <span class="text-xs text-red-600 font-bold">검사일:</span>
                          <input
                            v-model="hw.deadline"
                            type="date"
                            class="px-2 py-1.5 text-xs border-2 border-red-200 rounded-lg outline-none focus:ring-1 focus:ring-red-400 font-bold text-red-700 w-[140px]"
                          />
                        </div>
                      </div>
                    </div>

                    <!-- RT 숙제 -->
                    <div>
                      <div class="flex items-center justify-between mb-2">
                        <label class="block text-base font-bold text-gray-700">오늘 내준 RT</label>
                        <button
                          type="button"
                          class="text-xs px-3 py-1 rounded-full bg-purple-50 text-purple-700 font-bold hover:bg-purple-100 disabled:opacity-40"
                          @click="addHomework('rt')"
                          :disabled="rtItems.length >= 3"
                        >
                          + 추가
                        </button>
                      </div>
                      <div v-if="rtItems.length === 0" class="text-xs text-gray-400">
                        등록된 RT 숙제가 없습니다. (+ 추가 버튼으로 추가하세요)
                      </div>
                      <div
                        v-for="(hw, idx) in rtItems"
                        :key="`rt-${idx}`"
                        class="flex items-center gap-2 mb-2"
                      >
                        <span class="text-xs font-bold text-gray-400 w-5 flex-shrink-0">{{ idx + 1 }}</span>
                        <input
                          v-model="hw.content"
                          type="text"
                          class="flex-1 px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-primary outline-none font-medium"
                          :placeholder="`RT ${idx + 1}`"
                        />
                        <div class="flex items-center gap-1 flex-shrink-0">
                          <span class="text-xs text-red-600 font-bold">검사일:</span>
                          <input
                            v-model="hw.deadline"
                            type="date"
                            class="px-2 py-1.5 text-xs border-2 border-red-200 rounded-lg outline-none focus:ring-1 focus:ring-red-400 font-bold text-red-700 w-[140px]"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                
                <!-- 오늘 검사해야 할 숙제 / RT 영역 (강조) -->
                <div v-if="todayDueHomeworks.length > 0" class="bg-red-50 border-2 border-red-200 rounded-lg p-5 shadow-md">
                  <div class="flex justify-between items-center mb-3">
                    <h5 class="text-base font-bold text-red-700 flex items-center gap-2">
                      <span class="text-2xl">🚨</span> 오늘 검사해야 할 숙제 · RT
                    </h5>
                  </div>
                  <div class="flex gap-4 mb-3 text-sm font-bold">
                    <span v-if="todayHomeworkCount > 0" class="text-blue-700">숙제 {{ todayHomeworkCount }}개</span>
                    <span v-if="todayRTCount > 0" class="text-purple-700">RT {{ todayRTCount }}개</span>
                  </div>
                  <div class="space-y-2">
                    <div v-for="(dueHw, idx) in todayDueHomeworks" :key="idx" class="flex items-center gap-3 bg-white p-3 rounded-lg border border-red-100">
                      <span class="text-red-500 font-bold text-sm">{{ idx + 1 }}</span>
                      <span class="flex items-center gap-2 flex-1">
                        <span
                          class="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          :class="dueHw.type === 'rt' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'"
                        >
                          {{ dueHw.type === 'rt' ? 'RT' : '숙제' }}
                        </span>
                        <span class="text-sm text-gray-800 font-medium flex-1">{{ dueHw.content }}</span>
                      </span>
                      <span class="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded">
                        {{ dueHw.log_date }} 부여
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div class="flex justify-end items-center gap-4 pt-4 border-t">
                <span v-if="saveStatus" class="text-sm text-green-600 font-bold animate-pulse">{{ saveStatus }}</span>
                <button 
                  @click="saveLearningLog" 
                  :disabled="savingLog"
                  class="px-8 py-2.5 bg-primary text-white font-bold rounded-lg hover:bg-primary-dark transition shadow-md disabled:opacity-50"
                >
                  {{ savingLog ? '저장 중...' : '학습 내용 저장' }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 기존 '보강 관리' 탭은 제거되었으며, 보강 일정 등록/수정은 상단 메뉴의 보강 캘린더에서만 가능합니다. -->
      </div>
    </div>

    <!-- 상담일지 모달 -->
    <div
      v-if="showCounselingModal"
      class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
    >
      <div class="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] flex flex-col">
        <div class="p-4 border-b bg-green-600 text-white flex justify-between items-center rounded-t-lg">
          <h3 class="text-xl font-bold">{{ selectedStudentForCounseling?.name }} 학생 성적표 · 상담일지</h3>
          <button @click="closeCounselingModal" class="text-2xl font-bold">&times;</button>
        </div>

        <div class="flex-1 overflow-y-auto p-6">
          <!-- 성적표 보기 (성적을 확인한 뒤 바로 상담 기록을 남긴다) -->
          <div class="mb-6 border border-blue-200 rounded-lg overflow-hidden">
            <button
              type="button"
              @click="showCounselingReports = !showCounselingReports"
              class="w-full px-4 py-3 bg-blue-50 text-blue-800 font-bold text-sm flex justify-between items-center hover:bg-blue-100 transition"
            >
              <span>📄 성적표 보기 (데일리 · 바이먼슬리 · 레벨테스트)</span>
              <span>{{ showCounselingReports ? '접기 ▲' : '펼치기 ▼' }}</span>
            </button>
            <div v-if="showCounselingReports && selectedStudentForCounseling" class="p-4 bg-white">
              <StudentReportHistory :student-id="selectedStudentForCounseling.id" />
            </div>
          </div>

          <!-- 상담 입력 폼 -->
          <div class="mb-8 bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h4 class="font-bold text-gray-700 mb-3">새 상담 기록</h4>
            <div class="grid grid-cols-3 gap-4 mb-3">
              <div>
                <label class="block text-xs text-gray-500 mb-1">상담 날짜</label>
                <input v-model="counselingForm.consultation_date" type="date" class="w-full px-3 py-2 text-sm border rounded" />
              </div>
              <div>
                <label class="block text-xs text-gray-500 mb-1">상담자</label>
                <input v-model="counselingForm.counselor_name" type="text" list="counselor-names" class="w-full px-3 py-2 text-sm border rounded" placeholder="선택 또는 직접 입력" />
                <datalist id="counselor-names">
                  <option v-for="name in TEACHER_NAMES" :key="name" :value="name" />
                </datalist>
              </div>
              <div>
                <label class="block text-xs text-gray-500 mb-1">상담 유형</label>
                <select v-model="counselingForm.category" class="w-full px-3 py-2 text-sm border rounded">
                  <option value="일반상담">일반상담</option>
                  <option value="학습상담">학습상담</option>
                  <option value="진학상담">진학상담</option>
                  <option value="생활상담">생활상담</option>
                </select>
              </div>
            </div>
            <div class="mb-3">
              <label class="block text-xs text-gray-500 mb-1">상담 내용</label>
              <textarea v-model="counselingForm.content" rows="3" class="w-full px-3 py-2 text-sm border rounded" placeholder="상담 내용을 입력하세요"></textarea>
            </div>
            <div class="flex justify-end">
              <button @click="saveCounselingLog" :disabled="savingCounseling" class="px-4 py-2 bg-green-600 text-white rounded text-sm font-bold hover:bg-green-700 transition disabled:opacity-50">
                {{ savingCounseling ? '저장 중...' : '기록 저장' }}
              </button>
            </div>
          </div>

          <!-- 상담 히스토리 -->
          <div>
            <h4 class="font-bold text-gray-700 mb-4">상담 히스토리 ({{ counselingLogs.length }}건)</h4>
            <div v-if="counselingLogs.length === 0" class="text-center py-8 text-gray-400 text-sm">
              기록된 상담 내역이 없습니다.
            </div>
            <div v-else class="space-y-4">
              <div v-for="log in counselingLogs" :key="log.id" class="border-l-4 border-green-500 bg-white p-4 shadow-sm rounded-r-lg border-y border-r transition hover:bg-gray-50">
                <div class="flex justify-between items-start mb-2">
                  <div class="flex items-center space-x-2">
                    <span class="px-2 py-0.5 bg-green-100 text-green-800 text-xs font-bold rounded">{{ log.category }}</span>
                    <span class="text-xs text-gray-500 font-medium">{{ log.consultation_date }}</span>
                  </div>
                  <button v-if="isAdmin || user.name === log.counselor_name" @click="deleteCounselingLog(log.id)" class="text-red-400 hover:text-red-600 text-xs">삭제</button>
                </div>
                <p class="text-sm text-gray-800 whitespace-pre-wrap mb-2">{{ log.content }}</p>
                <div class="text-right">
                  <span class="text-xs text-gray-400">작성자: {{ log.counselor_name }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 반 등록/수정 모달 -->
    <div v-if="showClassModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-lg p-6 w-full max-w-md shadow-xl">
        <h3 class="text-xl font-bold mb-4">{{ classModalMode === 'create' ? '새 반 추가' : '반 정보 수정' }}</h3>
        <form @submit.prevent="saveClass" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">반 카테고리 <span class="text-red-500">*</span></label>
            <div class="flex gap-2">
              <label class="flex-1 cursor-pointer">
                <input type="radio" v-model="classForm.category" value="regular" class="sr-only peer" />
                <div class="text-center py-2 border rounded-lg peer-checked:bg-primary peer-checked:text-white peer-checked:border-primary hover:bg-gray-50 transition">정규반</div>
              </label>
              <label class="flex-1 cursor-pointer">
                <input type="radio" v-model="classForm.category" value="exam" class="sr-only peer" />
                <div class="text-center py-2 border rounded-lg peer-checked:bg-green-600 peer-checked:text-white peer-checked:border-green-600 hover:bg-gray-50 transition">내신대비</div>
              </label>
              <label class="flex-1 cursor-pointer">
                <input type="radio" v-model="classForm.category" value="ongoing" class="sr-only peer" />
                <div class="text-center py-2 border rounded-lg peer-checked:bg-orange-500 peer-checked:text-white peer-checked:border-orange-500 hover:bg-gray-50 transition">On-going</div>
              </label>
            </div>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">반 이름 <span class="text-red-500">*</span></label>
            <input v-model="classForm.name" type="text" required class="w-full px-4 py-2 border rounded-lg" placeholder="예: 중등 A반" />
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">담임 선생님</label>
            <select v-model="classForm.teacher_name" class="w-full px-4 py-2 border rounded-lg bg-white">
              <option value="">담임 미지정</option>
              <option value="첼시원장">첼시원장</option>
              <option value="제임스T">제임스T</option>
              <option value="마이크T">마이크T</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">수업 요일</label>
            <div class="flex flex-wrap gap-2">
              <label
                v-for="day in weekdayOptions"
                :key="day"
                class="cursor-pointer"
              >
                <input
                  type="checkbox"
                  class="sr-only peer"
                  :value="day"
                  v-model="(classForm as any).weekdays"
                />
                <div
                  class="px-3 py-1 rounded-lg border text-sm text-gray-700 bg-white peer-checked:bg-primary peer-checked:text-white peer-checked:border-primary transition"
                >
                  {{ day }}
                </div>
              </label>
            </div>
            <p class="mt-1 text-xs text-gray-400">
              수업이 있는 요일만 선택하세요. 선택하지 않으면 요일 제한이 없는 반으로 처리됩니다.
            </p>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">설명</label>
            <textarea v-model="classForm.description" rows="2" class="w-full px-4 py-2 border rounded-lg" placeholder="반에 대한 설명 입력"></textarea>
          </div>
          <div class="flex justify-end space-x-3 mt-6">
            <button type="button" @click="closeClassModal" class="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg">취소</button>
            <button type="submit" class="px-4 py-2 bg-primary text-white rounded-lg">{{ classModalMode === 'create' ? '등록' : '수정' }}</button>
          </div>
        </form>
      </div>
    </div>

    <!-- 학생 배정 모달 -->
    <div v-if="showStudentAssignModal" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div class="bg-white rounded-lg p-6 w-full max-w-2xl shadow-xl max-h-[90vh] flex flex-col">
        <h3 class="text-xl font-bold mb-4">{{ selectedClass?.name }} 학생 배정</h3>
        
        <!-- 필터 영역 추가 -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
          <input v-model="studentSearchSearch" type="text" placeholder="학생 이름 검색" class="px-4 py-2 border rounded-lg text-sm" />
          <select v-model="assignModalFilters.school" class="px-4 py-2 border rounded-lg text-sm">
            <option value="">전체 학교</option>
            <option v-for="school in allAvailableSchools" :key="school" :value="school">{{ school }}</option>
          </select>
          <select v-model="assignModalFilters.grade" class="px-4 py-2 border rounded-lg text-sm">
            <option value="">전체 학년</option>
            <option v-for="g in ['초6', '중1', '중2', '중3', '고1', '고2', '고3']" :key="g" :value="g">{{ g }}</option>
          </select>
        </div>

        <div class="flex-1 overflow-y-auto mb-4 border rounded-lg">
          <table class="min-w-full divide-y divide-gray-200">
            <thead class="bg-gray-50 sticky top-0">
              <tr>
                <th class="px-4 py-2 text-left">선택</th>
                <th class="px-4 py-2 text-left">이름</th>
                <th class="px-4 py-2 text-left">학교/학년</th>
                <th class="px-4 py-2 text-left">학생 연락처</th>
                <th class="px-4 py-2 text-left">현재 반</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in filteredAllStudents" :key="s.id" class="hover:bg-gray-50">
                <td class="px-4 py-2">
                  <input type="checkbox" :value="s.id" v-model="selectedStudentIds" class="w-5 h-5 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer" />
                </td>
                <td class="px-4 py-2 font-medium">{{ s.name }}</td>
                <td class="px-4 py-2 text-sm text-gray-600">{{ s.school || '-' }} / {{ s.grade_label || (s.grade ? s.grade + '학년' : '-') }}</td>
                <td class="px-4 py-2 text-sm text-gray-600">{{ formatPhone((s as any).student_no) }}</td>
                <td class="px-4 py-2 text-xs text-gray-500">{{ s.class_name || '-' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex justify-between items-center">
          <p class="text-sm text-gray-500">{{ selectedStudentIds.length }}명 선택됨</p>
          <div class="flex space-x-3">
            <button type="button" @click="closeStudentAssignModal" class="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg">취소</button>
            <button type="button" @click="assignStudents" class="px-4 py-2 bg-primary text-white rounded-lg">배정 완료</button>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { classApi, studentApi, counselingApi, supplementaryApi } from '../services/api';
import { normalizeClassName } from '../utils/string';
import { TEACHER_NAMES, getLastCounselor, setLastCounselor } from '../utils/teachers';
import StudentReportHistory from '../components/StudentReportHistory.vue';
import type { Student } from '../types';

const userJson = localStorage.getItem('user');
const user = userJson ? JSON.parse(userJson) : null;
const isAdmin = computed(() => user && user.role === 'admin');
const isStaff = computed(() => user && user.username?.startsWith('staff'));

// 학습관리에서는 YYYY-MM-DD 형식 사용 (DB, input[type=date] 모두 이 형식)
const getTodayFull = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const route = useRoute();
const router = useRouter();
const classes = ref<any[]>([]);
const selectedClass = ref<any>(null);
const classStudents = ref<any[]>([]);
const allStudents = ref<Student[]>([]);
const loading = ref(false);
const isStudentListCollapsed = ref(localStorage.getItem('class-student-list-collapsed') !== 'false');

const learningLogDate = ref(getTodayFull());
const activeRightTab = ref<'learning' | 'supplementary'>('learning');

// 탭 설정
const currentTab = ref('regular_MWF');
const tabs = [
  { id: 'regular_MWF', label: '정규반 (월수금)' },
  { id: 'regular_TTS', label: '정규반 (화목토)' },
  { id: 'exam_MWF', label: '내신대비 (월수금)' },
  { id: 'exam_TTS', label: '내신대비 (화목토)' },
  { id: 'ongoing', label: 'On-going' }
];

const isMWF = (weekdays: string[] | null) => {
  if (!weekdays || weekdays.length === 0) return false;
  return weekdays.some(day => ['월', '수', '금'].includes(day));
};

const isTTS = (weekdays: string[] | null) => {
  if (!weekdays || weekdays.length === 0) return false;
  return weekdays.some(day => ['화', '목', '토'].includes(day));
};

const filteredClasses = computed(() => {
  return classes.value.filter(c => {
    const cat = c.category || 'regular';
    
    if (currentTab.value === 'regular_MWF') {
      return cat === 'regular' && isMWF(c.weekdays);
    } else if (currentTab.value === 'regular_TTS') {
      return cat === 'regular' && (!isMWF(c.weekdays) || isTTS(c.weekdays)); // 월수금이 아니면 화목토로 간주하거나 명시적 화목토
    } else if (currentTab.value === 'exam_MWF') {
      return cat === 'exam' && isMWF(c.weekdays);
    } else if (currentTab.value === 'exam_TTS') {
      return cat === 'exam' && (!isMWF(c.weekdays) || isTTS(c.weekdays));
    } else {
      return cat === currentTab.value;
    }
  });
});

const getClassCountByCategory = (tabId: string) => {
  return classes.value.filter(c => {
    const cat = c.category || 'regular';
    
    if (tabId === 'regular_MWF') {
      return cat === 'regular' && isMWF(c.weekdays);
    } else if (tabId === 'regular_TTS') {
      return cat === 'regular' && (!isMWF(c.weekdays) || isTTS(c.weekdays));
    } else if (tabId === 'exam_MWF') {
      return cat === 'exam' && isMWF(c.weekdays);
    } else if (tabId === 'exam_TTS') {
      return cat === 'exam' && (!isMWF(c.weekdays) || isTTS(c.weekdays));
    } else {
      return cat === tabId;
    }
  }).length;
};

const getCategoryColor = (cat: string) => {
  if (cat.startsWith('exam')) return 'border-green-500';
  if (cat === 'ongoing') return 'border-orange-500';
  return 'border-primary';
};

const emptyHomeworks = () => [
  { type: 'homework', content: '', deadline: '' }
];

const learningLog = ref({
  progress: '',
  textbook: '',
  homeworks: emptyHomeworks(),
  created_by: '',
  updated_by: ''
});
const savingLog = ref(false);
const saveStatus = ref('');
const fourWeekProgressLogs = ref<any[]>([]);
const todayDueHomeworks = ref<any[]>([]);
const homeworkDueToday = ref<any[]>([]);

const toggleStudentList = () => {
  isStudentListCollapsed.value = !isStudentListCollapsed.value;
  localStorage.setItem('class-student-list-collapsed', String(isStudentListCollapsed.value));
};

const getTodayWeekday = () => {
  const now = new Date();
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', weekday: 'short' }).format(now);
};

const classesExpectedToday = computed(() => {
  const todayWeekday = getTodayWeekday();
  return classes.value.filter(c => {
    if (!c.weekdays || c.weekdays.length === 0) return true;
    return c.weekdays.includes(todayWeekday);
  });
});

const missingTodayLogClasses = computed(() => {
  return classesExpectedToday.value.filter(c => !c.has_today_log);
});

const completedTodayLogClasses = computed(() => {
  return classesExpectedToday.value.filter(c => c.has_today_log);
});

// 오늘 검사할 숙제 / RT 개수
const todayHomeworkCount = computed(
  () => todayDueHomeworks.value.filter((h: any) => h.type !== 'rt').length
);
const todayRTCount = computed(
  () => todayDueHomeworks.value.filter((h: any) => h.type === 'rt').length
);

// 상단 배너용 숙제 / RT 분리 목록
const homeworkDueByTeacher = computed(() => {
  const grouped: Record<string, any[]> = {};
  homeworkDueToday.value.forEach(h => {
    const teacher = h.teacher || '기타';
    if (!grouped[teacher]) grouped[teacher] = [];
    grouped[teacher].push(h);
  });
  return grouped;
});

// 학습일지 입력용: 숙제 / RT 구분된 목록
const homeworkItems = computed(() =>
  learningLog.value.homeworks.filter((h: any) => h.type !== 'rt')
);
const rtItems = computed(() =>
  learningLog.value.homeworks.filter((h: any) => h.type === 'rt')
);

const addHomework = (type: 'homework' | 'rt') => {
  const currentList = type === 'rt' ? rtItems.value : homeworkItems.value;
  if (currentList.length >= 3) return;
  learningLog.value.homeworks.push({
    type,
    content: '',
    deadline: ''
  });
};

// 보강 관리 관련 상태
const showSupplementaryModal = ref(false);
const showStudentSearchModal = ref(false);
const supplementaryForm = ref({
  date: getTodayFull(),
  time: '14:00',
  endTime: '16:00',
  noEndTime: false,
  content: ''
});
const selectedSupplementaryStudents = ref<any[]>([]);
const otherClassStudents = ref<any[]>([]); // 타 반 학생 중 선택된 학생들
const supplementaryStudentSearch = ref('');
const supplementaryWeeks = ref<any[]>([]); // 3주치 데이터

// DB에 저장된 homework 문자열을 homeworks 배열로 파싱
const parseHomeworks = (homework: string, homework_deadline: string) => {
  const hws: any[] = [];
  if (!homework) return emptyHomeworks();
  try {
    const parsed = JSON.parse(homework);
    if (Array.isArray(parsed)) {
      parsed.forEach((item: any) => {
        hws.push({
          type: item.type === 'rt' ? 'rt' : 'homework',
          content: item.content || '',
          deadline: item.deadline || ''
        });
      });
      return hws.length > 0 ? hws : emptyHomeworks();
    }
  } catch (e) {
    // JSON이 아닌 기존 데이터: 첫 번째 칸에 숙제로 넣기
    hws.push({
      type: 'homework',
      content: homework,
      deadline: homework_deadline || ''
    });
  }
  return hws.length > 0 ? hws : emptyHomeworks();
};

// homeworks 배열을 DB 저장용 JSON 문자열로 변환
const serializeHomeworks = (homeworks: any[]) => {
  const filtered = homeworks
    .filter((h: any) => h.content && h.content.trim())
    .map((h: any) => ({
      type: h.type === 'rt' ? 'rt' : 'homework',
      content: h.content.trim(),
      deadline: h.deadline || ''
    }));
  if (filtered.length === 0) return { homework: '', homework_deadline: '' };
  return {
    homework: JSON.stringify(filtered),
    homework_deadline: filtered[0]?.deadline || ''
  };
};

// 마지막 상담일(YYYY-MM-DD)로부터 경과 일수
const daysSince = (dateStr: string) => {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.floor((Date.now() - d.getTime()) / 86400000);
};

// 학생 정렬: 최근 상담일자 순 (상담일자가 없는 학생은 뒤로)
const sortedClassStudents = computed(() => {
  return [...classStudents.value].sort((a, b) => {
    const dateA = a.last_counseling_date || '0000-00-00';
    const dateB = b.last_counseling_date || '0000-00-00';
    return dateB.localeCompare(dateA);
  });
});

// 권한 관련 코드는 스크립트 상단에 정의된 것을 사용하므로 중복 선언 제거

// 수업 요일 옵션 (월~일)
const weekdayOptions = ['월', '화', '수', '목', '금', '토', '일'];

// 상담 모달 관련
const showCounselingModal = ref(false);
const selectedStudentForCounseling = ref<Student | null>(null);
const counselingLogs = ref<any[]>([]);
const counselingForm = ref({
  counselor_name: '',
  category: '일반상담',
  content: '',
  consultation_date: getTodayFull()
});
const savingCounseling = ref(false);

const formatPhone = (phone: string) => {
  if (!phone) return '-';
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3');
  }
  return phone;
};

const showCounselingReports = ref(false);

const openCounselingModal = async (student: Student) => {
  selectedStudentForCounseling.value = student;
  counselingForm.value.counselor_name = getLastCounselor();
  showCounselingReports.value = false;
  showCounselingModal.value = true;
  fetchCounselingLogs(student.id);
};

const closeCounselingModal = () => {
  showCounselingModal.value = false;
  selectedStudentForCounseling.value = null;
  counselingLogs.value = [];
  counselingForm.value = {
    counselor_name: '',
    category: '일반상담',
    content: '',
    consultation_date: getTodayFull()
  };
};

const fetchCounselingLogs = async (studentId: number) => {
  try {
    const res = await counselingApi.getLogs(studentId);
    if (res.data.success) counselingLogs.value = res.data.data || [];
  } catch (err) {
    console.error('상담 일지 로드 실패:', err);
  }
};

const saveCounselingLog = async () => {
  if (!selectedStudentForCounseling.value) return;
  if (!counselingForm.value.counselor_name || !counselingForm.value.content) {
    alert('상담자와 내용을 입력해주세요.');
    return;
  }
  
  try {
    savingCounseling.value = true;
    const response = await counselingApi.createLog({
      student_id: selectedStudentForCounseling.value.id,
      ...counselingForm.value
    });
    
    if (response.data.success) {
      setLastCounselor(counselingForm.value.counselor_name);
      counselingForm.value.content = '';
      fetchCounselingLogs(selectedStudentForCounseling.value.id);
      
      // 상담 저장 후 목록의 상담일자 즉시 업데이트
      const studentIdx = classStudents.value.findIndex(s => s.id === selectedStudentForCounseling.value?.id);
      if (studentIdx !== -1) {
        classStudents.value[studentIdx].last_counseling_date = counselingForm.value.consultation_date;
      }
    }
  } catch (err) {
    alert('상담 저장 중 오류가 발생했습니다.');
  } finally {
    savingCounseling.value = false;
  }
};

const deleteCounselingLog = async (id: number) => {
  if (!confirm('상담 기록을 삭제하시겠습니까?')) return;
  try {
    await counselingApi.deleteLog(id);
    if (selectedStudentForCounseling.value) fetchCounselingLogs(selectedStudentForCounseling.value.id);
  } catch (err) {
    alert('삭제 중 오류가 발생했습니다.');
  }
};

const selectLogDate = (date: string) => {
  learningLogDate.value = date;
  fetchLearningLog();
};

const formatDateWithDay = (dateStr: string) => {
  if (!dateStr) return '';
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const fullDateStr = dateStr.startsWith('20') ? dateStr : `20${dateStr}`;
  const [year, month, day] = fullDateStr.split('-');
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  const dayName = days[date.getDay()];
  return `${dateStr} (${dayName})`;
};

const showClassModal = ref(false);
const classModalMode = ref<'create' | 'edit'>('create');
// 수업 요일: 기본은 빈 배열 (필요 시 월~금 등으로 채워도 됨)
const classForm = ref({ 
  name: '', 
  teacher_name: '', 
  description: '',
  category: 'regular',
  weekdays: [] as string[]
});

const showStudentAssignModal = ref(false);
const studentSearchSearch = ref('');
const selectedStudentIds = ref<number[]>([]);
const assignModalFilters = ref({
  school: '',
  grade: ''
});

const allAvailableSchools = computed(() => {
  const schools = new Set<string>();
  allStudents.value.forEach(s => {
    if (s.school) schools.add(s.school);
  });
  return Array.from(schools).sort();
});

const filteredAllStudents = computed(() => {
  let filtered = allStudents.value;
  
  if (studentSearchSearch.value) {
    const search = studentSearchSearch.value.toLowerCase();
    filtered = filtered.filter(s => 
      s.name.toLowerCase().includes(search) || 
      (s.school && s.school.toLowerCase().includes(search))
    );
  }
  
  if (assignModalFilters.value.school) {
    filtered = filtered.filter(s => s.school === assignModalFilters.value.school);
  }
  
  if (assignModalFilters.value.grade) {
    filtered = filtered.filter(s => (s as any).grade_label === assignModalFilters.value.grade);
  }
  
  return filtered;
});

// 타 반 학생 검색 필터
const filteredAllStudentsForSearch = computed(() => {
  if (!supplementaryStudentSearch.value) return [];
  const search = supplementaryStudentSearch.value.toLowerCase();
  // 이미 현재 반에 있거나, 이미 추가된 학생은 제외
  const excludeIds = [...classStudents.value, ...otherClassStudents.value].map(s => s.id);
  
  return allStudents.value.filter(s => 
    !excludeIds.includes(s.id) && 
    (s.name.toLowerCase().includes(search) || (s.school && s.school.toLowerCase().includes(search)))
  );
});

const fetchClasses = async () => {
  try {
    const today = getTodayFull();
    const response = await classApi.getAll(today);
    if (response.data.success) {
      classes.value = response.data.data || [];
    }
  } catch (err) {
    console.error('반 목록 로드 실패:', err);
  }
};

  const fetchAllStudents = async () => {
    try {
      const response = await studentApi.getAll({ status: 'active' });
      if (response.data.success) {
        allStudents.value = response.data.data || [];
      }
  } catch (err) {
    console.error('전체 학생 로드 실패:', err);
  }
};

const selectClass = async (item: any) => {
  selectedClass.value = item;
  // 반 선택 시 항상 오늘 날짜로 초기화
  learningLogDate.value = getTodayFull();
  activeRightTab.value = 'learning'; // 기본 탭은 학습 관리
  
  try {
    loading.value = true;
    const response = await classApi.getStudents(item.name);
    if (response.data.success) {
      const students = (response.data.data || []).filter((s: any) => 
        s.class_name?.split(',').map((c: string) => normalizeClassName(c)).includes(normalizeClassName(item.name))
      );
      
      // 각 학생별 최근 상담일자 가져오기
      const studentsWithCounseling = await Promise.all(students.map(async (student: any) => {
        try {
          const logsRes = await counselingApi.getLogs(student.id);
          const logs = logsRes.data?.data || [];
          if (logsRes.data.success && logs.length > 0) {
            // 날짜순 정렬하여 가장 최근 날짜 추출
            const sortedLogs = logs.sort((a: any, b: any) => 
              b.consultation_date.localeCompare(a.consultation_date)
            );
            return { ...student, last_counseling_date: sortedLogs[0].consultation_date };
          }
        } catch (e) {
          console.error(`학생 ${student.name} 상담 로드 실패`, e);
        }
        return { ...student, last_counseling_date: null };
      }));
      
      classStudents.value = studentsWithCounseling;
    }
    await fetchLearningLog();
    await fetchFourWeekProgressLogs();
    await fetchSupplementaryHistory(); // 보강 히스토리 로드
  } catch (err) {
    console.error('반 학생 로드 실패:', err);
  } finally {
    loading.value = false;
  }
};

// 반 카드 클릭 시: 동일 반이면 닫기, 아니면 상세 열기
const clearSelectedClass = () => {
  selectedClass.value = null;
};

const toggleClassSelection = async (item: any) => {
  if (selectedClass.value && selectedClass.value.id === item.id) {
    clearSelectedClass();
  } else {
    await selectClass(item);
  }
};

const fetchFourWeekProgressLogs = async () => {
  if (!selectedClass.value) return;
  try {
    const response = await classApi.getAllLogs(selectedClass.value.id);
    if (response.data.success) {
      const cutoff = new Date();
      cutoff.setHours(0, 0, 0, 0);
      cutoff.setDate(cutoff.getDate() - 27);
      const cutoffDate = [
        cutoff.getFullYear(),
        String(cutoff.getMonth() + 1).padStart(2, '0'),
        String(cutoff.getDate()).padStart(2, '0')
      ].join('-');

      fourWeekProgressLogs.value = (response.data.data || []).filter((log: any) =>
        log.log_date >= cutoffDate && typeof log.progress === 'string' && log.progress.trim() !== ''
      );
    }
  } catch (err) {
    console.error('최근 4주 진도 로드 실패:', err);
    fourWeekProgressLogs.value = [];
  }
};

const fetchLearningLog = async () => {
  if (!selectedClass.value || !learningLogDate.value) return;
  try {
    const response = await classApi.getLearningLog(selectedClass.value.id, learningLogDate.value);
    if (response.data.success && response.data.data) {
      const d = response.data.data;
      learningLog.value = {
        progress: d.progress || '',
        textbook: d.textbook || '',
        homeworks: parseHomeworks(d.homework, d.homework_deadline),
        created_by: d.created_by || '',
        updated_by: d.updated_by || ''
      };
    } else {
      learningLog.value = {
        progress: '',
        textbook: '',
        homeworks: emptyHomeworks(),
        created_by: '',
        updated_by: ''
      };
    }
    await fetchTodayDueHomeworks();
  } catch (err) {
    console.error('학습 로그 로드 실패:', err);
  }
};

const fetchTodayDueHomeworks = async () => {
  if (!selectedClass.value) return;
  try {
    const res = await classApi.getAllLogs(selectedClass.value.id);
    if (res.data.success) {
      const logs = res.data.data || [];
      const today = getTodayFull();
      const dueItems: any[] = [];
      
      for (const log of logs) {
        if (!log.homework) continue;
        try {
          const parsed = JSON.parse(log.homework);
          if (Array.isArray(parsed)) {
            parsed.forEach((h: any) => {
              const itemType = h.type === 'rt' ? 'rt' : 'homework';
              if (h.content && h.deadline === today) {
                dueItems.push({
                  ...h,
                  type: itemType,
                  log_date: log.log_date,
                  created_by: log.created_by
                });
              }
            });
          }
        } catch (e) {
          // 구형 데이터: homework_deadline으로 체크 (모두 일반 숙제로 처리)
          if (log.homework_deadline === today && log.homework) {
            dueItems.push({
              type: 'homework',
              content: log.homework,
              deadline: today,
              log_date: log.log_date,
              created_by: log.created_by
            });
          }
        }
      }
      
      todayDueHomeworks.value = dueItems;
    }
  } catch (err) {
    console.error('오늘 검사 숙제 로드 실패:', err);
  }
};

const saveLearningLog = async () => {
  if (!selectedClass.value || !learningLogDate.value) return;
  try {
    savingLog.value = true;
    saveStatus.value = '';
    const { homework, homework_deadline } = serializeHomeworks(learningLog.value.homeworks);
    await classApi.saveLearningLog(selectedClass.value.id, {
      log_date: learningLogDate.value,
      progress: learningLog.value.progress,
      textbook: learningLog.value.textbook,
      homework,
      homework_deadline,
      created_by: learningLog.value.created_by,
      updated_by: learningLog.value.updated_by
    });
    saveStatus.value = '저장 완료!';
    await fetchFourWeekProgressLogs(); // 최근 4주 진도 갱신
    await fetchHomeworkDue(); // 배너 갱신
    await fetchClasses(); // 클래스 카드 배지 및 상단 대시보드 갱신
    setTimeout(() => {
      saveStatus.value = '';
    }, 3000);
  } catch (err) {
    console.error('학습 로그 저장 실패:', err);
    alert('저장 중 오류가 발생했습니다.');
  } finally {
    savingLog.value = false;
  }
};

const openClassModal = (mode: 'create' | 'edit', item?: any) => {
  classModalMode.value = mode;
  if (mode === 'edit' && item) {
    classForm.value = { 
      ...item,
      category: item.category || 'regular',
      weekdays: item.weekdays || []
    };
  } else {
    classForm.value = { 
      name: '', 
      teacher_name: '', 
      description: '',
      category: 'regular',
      weekdays: []
    };
  }
  showClassModal.value = true;
};

const closeClassModal = () => {
  showClassModal.value = false;
};

const saveClass = async () => {
  try {
    if (classModalMode.value === 'create') {
      await classApi.create(classForm.value);
    } else {
      await classApi.update((classForm.value as any).id, classForm.value);
    }
    showClassModal.value = false;
    fetchClasses();
  } catch (err) {
    alert('반 정보 저장 중 오류가 발생했습니다.');
  }
};

const deleteClass = async (id: number) => {
  if (!confirm('정말 삭제하시겠습니까? 관련 데이터가 영향을 받을 수 있습니다.')) return;
  try {
    await classApi.delete(id);
    if (selectedClass.value?.id === id) selectedClass.value = null;
    fetchClasses();
  } catch (err) {
    alert('삭제 중 오류가 발생했습니다.');
  }
};

const openStudentAssignModal = () => {
  if (!selectedClass.value) return;
  // 현재 반 학생들을 미리 선택된 상태로
  selectedStudentIds.value = classStudents.value.map(s => s.id);
  showStudentAssignModal.value = true;
};

const closeStudentAssignModal = () => {
  showStudentAssignModal.value = false;
};

const assignStudents = async () => {
  if (!selectedClass.value) return;
  
  try {
    loading.value = true;
    let updateCount = 0;
    
    // 체크된 모든 학생들에게 현재 반 이름을 추가/변경
    for (const student of allStudents.value) {
      const isSelected = selectedStudentIds.value.includes(student.id);
      const currentClasses = student.class_name?.split(',').map(c => normalizeClassName(c)).filter(c => c) || [];
      const hasThisClass = currentClasses.includes(normalizeClassName(selectedClass.value.name));
      
      let newClasses = [...currentClasses];
      if (isSelected && !hasThisClass) {
        newClasses.push(normalizeClassName(selectedClass.value.name));
      } else if (!isSelected && hasThisClass) {
        newClasses = newClasses.filter(c => c !== normalizeClassName(selectedClass.value.name));
      }
      
      if (JSON.stringify(currentClasses.sort()) !== JSON.stringify(newClasses.sort())) {
        await studentApi.update(student.id, { class_name: newClasses.join(',') });
        updateCount++;
      }
    }
    
    alert('학생 배정이 완료되었습니다.');
    showStudentAssignModal.value = false;
    await fetchAllStudents();
    await selectClass(selectedClass.value);
  } catch (err: any) {
    console.error('학생 배정 중 오류:', err);
    alert('학생 배정 중 오류가 발생했습니다: ' + (err.response?.data?.message || err.message));
  } finally {
    loading.value = false;
  }
};

// 모든 반의 오늘 숙제/RT 검사 예정 데이터 로드 (요일 + 날짜 기반 전용 API 사용)
const fetchHomeworkDue = async () => {
  try {
    const today = getTodayFull();

    // 백엔드에서 이미 "해당 날짜 + 수업 요일에 해당하는 반"만 필터링해서 내려줌
    const res = await classApi.getHomeworkDue(today);
    if (!res.data.success) {
      homeworkDueToday.value = [];
      return;
    }

    const rows = res.data.data || [];
    const allDue: any[] = [];

    for (const log of rows) {
      const cls = (log as any).classes || {};

      if (!log.homework) continue;
      try {
        const parsed = JSON.parse(log.homework);
        if (Array.isArray(parsed)) {
          parsed.forEach((h: any) => {
            const itemType = h.type === 'rt' ? 'rt' : 'homework';
            if (h.content && h.deadline === today) {
              allDue.push({
                ...h,
                type: itemType,
                class_name: cls.name || '-',
                class_id: log.class_id,
                teacher: log.created_by || log.updated_by || '선생님 미상',
                id: `${log.id}-${itemType}-${h.content}`
              });
            }
          });
        }
      } catch (e) {
        // 구형 데이터 (모두 일반 숙제로 처리)
        if (log.homework_deadline === today && log.homework) {
          allDue.push({
            type: 'homework',
            content: log.homework,
            class_name: cls.name || '-',
            class_id: log.class_id,
            teacher: log.created_by || log.updated_by || '선생님 미상',
            id: log.id
          });
        }
      }
    }

    homeworkDueToday.value = allDue;
  } catch (err) {
    console.error('숙제 검사일 로드 실패:', err);
  }
};

// 특정 반에 오늘 숙제 검사 예정이 있는지 확인
const hasHomeworkDue = (classId: number) => {
  return homeworkDueToday.value.some(d => d.class_id === classId);
};

// 숙제 검사 배너 클릭 시 해당 반으로 이동
const goToClassHomeworkCheck = async (due: any) => {
  const targetClass = classes.value.find((c: any) => c.id === due.class_id);
  if (targetClass) {
    await selectClass(targetClass);
  }
};

// ========== 보강 관리 로직 ==========
const openSupplementaryModal = () => {
  supplementaryForm.value = {
    date: getTodayFull(),
    time: '14:00',
    content: ''
  };
  selectedSupplementaryStudents.value = [];
  otherClassStudents.value = [];
  showSupplementaryModal.value = true;
};

const openStudentSearchForSupplementary = () => {
  supplementaryStudentSearch.value = '';
  showStudentSearchModal.value = true;
};

const addOtherStudentToSupplementary = (student: any) => {
  if (!otherClassStudents.value.some(s => s.id === student.id)) {
    otherClassStudents.value.push(student);
  }
  // 자동으로 체크 상태로
  if (!selectedSupplementaryStudents.value.some(s => s.id === student.id)) {
    selectedSupplementaryStudents.value.push(student);
  }
  showStudentSearchModal.value = false;
};

const toggleSupplementaryStudent = (student: any) => {
  const index = selectedSupplementaryStudents.value.findIndex(s => s.id === student.id);
  if (index === -1) {
    selectedSupplementaryStudents.value.push(student);
  } else {
    selectedSupplementaryStudents.value.splice(index, 1);
  }
};

const saveSupplementary = async () => {
  if (!supplementaryForm.value.content) {
    alert('보강 내용을 입력해주세요.');
    return;
  }
  
  try {
    const dateTime = `${supplementaryForm.value.date}T${supplementaryForm.value.time}:00+09:00`;
    let endDateTime = null;
    let durationMinutes = 240; // 기본 4시간

    if (!supplementaryForm.value.noEndTime && supplementaryForm.value.endTime) {
      endDateTime = `${supplementaryForm.value.date}T${supplementaryForm.value.endTime}:00+09:00`;
      const start = new Date(dateTime);
      const end = new Date(endDateTime);
      if (end < start) {
        end.setDate(end.getDate() + 1); // 다음날로 넘어가는 경우
        const kstTime = new Date(end.getTime() + (9 * 60 * 60 * 1000));
        const y = kstTime.getUTCFullYear();
        const m = String(kstTime.getUTCMonth() + 1).padStart(2, '0');
        const d = String(kstTime.getUTCDate()).padStart(2, '0');
        const h = String(kstTime.getUTCHours()).padStart(2, '0');
        const min = String(kstTime.getUTCMinutes()).padStart(2, '0');
        endDateTime = `${y}-${m}-${d}T${h}:${min}:00+09:00`;
      }
      durationMinutes = Math.round((end.getTime() - start.getTime()) / 60000);
    }

    const res = await supplementaryApi.createSession({
      class_id: selectedClass.value.id,
      session_date: dateTime,
      end_time: endDateTime,
      duration_minutes: durationMinutes,
      content: supplementaryForm.value.content,
      student_ids: selectedSupplementaryStudents.value.map(s => s.id)
    });
    
    if (res.data.success) {
      alert('보강 일정이 등록되었습니다.');
      showSupplementaryModal.value = false;
      fetchSupplementaryHistory();
    }
  } catch (err: any) {
    alert('보강 등록 실패: ' + (err.response?.data?.message || err.message));
  }
};

const deleteSupplementary = async (id: number) => {
  if (!confirm('보강 일정을 삭제하시겠습니까?')) return;
  try {
    await supplementaryApi.deleteSession(id);
    fetchSupplementaryHistory();
  } catch (err) {
    alert('삭제 실패');
  }
};

const formatTime = (dateStr: string) => {
  const d = new Date(dateStr);
  const kstTime = new Date(d.getTime() + (9 * 60 * 60 * 1000));
  const m = String(kstTime.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kstTime.getUTCDate()).padStart(2, '0');
  const h = String(kstTime.getUTCHours()).padStart(2, '0');
  const mi = String(kstTime.getUTCMinutes()).padStart(2, '0');
  const day = ['일', '월', '화', '수', '목', '금', '토'][kstTime.getUTCDay()];
  return `${m}/${dd}(${day}) ${h}:${mi}`;
};

const fetchSupplementaryHistory = async () => {
  if (!selectedClass.value) return;
  
  // 전전주 월요일부터 이번주 일요일(또는 다음주까지) 계산
  const today = new Date();
  const day = today.getDay(); // 0: 일, 1: 월 ...
  const diffToMon = today.getDate() - day + (day === 0 ? -6 : 1); // 이번주 월요일
  const thisMon = new Date(today.setDate(diffToMon));
  
  // 전전주 월요일 (14일 전)
  const start = new Date(thisMon);
  start.setDate(start.getDate() - 14);
  
  // 다음주 일요일 (13일 후)
  const end = new Date(thisMon);
  end.setDate(end.getDate() + 13);
  
  try {
    const res = await supplementaryApi.getSessions(
      selectedClass.value.id, 
      start.toISOString(), 
      end.toISOString()
    );
    
    if (res.data.success) {
      const sessions = res.data.data || [];
      organizeWeeks(sessions, start);
    }
  } catch (err) {
    console.error('보강 히스토리 로드 실패:', err);
  }
};

const organizeWeeks = (sessions: any[], startDate: Date) => {
  const weeks = [];
  const labels = ['전전주', '지난주', '이번주', '다음주'];
  
  for (let i = 0; i < 4; i++) {
    const weekStart = new Date(startDate);
    weekStart.setDate(weekStart.getDate() + (i * 7));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    
    // 범위 문자열 (KST 기준)
    const kstStart = new Date(weekStart.getTime() + (9 * 60 * 60 * 1000));
    const kstEnd = new Date(weekEnd.getTime() + (9 * 60 * 60 * 1000));
    const range = `${kstStart.getUTCMonth()+1}/${kstStart.getUTCDate()} ~ ${kstEnd.getUTCMonth()+1}/${kstEnd.getUTCDate()}`;
    
    // 해당 주차 세션 필터링 (KST 기준으로 날짜 비교)
    const weekSessions = sessions.filter((s: any) => {
      const d = new Date(s.session_date);
      const kstTime = new Date(d.getTime() + (9 * 60 * 60 * 1000));
      const kstDate = new Date(kstTime.getUTCFullYear(), kstTime.getUTCMonth(), kstTime.getUTCDate());
      
      const kstWeekStart = new Date(kstStart.getUTCFullYear(), kstStart.getUTCMonth(), kstStart.getUTCDate());
      const kstWeekEnd = new Date(kstEnd.getUTCFullYear(), kstEnd.getUTCMonth(), kstEnd.getUTCDate());
      
      return kstDate >= kstWeekStart && kstDate <= kstWeekEnd;
    });
    
    weeks.push({
      label: labels[i],
      range,
      sessions: weekSessions
    });
  }
  
  supplementaryWeeks.value = weeks;
};

// 라우트 쿼리(classId, tab, className)에 따라 자동으로 반 및 탭 선택
const applyRouteSelection = async () => {
  const initialClassId = route.query.classId ? Number(route.query.classId) : (route.query.selectClassId ? Number(route.query.selectClassId) : null);
  const initialClassName = (route.query.className as string) || '';
  const initialTab = (route.query.tab as string) || '';

  if (!initialClassId && !initialClassName) return;

  // 예전 보강 관리 대시보드에서 넘어오는 링크 호환:
  // tab=supplementary 인 경우, 새로운 보강 캘린더 화면으로 바로 이동
  if (initialTab === 'supplementary') {
    router.push({ name: 'supplementary-dashboard' });
    return;
  }

  let targetClass = null as any;
  if (initialClassId) {
    targetClass = classes.value.find((c: any) => c.id === initialClassId) || null;
  }
  // id로 못 찾은 경우 이름으로도 한 번 더 시도
  if (!targetClass && initialClassName) {
    targetClass = classes.value.find((c: any) => c.name === initialClassName) || null;
  }

  if (targetClass) {
    await selectClass(targetClass);
  }
};

onMounted(async () => {
  // 1) 먼저 반 목록만 불러와서 화면을 빨리 띄우고
  await fetchClasses();

  // 2) 라우트 쿼리(classId, tab 등)에 맞춰 해당 반/탭을 우선 선택
  await applyRouteSelection();

  // 3) 그 다음에 무거운 작업들은 백그라운드에서 천천히 처리
  //    - 전체 학생 목록 (배정 모달/검색용)
  //    - 모든 반의 '오늘 숙제 검사' 배너 데이터
  fetchAllStudents();
  fetchHomeworkDue();
});

// 같은 화면 안에서 쿼리만 바뀌는 경우도 반영
watch(
  () => route.query,
  async () => {
    await applyRouteSelection();
  }
);
</script>

<style scoped>
.class-detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
  align-items: start;
}

@media (min-width: 1280px) {
  .class-detail-grid {
    grid-template-columns: minmax(320px, 1fr) minmax(300px, 0.9fr) minmax(560px, 1.7fr);
    min-width: 1220px;
  }

  .class-detail-grid.students-collapsed {
    grid-template-columns: 150px minmax(320px, 0.9fr) minmax(590px, 1.8fr);
    min-width: 1100px;
  }
}

.bg-primary {
  background-color: #1e3a8a;
}
.bg-primary-dark {
  background-color: #1e3a8a;
}
.animate-pulse-slow {
  animation: pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}
@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: .7; }
}
</style>
