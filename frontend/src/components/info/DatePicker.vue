<template>
  <div class="date-field">
    <input
      :value="shownValue"
      class="date-input"
      placeholder="20 Juin 2020 ou 2020-06-20"
      data-testid="info-date"
      @input="model = ($event.target as HTMLInputElement).value"
      @focus="focused = true"
      @blur="focused = false"
    />
    <button
      ref="openerEl"
      type="button"
      class="calendar-btn"
      aria-label="Ouvrir le calendrier"
      title="Choisir une date"
      data-testid="date-open"
      @click="openDialog"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          d="M7 2v3M17 2v3M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </div>

  <Teleport to="body">
    <div v-if="open" class="overlay" data-testid="date-modal-overlay" @mousedown.self="close">
      <div
        ref="dialogEl"
        class="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="date-dialog-title"
        tabindex="-1"
        data-testid="date-modal"
        @keydown.esc="close"
      >
        <header class="dialog-header">
          <h3 id="date-dialog-title">Choisir une date</h3>
          <button type="button" class="icon-close" aria-label="Fermer" @click="close">✕</button>
        </header>

        <div class="tabs" role="tablist">
          <button
            v-for="tab in TABS"
            :key="tab.value"
            type="button"
            role="tab"
            class="tab"
            :class="{ active: mode === tab.value }"
            :aria-selected="mode === tab.value"
            :data-testid="`date-tab-${tab.value}`"
            @click="mode = tab.value"
          >
            {{ tab.label }}
          </button>
        </div>

        <!-- Jour : calendrier du mois -->
        <section v-if="mode === 'day'" class="body" data-testid="grid-day">
          <div class="nav">
            <button type="button" class="nav-btn" aria-label="Mois précédent" @click="shiftMonth(-1)">‹</button>
            <span class="nav-label">{{ MONTH_NAMES[viewMonth - 1] }} {{ viewYear }}</span>
            <button type="button" class="nav-btn" aria-label="Mois suivant" data-testid="date-day-next" @click="shiftMonth(1)">›</button>
          </div>
          <div class="weekdays" aria-hidden="true">
            <span v-for="w in WEEKDAYS" :key="w">{{ w }}</span>
          </div>
          <div class="grid days">
            <template v-for="(day, i) in dayCells" :key="i">
              <span v-if="day === null" class="blank" />
              <button
                v-else
                type="button"
                class="cell"
                :class="{ selected: pickedDay === formatDay(viewYear, viewMonth, day) }"
                :aria-pressed="pickedDay === formatDay(viewYear, viewMonth, day)"
                :data-testid="`day-${day}`"
                @click="pickedDay = formatDay(viewYear, viewMonth, day)"
              >
                {{ day }}
              </button>
            </template>
          </div>
        </section>

        <!-- Mois : 12 mois de l'année -->
        <section v-else-if="mode === 'month'" class="body" data-testid="grid-month">
          <div class="nav">
            <button type="button" class="nav-btn" aria-label="Année précédente" @click="shiftYear(-1)">‹</button>
            <span class="nav-label">{{ viewYear }}</span>
            <button type="button" class="nav-btn" aria-label="Année suivante" @click="shiftYear(1)">›</button>
          </div>
          <div class="grid months">
            <button
              v-for="(name, i) in MONTH_NAMES"
              :key="name"
              type="button"
              class="cell"
              :class="{ selected: pickedMonth === formatMonth(viewYear, i + 1) }"
              :aria-pressed="pickedMonth === formatMonth(viewYear, i + 1)"
              :data-testid="`month-${i + 1}`"
              @click="selectMonth(i + 1)"
            >
              {{ name }}
            </button>
          </div>
        </section>

        <!-- Année : 12 années par page -->
        <section v-else-if="mode === 'year'" class="body" data-testid="grid-year">
          <div class="nav">
            <button type="button" class="nav-btn" aria-label="Années précédentes" @click="shiftYear(-12)">‹</button>
            <span class="nav-label">{{ yearPageStart }} – {{ yearPageStart + 11 }}</span>
            <button type="button" class="nav-btn" aria-label="Années suivantes" @click="shiftYear(12)">›</button>
          </div>
          <div class="grid years">
            <button
              v-for="y in yearPage"
              :key="y"
              type="button"
              class="cell"
              :class="{ selected: pickedYear === formatYear(y) }"
              :aria-pressed="pickedYear === formatYear(y)"
              :data-testid="`year-${y}`"
              @click="selectYear(y)"
            >
              {{ y }}
            </button>
          </div>
        </section>

        <!-- Saison : le mois écrit est le premier mois de la saison -->
        <section v-else class="body" data-testid="grid-season">
          <div class="nav">
            <button type="button" class="nav-btn" aria-label="Année précédente" @click="shiftYear(-1)">‹</button>
            <span class="nav-label">{{ viewYear }}</span>
            <button type="button" class="nav-btn" aria-label="Année suivante" @click="shiftYear(1)">›</button>
          </div>
          <div class="grid seasons">
            <button
              v-for="(name, code) in SEASONS"
              :key="code"
              type="button"
              class="cell"
              :class="{ selected: seasonCode === code }"
              :aria-pressed="seasonCode === code"
              :data-testid="`season-${code}`"
              @click="seasonCode = code as SeasonCode"
            >
              {{ name }}
            </button>
          </div>
        </section>

        <footer class="dialog-footer">
          <span class="preview" data-testid="date-preview">{{ candidate ?? '—' }}</span>
          <button type="button" class="btn-secondary" data-testid="date-cancel" @click="close">Annuler</button>
          <button type="button" class="btn-primary" :disabled="!candidate" data-testid="date-apply" @click="apply">
            Appliquer
          </button>
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue';
import {
  MONTH_NAMES,
  SEASONS,
  SEASON_FIRST_MONTH,
  type SeasonCode,
  daysInMonth,
  firstWeekdayIndex,
  formatDay,
  formatMonth,
  formatSeason,
  formatDateFr,
  formatYear,
  isPartialDate,
  parseDate,
} from '@/utils/dateFormat';

type Mode = 'day' | 'month' | 'year' | 'season';

const model = defineModel<string>({ default: '' });

const TABS: { value: Mode; label: string }[] = [
  { value: 'day', label: 'Jour' },
  { value: 'month', label: 'Mois' },
  { value: 'year', label: 'Année' },
  { value: 'season', label: 'Saison' },
];

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

const open = ref(false);
// While typing, the raw value is shown so it stays editable; otherwise the French label.
const focused = ref(false);
const shownValue = computed(() => (focused.value ? model.value : formatDateFr(model.value ?? '')));
const mode = ref<Mode>('day');
const dialogEl = ref<HTMLElement | null>(null);
const openerEl = ref<HTMLElement | null>(null);

// Navigation state shared by the tabs.
const viewYear = ref(new Date().getFullYear());
const viewMonth = ref(new Date().getMonth() + 1);

// Selections, one per tab.
const pickedDay = ref<string | null>(null);
const pickedMonth = ref<string | null>(null);
const pickedYear = ref<string | null>(null);
const seasonCode = ref<SeasonCode | null>(null);

const yearPageStart = computed(() => Math.max(MIN_YEAR, Math.floor(viewYear.value / 12) * 12));
const yearPage = computed(() => Array.from({ length: 12 }, (_, i) => yearPageStart.value + i));

/** Month grid cells, Monday-first; `null` pads the first week. */
const dayCells = computed<(number | null)[]>(() => {
  const cells: (number | null)[] = Array(firstWeekdayIndex(viewYear.value, viewMonth.value)).fill(null);
  const total = daysInMonth(viewYear.value, viewMonth.value);
  for (let d = 1; d <= total; d++) cells.push(d);
  return cells;
});

const candidate = computed<string | null>(() => {
  let value: string | null = null;
  if (mode.value === 'day') value = pickedDay.value;
  if (mode.value === 'month') value = pickedMonth.value;
  if (mode.value === 'year') value = pickedYear.value;
  if (mode.value === 'season' && seasonCode.value) {
    value = formatSeason(viewYear.value, SEASON_FIRST_MONTH[seasonCode.value], seasonCode.value);
  }
  return value && isPartialDate(value) ? value : null;
});

function clampYear(y: number) {
  return Math.min(MAX_YEAR, Math.max(MIN_YEAR, y));
}

function shiftMonth(delta: number) {
  const index = viewYear.value * 12 + (viewMonth.value - 1) + delta;
  viewYear.value = clampYear(Math.floor(index / 12));
  viewMonth.value = (((index % 12) + 12) % 12) + 1;
}

function shiftYear(delta: number) {
  viewYear.value = clampYear(viewYear.value + delta);
}

/** The picked year becomes the view year, so it is kept when switching tabs. */
function selectYear(year: number) {
  pickedYear.value = formatYear(year);
  viewYear.value = year;
}

/** Same for the month: it becomes the view month, kept by the other tabs. */
function selectMonth(month: number) {
  pickedMonth.value = formatMonth(viewYear.value, month);
  viewMonth.value = month;
}

/** Resets the selections and pre-fills them from the current field value when it is a known format. */
function syncFromModel() {
  pickedDay.value = null;
  pickedMonth.value = null;
  pickedYear.value = null;
  seasonCode.value = null;

  const parsed = parseDate(model.value ?? '');
  mode.value = parsed?.kind ?? 'day';
  viewYear.value = parsed?.year ?? new Date().getFullYear();
  viewMonth.value = parsed && parsed.kind !== 'year' ? parsed.month : new Date().getMonth() + 1;

  if (parsed?.kind === 'day') pickedDay.value = formatDay(parsed.year, parsed.month, parsed.day);
  if (parsed?.kind === 'month') pickedMonth.value = formatMonth(parsed.year, parsed.month);
  if (parsed?.kind === 'year') pickedYear.value = formatYear(parsed.year);
  if (parsed?.kind === 'season') seasonCode.value = parsed.season;
}

async function openDialog() {
  syncFromModel();
  open.value = true;
  await nextTick();
  dialogEl.value?.focus();
}

function close() {
  open.value = false;
  openerEl.value?.focus();
}

function apply() {
  if (!candidate.value) return;
  model.value = candidate.value;
  close();
}
</script>

<style scoped>
.date-field {
  position: relative;
  display: flex;
}

.date-input {
  flex: 1;
  background: #0f0f0f;
  border: 1px solid #444;
  border-radius: 0.4rem;
  padding: 0.45rem 2.4rem 0.45rem 0.7rem;
  color: #e0e0e0;
  outline: none;
  font-size: 0.9rem;
  min-width: 0;
}

.date-input:focus {
  border-color: #60a5fa;
}

.calendar-btn {
  position: absolute;
  right: 0.3rem;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  color: #aaa;
  padding: 0.25rem;
  border-radius: 0.3rem;
  cursor: pointer;
  display: flex;
}

.calendar-btn:hover,
.calendar-btn:focus-visible {
  color: #60a5fa;
  outline: none;
}

.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.6);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.dialog {
  background: #1a1a1a;
  border: 1px solid #333;
  border-radius: 0.6rem;
  width: 100%;
  max-width: 22rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  color: #e0e0e0;
  outline: none;
}

.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.dialog-header h3 {
  margin: 0;
  font-size: 1rem;
}

.icon-close {
  background: none;
  border: none;
  color: #aaa;
  cursor: pointer;
  font-size: 1rem;
}

.tabs {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 0.3rem;
  background: #0f0f0f;
  padding: 0.25rem;
  border-radius: 0.4rem;
}

.tab {
  background: none;
  border: none;
  color: #aaa;
  padding: 0.35rem 0;
  border-radius: 0.3rem;
  font-size: 0.8rem;
  cursor: pointer;
}

.tab.active {
  background: #1e3a8a;
  color: #fff;
}

.body {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.nav-label {
  font-size: 0.9rem;
  font-weight: 600;
}

.nav-btn {
  background: #262626;
  border: none;
  color: #e0e0e0;
  width: 2rem;
  height: 2rem;
  border-radius: 0.4rem;
  cursor: pointer;
  font-size: 1.1rem;
}

.weekdays,
.grid {
  display: grid;
  gap: 0.25rem;
}

.weekdays {
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 0.7rem;
  color: #777;
}

.grid.days {
  grid-template-columns: repeat(7, 1fr);
}

.grid.months {
  grid-template-columns: repeat(3, 1fr);
}

.grid.years {
  grid-template-columns: repeat(4, 1fr);
}

.grid.seasons {
  grid-template-columns: repeat(4, 1fr);
}

.cell {
  background: #222;
  border: 1px solid transparent;
  color: #e0e0e0;
  border-radius: 0.35rem;
  padding: 0.45rem 0.2rem;
  font-size: 0.8rem;
  cursor: pointer;
  min-height: 2.1rem;
}

.cell:hover {
  border-color: #444;
}

.cell.selected {
  background: #2563eb;
  color: #fff;
}

.blank {
  display: block;
}

.dialog-footer {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  justify-content: flex-end;
  flex-wrap: wrap;
}

.preview {
  margin-right: auto;
  font-family: monospace;
  font-size: 0.85rem;
  color: #bbb;
}

.btn-primary,
.btn-secondary {
  border: none;
  border-radius: 0.4rem;
  padding: 0.4rem 0.9rem;
  font-size: 0.85rem;
  cursor: pointer;
}

.btn-primary {
  background: #2563eb;
  color: #fff;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-secondary {
  background: #333;
  color: #e0e0e0;
}
</style>
