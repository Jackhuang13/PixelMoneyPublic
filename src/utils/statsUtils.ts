import dayjs from 'dayjs';
import type { TransactionWithDetails } from '@/types';

export interface DateRangeStrings {
  startStr: string;
  endStr: string;
  prevStartStr: string;
  prevEndStr: string;
  totalDays: number;
  elapsedDays: number;
  prevElapsedDays: number;
  isCurrentPeriod: boolean;
}

export interface DailyBucket {
  dateStr: string;
  dayNum: number;
  monthNum: number;
  dayLabel: string;
  shortLabel: string;
  fullDateLabel: string;
  weekdayLabel: string;
  amount: number;
  txCount: number;
  isToday: boolean;
  isWeekend: boolean;
  isFuture: boolean;
}

export interface WeeklyBucket {
  weekIndex: number;
  label: string;
  shortLabel: string;
  rangeLabel: string;
  startStr: string;
  endStr: string;
  amount: number;
  txCount: number;
  activeDays: number;
  totalDays: number;
  containsToday: boolean;
  days: DailyBucket[];
}

export interface CategoryBreakdownItem {
  key: string;
  categoryId: number | null;
  name: string;
  icon: string;
  amount: number;
  percentage: number;
  percentageText: string;
  txCount: number;
  transactions: TransactionWithDetails[];
}

export interface PeriodInsights {
  topCategory: CategoryBreakdownItem | null;
  weekdayAvg: number;
  weekendAvg: number;
  weekdayDays: number;
  weekendDays: number;
  longestNoSpendStreak: number;
  noSpendDays: number;
  dailyAvg: number;
  prevDailyAvg: number;
  periodDelta: number;
  periodDeltaPercent: number | null;
  peakDay: DailyBucket | null;
  activeDays: number;
  elapsedDays: number;
  totalDays: number;
}

const WEEKDAYS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Safely extracts local YYYY-MM-DD string from any transaction date string.
 * Prevents UTC midnight timezone shifting from `new Date('YYYY-MM-DD')`.
 */
export function normalizeDateStr(dateInput: string): string {
  if (!dateInput) return '';
  const match = dateInput.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = dayjs(dateInput);
  return parsed.isValid() ? parsed.format('YYYY-MM-DD') : '';
}

/**
 * Returns today's date in local YYYY-MM-DD format.
 */
export function getTodayStr(): string {
  return dayjs().format('YYYY-MM-DD');
}

/**
 * Shifts a period reference date safely without month-end overflow (e.g. Mar 31 -> Feb 28/29).
 */
export function shiftPeriodDate(
  currentDateIso: string,
  timeRange: 'weekly' | 'monthly',
  direction: -1 | 1
): string {
  const base = dayjs(currentDateIso);
  if (timeRange === 'monthly') {
    return base.startOf('month').add(direction, 'month').format('YYYY-MM-DD');
  }
  return base.add(direction * 7, 'day').format('YYYY-MM-DD');
}

/**
 * Computes local YYYY-MM-DD boundaries for current and previous periods,
 * along with accurate elapsed day counts so current-month daily averages are not diluted.
 */
export function getPeriodBounds(
  currentDateIso: string,
  timeRange: 'weekly' | 'monthly'
): DateRangeStrings {
  const base = dayjs(currentDateIso);
  const today = dayjs().startOf('day');
  const todayStr = today.format('YYYY-MM-DD');

  let start: dayjs.Dayjs;
  let end: dayjs.Dayjs;
  let prevStart: dayjs.Dayjs;
  let prevEnd: dayjs.Dayjs;

  if (timeRange === 'monthly') {
    start = base.startOf('month');
    end = base.endOf('month');
    prevStart = start.subtract(1, 'month').startOf('month');
    prevEnd = prevStart.endOf('month');
  } else {
    // Monday as start of week
    const dow = base.day(); // 0 = Sun, 1 = Mon, ...
    const diffToMon = dow === 0 ? -6 : 1 - dow;
    start = base.add(diffToMon, 'day').startOf('day');
    end = start.add(6, 'day').startOf('day');
    prevStart = start.subtract(7, 'day');
    prevEnd = end.subtract(7, 'day');
  }

  const startStr = start.format('YYYY-MM-DD');
  const endStr = end.format('YYYY-MM-DD');
  const prevStartStr = prevStart.format('YYYY-MM-DD');
  const prevEndStr = prevEnd.format('YYYY-MM-DD');

  const totalDays = end.diff(start, 'day') + 1;
  const prevTotalDays = prevEnd.diff(prevStart, 'day') + 1;

  const isCurrentPeriod = todayStr >= startStr && todayStr <= endStr;

  let elapsedDays = totalDays;
  if (isCurrentPeriod) {
    elapsedDays = Math.max(1, today.diff(start, 'day') + 1);
  } else if (todayStr < startStr) {
    // Future period
    elapsedDays = 0;
  }

  let prevElapsedDays = prevTotalDays;
  if (todayStr >= prevStartStr && todayStr <= prevEndStr) {
    prevElapsedDays = Math.max(1, today.diff(prevStart, 'day') + 1);
  } else if (todayStr < prevStartStr) {
    prevElapsedDays = 0;
  }

  return {
    startStr,
    endStr,
    prevStartStr,
    prevEndStr,
    totalDays,
    elapsedDays,
    prevElapsedDays,
    isCurrentPeriod,
  };
}

/**
 * Filters transactions strictly by local YYYY-MM-DD range.
 */
export function filterTransactionsByDateRange(
  transactions: TransactionWithDetails[],
  startStr: string,
  endStr: string
): TransactionWithDetails[] {
  return transactions.filter((tx) => {
    const dStr = normalizeDateStr(tx.date);
    return dStr >= startStr && dStr <= endStr;
  });
}

/**
 * Generates continuous daily buckets for a given YYYY-MM-DD range.
 */
export function buildDailyBuckets(
  transactions: TransactionWithDetails[],
  startStr: string,
  endStr: string,
  displayType: 'expense' | 'income',
  language: 'zh-TW' | 'en'
): DailyBucket[] {
  const todayStr = getTodayStr();
  const isZh = language === 'zh-TW';

  const amountMap: Record<string, { total: number; count: number }> = {};
  transactions.forEach((tx) => {
    if (tx.categoryType !== displayType) return;
    const dStr = normalizeDateStr(tx.date);
    if (!amountMap[dStr]) {
      amountMap[dStr] = { total: 0, count: 0 };
    }
    amountMap[dStr].total += tx.amount;
    amountMap[dStr].count += 1;
  });

  const buckets: DailyBucket[] = [];
  let cur = dayjs(startStr);
  const end = dayjs(endStr);

  while (cur.isBefore(end, 'day') || cur.isSame(end, 'day')) {
    const dStr = cur.format('YYYY-MM-DD');
    const dayNum = cur.date();
    const monthNum = cur.month() + 1;
    const dow = cur.day();
    const wkLabel = isZh ? WEEKDAYS_ZH[dow] : WEEKDAYS_EN[dow];
    const isWeekend = dow === 0 || dow === 6;
    const info = amountMap[dStr] || { total: 0, count: 0 };

    buckets.push({
      dateStr: dStr,
      dayNum,
      monthNum,
      dayLabel: `${wkLabel} ${monthNum}/${dayNum}`,
      shortLabel: isZh ? `${wkLabel.replace('週', '')}\n${dayNum}日` : `${wkLabel}\n${dayNum}`,
      fullDateLabel: `${dStr} (${wkLabel})`,
      weekdayLabel: wkLabel,
      amount: info.total,
      txCount: info.count,
      isToday: dStr === todayStr,
      isWeekend,
      isFuture: dStr > todayStr,
    });

    cur = cur.add(1, 'day');
  }

  return buckets;
}

/**
 * Aggregates monthly daily buckets into 4–5 clean week buckets (1-7, 8-14, 15-21, 22-28, 29-end)
 * so monthly charts require zero horizontal scrolling and have large touch targets.
 */
export function buildMonthlyWeekBuckets(
  dailyBuckets: DailyBucket[],
  language: 'zh-TW' | 'en'
): WeeklyBucket[] {
  const isZh = language === 'zh-TW';
  const weeks: WeeklyBucket[] = [];

  for (let i = 0; i < dailyBuckets.length; i += 7) {
    const slice = dailyBuckets.slice(i, i + 7);
    if (slice.length === 0) continue;

    const weekIndex = weeks.length;
    const first = slice[0];
    const last = slice[slice.length - 1];

    const amount = slice.reduce((sum, d) => sum + d.amount, 0);
    const txCount = slice.reduce((sum, d) => sum + d.txCount, 0);
    const activeDays = slice.filter((d) => d.amount > 0).length;
    const containsToday = slice.some((d) => d.isToday);

    const rangeLabel =
      first.dayNum === last.dayNum
        ? `${first.monthNum}/${first.dayNum}`
        : `${first.monthNum}/${first.dayNum}-${last.dayNum}`;

    weeks.push({
      weekIndex,
      label: isZh ? `第${weekIndex + 1}週 (${rangeLabel})` : `W${weekIndex + 1} (${rangeLabel})`,
      shortLabel: isZh ? `第${weekIndex + 1}週` : `W${weekIndex + 1}`,
      rangeLabel,
      startStr: first.dateStr,
      endStr: last.dateStr,
      amount,
      txCount,
      activeDays,
      totalDays: slice.length,
      containsToday,
      days: slice,
    });
  }

  return weeks;
}

/**
 * Groups transactions by categoryId (preserving null for uncategorized) with nested transactions
 * sorted newest-first for inline accordion expansion.
 */
export function buildCategoryBreakdown(
  transactions: TransactionWithDetails[],
  displayType: 'expense' | 'income'
): CategoryBreakdownItem[] {
  const filtered = transactions.filter((tx) => tx.categoryType === displayType);
  const totalAmount = filtered.reduce((sum, tx) => sum + tx.amount, 0);
  if (filtered.length === 0 || totalAmount === 0) return [];

  const map = new Map<string, CategoryBreakdownItem>();

  filtered.forEach((tx) => {
    const key = tx.categoryId !== null && tx.categoryId !== undefined ? `cat-${tx.categoryId}` : 'cat-uncategorized';
    if (!map.has(key)) {
      map.set(key, {
        key,
        categoryId: tx.categoryId ?? null,
        name: tx.categoryName,
        icon: tx.categoryIcon || '📦',
        amount: 0,
        percentage: 0,
        percentageText: '0.0',
        txCount: 0,
        transactions: [],
      });
    }
    const entry = map.get(key)!;
    entry.amount += tx.amount;
    entry.txCount += 1;
    entry.transactions.push(tx);
  });

  return Array.from(map.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item) => {
      const pct = (item.amount / totalAmount) * 100;
      return {
        ...item,
        percentage: pct,
        percentageText: pct.toFixed(1),
        transactions: item.transactions.sort((a, b) => {
          const da = normalizeDateStr(a.date);
          const db = normalizeDateStr(b.date);
          if (da !== db) return db.localeCompare(da);
          return (b.id ?? 0) - (a.id ?? 0);
        }),
      };
    });
}

/**
 * Computes automated gamified insights for the selected period & display type.
 */
export function computePeriodInsights(
  dailyBuckets: DailyBucket[],
  categoryBreakdown: CategoryBreakdownItem[],
  currentTotal: number,
  prevTotal: number,
  elapsedDays: number,
  prevElapsedDays: number
): PeriodInsights {
  const totalDays = dailyBuckets.length;
  const effectiveBuckets = dailyBuckets.filter((d) => !d.isFuture);
  const denomDays = elapsedDays > 0 ? elapsedDays : totalDays;

  const activeDays = dailyBuckets.filter((d) => d.amount > 0).length;
  const dailyAvg = denomDays > 0 ? Math.round(currentTotal / denomDays) : 0;
  const prevDailyAvg = prevElapsedDays > 0 ? Math.round(prevTotal / prevElapsedDays) : 0;

  let peakDay: DailyBucket | null = null;
  dailyBuckets.forEach((d) => {
    if (d.amount > 0 && (!peakDay || d.amount > peakDay.amount)) {
      peakDay = d;
    }
  });

  // Weekday vs Weekend daily averages (based on elapsed non-future days so partial months stay fair)
  let weekdayTotal = 0;
  let weekdayDays = 0;
  let weekendTotal = 0;
  let weekendDays = 0;

  effectiveBuckets.forEach((d) => {
    if (d.isWeekend) {
      weekendTotal += d.amount;
      weekendDays += 1;
    } else {
      weekdayTotal += d.amount;
      weekdayDays += 1;
    }
  });

  const weekdayAvg = weekdayDays > 0 ? Math.round(weekdayTotal / weekdayDays) : 0;
  const weekendAvg = weekendDays > 0 ? Math.round(weekendTotal / weekendDays) : 0;

  // Longest zero-spend streak (only counting non-future days)
  let longestNoSpendStreak = 0;
  let currentStreak = 0;
  let noSpendDays = 0;

  effectiveBuckets.forEach((d) => {
    if (d.amount === 0) {
      noSpendDays += 1;
      currentStreak += 1;
      if (currentStreak > longestNoSpendStreak) {
        longestNoSpendStreak = currentStreak;
      }
    } else {
      currentStreak = 0;
    }
  });

  const periodDelta = currentTotal - prevTotal;
  const periodDeltaPercent =
    prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 100) : null;

  return {
    topCategory: categoryBreakdown[0] ?? null,
    weekdayAvg,
    weekendAvg,
    weekdayDays,
    weekendDays,
    longestNoSpendStreak,
    noSpendDays,
    dailyAvg,
    prevDailyAvg,
    periodDelta,
    periodDeltaPercent,
    peakDay,
    activeDays,
    elapsedDays,
    totalDays,
  };
}

export interface HeatmapCell {
  key: string;
  isPadding: boolean;
  day: DailyBucket | null;
  /** 0 = no amount, 1 = low, 2 = medium, 3 = high, 4 = peak */
  intensity: 0 | 1 | 2 | 3 | 4;
}

/**
 * Formats compact amounts for tight calendar grid cells (e.g. 1250 -> 1.3k, 15000 -> 1.5w).
 */
export function formatCompactAmount(amount: number): string {
  if (amount <= 0) return '';
  if (amount >= 100000) return `${Math.round(amount / 10000)}w`;
  if (amount >= 10000) return `${(amount / 10000).toFixed(1).replace(/\.0$/, '')}w`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return String(Math.round(amount));
}

/**
 * Builds a Monday-first 7-column calendar grid for a month's daily buckets.
 * Uses percentile/rank thresholds among active days so a single huge outlier (e.g. rent)
 * does not flatten the visual contrast of normal daily spending.
 */
export function buildMonthlyHeatmapCells(dailyBuckets: DailyBucket[]): HeatmapCell[] {
  if (dailyBuckets.length === 0) return [];

  const firstDay = dayjs(dailyBuckets[0].dateStr);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const leadingPad = (firstDay.day() + 6) % 7;

  const positiveAmounts = dailyBuckets
    .map((d) => d.amount)
    .filter((a) => a > 0)
    .sort((a, b) => a - b);

  const getIntensity = (amount: number): 0 | 1 | 2 | 3 | 4 => {
    if (amount <= 0 || positiveAmounts.length === 0) return 0;
    if (positiveAmounts.length === 1) return 4;

    const maxVal = positiveAmounts[positiveAmounts.length - 1];
    if (amount === maxVal) return 4;

    // Rank percentile among positive days for outlier resilience
    const rankIdx = positiveAmounts.findIndex((v) => v >= amount);
    const percentile = rankIdx / (positiveAmounts.length - 1);

    if (percentile >= 0.72) return 3;
    if (percentile >= 0.36) return 2;
    return 1;
  };

  const cells: HeatmapCell[] = [];
  for (let i = 0; i < leadingPad; i++) {
    cells.push({
      key: `pad-start-${i}`,
      isPadding: true,
      day: null,
      intensity: 0,
    });
  }

  dailyBuckets.forEach((day) => {
    cells.push({
      key: day.dateStr,
      isPadding: false,
      day,
      intensity: getIntensity(day.amount),
    });
  });

  const trailingPad = (7 - (cells.length % 7)) % 7;
  for (let i = 0; i < trailingPad; i++) {
    cells.push({
      key: `pad-end-${i}`,
      isPadding: true,
      day: null,
      intensity: 0,
    });
  }

  return cells;
}

