import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Chart,
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  LinearScale,
  Legend,
  Tooltip,
} from 'chart.js';
import dayjs from 'dayjs';
import { useApp } from '@/context/AppContext';
import { useI18n } from '@/i18n';
import type { Transaction } from '@/types';
import {
  buildCategoryBreakdown,
  buildDailyBuckets,
  buildMonthlyHeatmapCells,
  filterTransactionsByDateRange,
  formatCompactAmount,
  getPeriodBounds,
  getTodayStr,
  normalizeDateStr,
  shiftPeriodDate,
  type CategoryBreakdownItem,
  type DailyBucket,
} from '@/utils/statsUtils';

Chart.register(
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  DoughnutController,
  LinearScale,
  Legend,
  Tooltip
);

const CATEGORY_PALETTE = [
  '#f87171', // red-400
  '#facc15', // yellow-400
  '#34d399', // emerald-400
  '#60a5fa', // blue-400
  '#fb923c', // orange-400
  '#c084fc', // purple-400
  '#2dd4bf', // teal-400
  '#f472b6', // pink-400
  '#a3e635', // lime-400
  '#94a3b8', // slate-400
];

const WEEKDAY_HEADERS_ZH = ['一', '二', '三', '四', '五', '六', '日'];
const WEEKDAY_HEADERS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function formatDeltaBadge(current: number, prev: number) {
  if (prev === 0) {
    return current === 0 ? { text: '-', direction: 'flat' as const } : { text: 'NEW', direction: 'flat' as const };
  }
  const diff = current - prev;
  if (diff === 0) return { text: '0%', direction: 'flat' as const };
  const pct = Math.round((diff / Math.abs(prev)) * 100);
  return {
    text: `${diff > 0 ? '▲' : '▼'} ${pct > 0 ? '+' : ''}${pct}%`,
    direction: diff > 0 ? ('up' as const) : ('down' as const),
  };
}

export const StatsPage: React.FC = () => {
  const {
    transactionsWithDetails,
    setCurrentPage,
    setStatsDetailsContext,
    statsFilterState,
    setStatsFilterState,
    openEditTransactionModal,
    settings,
  } = useApp();
  const { t, language } = useI18n();

  const barCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const barChartRef = useRef<Chart<'bar'> | null>(null);

  const doughnutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const doughnutChartRef = useRef<Chart<'doughnut'> | null>(null);

  const [activeCategoryKey, setActiveCategoryKey] = useState<string | null>(null);

  const timeRange = statsFilterState.timeRange;
  const displayType = statsFilterState.displayType;
  const selectedDateStr = statsFilterState.selectedDateStr;
  const currentDateIso = statsFilterState.currentDateIso;

  const chartFontFamily =
    settings.fontFamily === 'zen-maru'
      ? "'Zen Maru Gothic', sans-serif"
      : "'Iansui', sans-serif";

  const setTimeRange = (range: 'weekly' | 'monthly') => {
    setStatsFilterState((prev) => ({
      ...prev,
      timeRange: range,
      selectedDateStr: null,
      selectedWeekIndex: null,
    }));
    setActiveCategoryKey(null);
  };

  const setDisplayType = (type: 'expense' | 'income') => {
    setStatsFilterState((prev) => ({
      ...prev,
      displayType: type,
    }));
    setActiveCategoryKey(null);
  };

  const setSelectedDateStr = (
    dateStrOrUpdater: string | null | ((prev: string | null) => string | null)
  ) => {
    setStatsFilterState((prev) => ({
      ...prev,
      selectedDateStr:
        typeof dateStrOrUpdater === 'function'
          ? dateStrOrUpdater(prev.selectedDateStr)
          : dateStrOrUpdater,
    }));
    setActiveCategoryKey(null);
  };

  const shiftPeriod = (direction: -1 | 1) => {
    const nextIso = shiftPeriodDate(currentDateIso, timeRange, direction);
    setStatsFilterState((prev) => ({
      ...prev,
      currentDateIso: nextIso,
      selectedDateStr: null,
      selectedWeekIndex: null,
    }));
    setActiveCategoryKey(null);
  };

  const goToCurrentPeriod = () => {
    setStatsFilterState((prev) => ({
      ...prev,
      currentDateIso: getTodayStr(),
      selectedDateStr: null,
      selectedWeekIndex: null,
    }));
    setActiveCategoryKey(null);
  };

  // Timezone-safe YYYY-MM-DD period boundaries
  const periodBounds = useMemo(
    () => getPeriodBounds(currentDateIso, timeRange),
    [currentDateIso, timeRange]
  );

  const currentPeriodLabel = useMemo(() => {
    const start = dayjs(periodBounds.startStr);
    const end = dayjs(periodBounds.endStr);
    if (timeRange === 'monthly') {
      if (language === 'zh-TW') {
        return `${start.year()}年${start.month() + 1}月`;
      }
      return start.toDate().toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    }
    return `${start.month() + 1}/${start.date()} - ${end.month() + 1}/${end.date()}`;
  }, [periodBounds, language, timeRange]);

  // Transactions strictly within current and previous period
  const periodTransactions = useMemo(
    () =>
      filterTransactionsByDateRange(
        transactionsWithDetails,
        periodBounds.startStr,
        periodBounds.endStr
      ),
    [transactionsWithDetails, periodBounds.startStr, periodBounds.endStr]
  );

  const prevPeriodTransactions = useMemo(
    () =>
      filterTransactionsByDateRange(
        transactionsWithDetails,
        periodBounds.prevStartStr,
        periodBounds.prevEndStr
      ),
    [transactionsWithDetails, periodBounds.prevStartStr, periodBounds.prevEndStr]
  );

  // Current & previous period income / expense / balance summaries
  const summary = useMemo(() => {
    return periodTransactions.reduce(
      (acc, tx) => {
        if (tx.categoryType === 'income') {
          acc.income += tx.amount;
        } else {
          acc.expense += tx.amount;
        }
        acc.balance = acc.income - acc.expense;
        return acc;
      },
      { income: 0, expense: 0, balance: 0 }
    );
  }, [periodTransactions]);

  const prevSummary = useMemo(() => {
    return prevPeriodTransactions.reduce(
      (acc, tx) => {
        if (tx.categoryType === 'income') {
          acc.income += tx.amount;
        } else {
          acc.expense += tx.amount;
        }
        acc.balance = acc.income - acc.expense;
        return acc;
      },
      { income: 0, expense: 0, balance: 0 }
    );
  }, [prevPeriodTransactions]);

  const incomeDelta = useMemo(
    () => formatDeltaBadge(summary.income, prevSummary.income),
    [summary.income, prevSummary.income]
  );
  const expenseDelta = useMemo(
    () => formatDeltaBadge(summary.expense, prevSummary.expense),
    [summary.expense, prevSummary.expense]
  );
  const balanceDelta = useMemo(
    () => formatDeltaBadge(summary.balance, prevSummary.balance),
    [summary.balance, prevSummary.balance]
  );

  // Continuous daily buckets for the period
  const dailyBuckets = useMemo(
    () =>
      buildDailyBuckets(
        periodTransactions,
        periodBounds.startStr,
        periodBounds.endStr,
        displayType,
        language
      ),
    [periodTransactions, periodBounds.startStr, periodBounds.endStr, displayType, language]
  );

  // Monthly heatmap cells (Monday-first 7-column grid with outlier-resilient intensity)
  const heatmapCells = useMemo(
    () => (timeRange === 'monthly' ? buildMonthlyHeatmapCells(dailyBuckets) : []),
    [timeRange, dailyBuckets]
  );

  // Accurate daily insights using elapsedDays for current period
  const dailyInsights = useMemo(() => {
    const total = displayType === 'expense' ? summary.expense : summary.income;
    const denom = periodBounds.elapsedDays > 0 ? periodBounds.elapsedDays : periodBounds.totalDays;
    const dailyAvg = denom > 0 ? Math.round(total / denom) : 0;
    const activeDays = dailyBuckets.filter((d) => d.amount > 0).length;
    const peakDay = dailyBuckets.reduce<DailyBucket | null>(
      (best, d) => (d.amount > 0 && (!best || d.amount > best.amount) ? d : best),
      null
    );

    return {
      total,
      dailyAvg,
      activeDays,
      totalDays: dailyBuckets.length,
      elapsedDays: periodBounds.elapsedDays,
      peakDay,
    };
  }, [dailyBuckets, displayType, summary, periodBounds]);

  // Scoped transactions for Doughnut Chart & Category Ranking (full period or clicked day)
  const scopedTransactions = useMemo(() => {
    if (selectedDateStr) {
      return periodTransactions.filter((tx) => normalizeDateStr(tx.date) === selectedDateStr);
    }
    return periodTransactions;
  }, [periodTransactions, selectedDateStr]);

  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(scopedTransactions, displayType),
    [scopedTransactions, displayType]
  );

  const scopedTotalAmount = useMemo(
    () => categoryBreakdown.reduce((sum, item) => sum + item.amount, 0),
    [categoryBreakdown]
  );

  const scopedTxCount = useMemo(
    () => categoryBreakdown.reduce((sum, item) => sum + item.txCount, 0),
    [categoryBreakdown]
  );

  const selectedDayInfo = useMemo(() => {
    if (!selectedDateStr) return null;
    return dailyBuckets.find((d) => d.dateStr === selectedDateStr) ?? null;
  }, [selectedDateStr, dailyBuckets]);

  const activeCategoryItem = useMemo(() => {
    if (!activeCategoryKey) return null;
    return categoryBreakdown.find((c) => c.key === activeCategoryKey) ?? null;
  }, [activeCategoryKey, categoryBreakdown]);

  // Weekly 7-Day Bar Chart (rendered only in weekly mode)
  useEffect(() => {
    if (barChartRef.current) {
      barChartRef.current.destroy();
      barChartRef.current = null;
    }

    if (timeRange !== 'weekly' || !barCanvasRef.current) return;
    const ctx = barCanvasRef.current.getContext('2d');
    if (!ctx) return;

    const isExpense = displayType === 'expense';
    const isZh = language === 'zh-TW';
    const txUnitText = t('stats.txUnit');
    const maxAmt = Math.max(...dailyBuckets.map((d) => d.amount), 0);

    const labels = dailyBuckets.map((d) => [
      isZh ? d.weekdayLabel.replace('週', '') : d.weekdayLabel,
      `${d.monthNum}/${d.dayNum}`,
    ]);
    const dataValues = dailyBuckets.map((d) => d.amount);

    const backgroundColors = dailyBuckets.map((d) => {
      if (selectedDateStr === d.dateStr) return '#facc15';
      if (d.amount === 0) return 'rgba(75, 85, 99, 0.35)';
      if (isExpense) {
        if (d.amount === maxAmt && maxAmt > 0) return '#ef4444';
        if (d.isToday) return '#fb7185';
        return '#f87171';
      }
      if (d.amount === maxAmt && maxAmt > 0) return '#22c55e';
      if (d.isToday) return '#86efac';
      return '#4ade80';
    });

    const borderColors = dailyBuckets.map((d) => {
      if (selectedDateStr === d.dateStr) return '#ffffff';
      if (d.isToday) return '#facc15';
      return d.amount > 0 ? '#1e1e1e' : 'transparent';
    });

    barChartRef.current = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: isExpense ? t('stats.expense') : t('stats.income'),
            data: dataValues,
            backgroundColor: backgroundColors,
            borderColor: borderColors,
            borderWidth: 2,
            borderRadius: 0,
            borderSkipped: false,
            maxBarThickness: 34,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        onClick: (event, elements, chart) => {
          let index = elements[0]?.index;
          if (index === undefined && event.native) {
            const nearest = chart.getElementsAtEventForMode(
              event.native,
              'index',
              { intersect: false },
              true
            );
            index = nearest[0]?.index;
          }
          if (index === undefined) return;
          const clickedDay = dailyBuckets[index];
          if (clickedDay) {
            setSelectedDateStr((prev) =>
              prev === clickedDay.dateStr ? null : clickedDay.dateStr
            );
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: true,
            backgroundColor: '#111827',
            titleColor: '#facc15',
            titleFont: { family: chartFontFamily, size: 13, weight: 'bold' },
            bodyColor: '#ffffff',
            bodyFont: { family: chartFontFamily, size: 13 },
            borderColor: '#1e1e1e',
            borderWidth: 2,
            padding: 8,
            displayColors: false,
            callbacks: {
              title: (contexts) => dailyBuckets[contexts[0]?.dataIndex ?? 0]?.fullDateLabel ?? '',
              label: (context) => {
                const d = dailyBuckets[context.dataIndex];
                const typeLabel = isExpense ? t('stats.expense') : t('stats.income');
                return `${typeLabel}: $${(context.parsed.y ?? 0).toLocaleString()} (${d?.txCount ?? 0} ${txUnitText})`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: (context) => {
                const d = dailyBuckets[context.index];
                if (d?.dateStr === selectedDateStr || d?.isToday) return '#facc15';
                if (d?.isWeekend) return '#93c5fd';
                return '#d1d5db';
              },
              font: { family: chartFontFamily, size: 11, weight: 'bold' },
              maxRotation: 0,
              minRotation: 0,
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.08)' },
            ticks: {
              color: '#9ca3af',
              maxTicksLimit: 5,
              font: { family: chartFontFamily, size: 10 },
              callback: (value) => {
                const val = Number(value);
                if (val >= 10000) return `${(val / 10000).toFixed(1)}w`;
                if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
                return `${val}`;
              },
            },
          },
        },
        animation: false,
      },
    });

    return () => {
      if (barChartRef.current) {
        barChartRef.current.destroy();
        barChartRef.current = null;
      }
    };
  }, [timeRange, dailyBuckets, displayType, language, selectedDateStr, chartFontFamily, t]);

  // Category Breakdown Doughnut Chart
  useEffect(() => {
    if (doughnutChartRef.current) {
      doughnutChartRef.current.destroy();
      doughnutChartRef.current = null;
    }

    if (categoryBreakdown.length === 0 || !doughnutCanvasRef.current) return;
    const ctx = doughnutCanvasRef.current.getContext('2d');
    if (!ctx) return;

    const labels = categoryBreakdown.map((item) => item.name);
    const dataValues = categoryBreakdown.map((item) => item.amount);
    const colors = categoryBreakdown.map(
      (_, idx) => CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length]
    );
    const offsets = categoryBreakdown.map((item) =>
      activeCategoryKey && item.key === activeCategoryKey ? 10 : 0
    );
    const borderColors = categoryBreakdown.map((item) =>
      activeCategoryKey && item.key === activeCategoryKey ? '#ffffff' : '#1e1e1e'
    );

    doughnutChartRef.current = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: dataValues,
            backgroundColor: colors,
            borderColor: borderColors,
            borderWidth: 2,
            offset: offsets,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        layout: {
          padding: 10,
        },
        onClick: (_event, elements) => {
          if (elements.length > 0) {
            const idx = elements[0].index;
            const clicked = categoryBreakdown[idx];
            if (clicked) {
              setActiveCategoryKey((prev) => (prev === clicked.key ? null : clicked.key));
            }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: true,
            backgroundColor: '#111827',
            titleColor: '#facc15',
            titleFont: { family: chartFontFamily, size: 13, weight: 'bold' },
            bodyColor: '#ffffff',
            bodyFont: { family: chartFontFamily, size: 13 },
            borderColor: '#1e1e1e',
            borderWidth: 2,
            padding: 8,
            displayColors: true,
            callbacks: {
              label: (context) => {
                const item = categoryBreakdown[context.dataIndex];
                if (!item) return '';
                return ` $${item.amount.toLocaleString()} (${item.percentageText}%)`;
              },
            },
          },
        },
        animation: false,
      },
    });

    return () => {
      if (doughnutChartRef.current) {
        doughnutChartRef.current.destroy();
        doughnutChartRef.current = null;
      }
    };
  }, [categoryBreakdown, activeCategoryKey, chartFontFamily]);

  const openCategoryDetailsPage = (item: CategoryBreakdownItem) => {
    const startDate = selectedDateStr ?? periodBounds.startStr;
    const endDate = selectedDateStr ?? periodBounds.endStr;

    setStatsDetailsContext({
      categoryId: item.categoryId,
      startDate,
      endDate,
      type: displayType,
    });
    setCurrentPage('categoryDetails');
  };

  const getHeatmapCellClasses = (intensity: 0 | 1 | 2 | 3 | 4, isSelected: boolean) => {
    if (isSelected) {
      return 'bg-yellow-400 text-black';
    }
    if (displayType === 'expense') {
      switch (intensity) {
        case 4:
          return 'bg-rose-400 text-black';
        case 3:
          return 'bg-red-500 text-white';
        case 2:
          return 'bg-red-700/90 text-white';
        case 1:
          return 'bg-red-950/90 text-red-200';
        default:
          return 'bg-gray-800/80 text-gray-500';
      }
    }
    switch (intensity) {
      case 4:
        return 'bg-emerald-300 text-black';
      case 3:
        return 'bg-green-500 text-black';
      case 2:
        return 'bg-green-700/90 text-white';
      case 1:
        return 'bg-green-950/90 text-green-200';
      default:
        return 'bg-gray-800/80 text-gray-500';
    }
  };

  // Savings / Expense ratio bar values
  const ratioMetrics = useMemo(() => {
    if (summary.income <= 0) {
      return {
        hasIncome: false,
        spentPct: 0,
        savingsPct: 0,
        barSpentWidth: 0,
      };
    }
    const spentPct = Math.round((summary.expense / summary.income) * 100);
    const savingsPct = Math.max(0, 100 - spentPct);
    const barSpentWidth = Math.min(100, Math.max(0, spentPct));
    return {
      hasIncome: true,
      spentPct,
      savingsPct,
      barSpentWidth,
    };
  }, [summary.income, summary.expense]);

  const prevCompareLabel =
    timeRange === 'monthly' ? t('stats.vsPrevMonth') : t('stats.vsPrevWeek');

  const weekdayHeaders = language === 'zh-TW' ? WEEKDAY_HEADERS_ZH : WEEKDAY_HEADERS_EN;

  const breakdownHeading = useMemo(() => {
    const baseLabel =
      displayType === 'expense' ? t('stats.expenseDetails') : t('stats.incomeDetails');
    if (selectedDayInfo) {
      return `${selectedDayInfo.monthNum}/${selectedDayInfo.dayNum} ${baseLabel}`;
    }
    return `${t('stats.categoryShareTitle')} · ${
      displayType === 'expense' ? t('stats.expense') : t('stats.income')
    }`;
  }, [displayType, selectedDayInfo, t]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-yellow-400">{t('stats.title')}</h1>
        <button
          id="go-to-search-btn"
          onClick={() => setCurrentPage('search')}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-white transition-transform active:translate-y-px active:translate-x-px"
          aria-label="Search"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth="2"
            stroke="currentColor"
            className="w-7 h-7"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
            />
          </svg>
        </button>
      </div>

      {/* Period Navigation */}
      <div className="p-4 bg-gray-700 pixel-border space-y-3">
        <div className="flex space-x-2">
          <button
            onClick={() => setTimeRange('weekly')}
            className={`flex-1 min-h-[44px] px-4 py-2 text-base font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm whitespace-nowrap ${
              timeRange === 'weekly' ? 'bg-yellow-400 text-black' : 'bg-gray-600 text-gray-200'
            }`}
          >
            {t('stats.weekly')}
          </button>
          <button
            onClick={() => setTimeRange('monthly')}
            className={`flex-1 min-h-[44px] px-4 py-2 text-base font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm whitespace-nowrap ${
              timeRange === 'monthly' ? 'bg-yellow-400 text-black' : 'bg-gray-600 text-gray-200'
            }`}
          >
            {t('stats.monthly')}
          </button>
        </div>

        <div className="flex justify-between items-center gap-2">
          <button
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous period"
            className="min-h-[44px] min-w-[44px] px-3 py-2 text-lg font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm bg-gray-600 text-white"
          >
            &lt;
          </button>

          <div className="flex flex-col items-center min-w-0">
            <h2 className="text-xl font-bold text-center tabular-nums truncate">
              {currentPeriodLabel}
            </h2>
            {!periodBounds.isCurrentPeriod && (
              <button
                onClick={goToCurrentPeriod}
                className="text-xs font-bold text-yellow-300 underline hover:text-yellow-200 mt-0.5 whitespace-nowrap"
              >
                {t('stats.backToCurrent')}
              </button>
            )}
          </div>

          <button
            onClick={() => shiftPeriod(1)}
            aria-label="Next period"
            className="min-h-[44px] min-w-[44px] px-3 py-2 text-lg font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm bg-gray-600 text-white"
          >
            &gt;
          </button>
        </div>
      </div>

      {/* Overview Summary Card with MoM/WoW Deltas & Pixel Savings Ratio Bar */}
      <div className="p-4 bg-gray-700 pixel-border space-y-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="min-w-0">
            <p className="text-gray-300 text-xs font-bold">{t('stats.totalIncome')}</p>
            <p className="text-lg font-bold text-green-400 tabular-nums truncate">
              ${summary.income.toLocaleString()}
            </p>
            <p
              className={`text-[11px] font-bold tabular-nums ${
                incomeDelta.direction === 'up'
                  ? 'text-green-300'
                  : incomeDelta.direction === 'down'
                    ? 'text-red-300'
                    : 'text-gray-400'
              }`}
            >
              {incomeDelta.text}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-gray-300 text-xs font-bold">{t('stats.totalExpense')}</p>
            <p className="text-lg font-bold text-red-400 tabular-nums truncate">
              ${summary.expense.toLocaleString()}
            </p>
            <p
              className={`text-[11px] font-bold tabular-nums ${
                expenseDelta.direction === 'down'
                  ? 'text-green-300'
                  : expenseDelta.direction === 'up'
                    ? 'text-red-300'
                    : 'text-gray-400'
              }`}
            >
              {expenseDelta.text}
            </p>
          </div>

          <div className="min-w-0">
            <p className="text-gray-300 text-xs font-bold">{t('stats.balance')}</p>
            <p
              className={`text-lg font-bold tabular-nums truncate ${
                summary.balance >= 0 ? 'text-yellow-400' : 'text-red-400'
              }`}
            >
              {summary.balance < 0 ? '-' : ''}${Math.abs(summary.balance).toLocaleString()}
            </p>
            <p
              className={`text-[11px] font-bold tabular-nums ${
                balanceDelta.direction === 'up'
                  ? 'text-green-300'
                  : balanceDelta.direction === 'down'
                    ? 'text-red-300'
                    : 'text-gray-400'
              }`}
            >
              {balanceDelta.text}
            </p>
          </div>
        </div>

        {/* Pixel Income-vs-Expense Ratio Bar */}
        <div className="pt-3 border-t border-gray-600 space-y-1.5">
          <div className="flex justify-between items-center text-xs gap-2">
            <span className="font-bold text-gray-300">
              {t('stats.ratioBarLabel')}
              <span className="text-gray-400 font-normal"> · {prevCompareLabel}</span>
            </span>
            {ratioMetrics.hasIncome ? (
              <span className="font-bold tabular-nums text-gray-200">
                {summary.balance >= 0 ? (
                  <>
                    <span className="text-red-300">
                      {t('stats.expense')} {ratioMetrics.spentPct}%
                    </span>
                    <span className="text-gray-500 mx-1">/</span>
                    <span className="text-green-300">
                      {t('stats.savingsRate')} {ratioMetrics.savingsPct}%
                    </span>
                  </>
                ) : (
                  <span className="text-red-400">
                    {t('stats.deficit')} ${Math.abs(summary.balance).toLocaleString()} (
                    {ratioMetrics.spentPct}%)
                  </span>
                )}
              </span>
            ) : (
              <span className="text-gray-400 tabular-nums">
                {t('stats.noIncomePeriodSummary')} ·{' '}
                {t('stats.totalTxCount').replace('{count}', String(periodTransactions.length))}
              </span>
            )}
          </div>

          <div className="w-full h-3 bg-gray-900 border-2 border-[#1e1e1e] flex overflow-hidden">
            {ratioMetrics.hasIncome ? (
              <>
                <div
                  className="h-full bg-red-400"
                  style={{ width: `${ratioMetrics.barSpentWidth}%` }}
                />
                {ratioMetrics.barSpentWidth < 100 && (
                  <div
                    className="h-full bg-green-400"
                    style={{ width: `${100 - ratioMetrics.barSpentWidth}%` }}
                  />
                )}
              </>
            ) : (
              <div
                className="h-full bg-red-400/70"
                style={{ width: summary.expense > 0 ? '100%' : '0%' }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Heatmap Calendar (Monthly) / 7-Day Bar Chart (Weekly) */}
      <div className="p-4 bg-gray-700 pixel-border space-y-3">
        {/* Expense / Income Analysis Tabs */}
        <div className="flex space-x-2">
          <button
            onClick={() => setDisplayType('expense')}
            className={`flex-1 min-h-[44px] px-3 py-2 text-base font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm whitespace-nowrap ${
              displayType === 'expense'
                ? 'bg-red-500 text-white'
                : 'bg-gray-600 text-gray-300'
            }`}
          >
            {t('stats.expenseAnalysis')}
          </button>
          <button
            onClick={() => setDisplayType('income')}
            className={`flex-1 min-h-[44px] px-3 py-2 text-base font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border-sm whitespace-nowrap ${
              displayType === 'income'
                ? 'bg-green-500 text-black'
                : 'bg-gray-600 text-gray-300'
            }`}
          >
            {t('stats.incomeAnalysis')}
          </button>
        </div>

        {/* 3-Column Daily Insights Strip */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs py-2 border-y border-gray-600">
          <div className="min-w-0">
            <span className="text-gray-400 block">{t('stats.dailyAverage')}</span>
            <span
              className={`font-bold text-sm tabular-nums ${
                displayType === 'expense' ? 'text-red-400' : 'text-green-400'
              }`}
            >
              ${dailyInsights.dailyAvg.toLocaleString()}
            </span>
            {periodBounds.isCurrentPeriod && (
              <span className="block text-[10px] text-gray-400 tabular-nums">
                {t('stats.elapsedDaysHint')
                  .replace('{elapsed}', String(dailyInsights.elapsedDays))
                  .replace('{total}', String(dailyInsights.totalDays))}
              </span>
            )}
          </div>

          <div className="min-w-0">
            <span className="text-gray-400 block">{t('stats.maxDay')}</span>
            <span
              className={`font-bold text-sm tabular-nums truncate block ${
                displayType === 'expense' ? 'text-red-400' : 'text-green-400'
              }`}
            >
              {dailyInsights.peakDay
                ? `${dailyInsights.peakDay.monthNum}/${dailyInsights.peakDay.dayNum} $${dailyInsights.peakDay.amount.toLocaleString()}`
                : '-'}
            </span>
          </div>

          <div className="min-w-0">
            <span className="text-gray-400 block">{t('stats.activeDays')}</span>
            <span className="font-bold text-sm text-yellow-400 tabular-nums">
              {dailyInsights.activeDays} / {dailyInsights.totalDays} {t('stats.day')}
            </span>
          </div>
        </div>

        {/* Monthly Heatmap Calendar OR Weekly Bar Chart */}
        {timeRange === 'monthly' ? (
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-gray-200">
                {displayType === 'expense'
                  ? t('stats.heatmapTitle')
                  : t('stats.heatmapIncomeTitle')}
              </span>
              <div className="flex items-center gap-1 text-[10px] text-gray-400">
                <span>{t('stats.heatmapLegendLow')}</span>
                {([0, 1, 2, 3, 4] as const).map((lvl) => (
                  <span
                    key={lvl}
                    className={`w-3 h-3 inline-block border border-[#1e1e1e] ${getHeatmapCellClasses(
                      lvl,
                      false
                    )}`}
                  />
                ))}
                <span>{t('stats.heatmapLegendHigh')}</span>
              </div>
            </div>

            {/* 7-Column Calendar Grid */}
            <div className="bg-gray-900/70 p-2 pixel-border-sm space-y-1">
              <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold">
                {weekdayHeaders.map((wd, idx) => (
                  <div
                    key={idx}
                    className={idx >= 5 ? 'text-blue-300' : 'text-gray-400'}
                  >
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {heatmapCells.map((cell) => {
                  if (cell.isPadding || !cell.day) {
                    return <div key={cell.key} className="min-h-[46px]" />;
                  }

                  const day = cell.day;
                  const isSelected = selectedDateStr === day.dateStr;
                  const compactAmt = formatCompactAmount(day.amount);

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() =>
                        setSelectedDateStr((prev) =>
                          prev === day.dateStr ? null : day.dateStr
                        )
                      }
                      aria-pressed={isSelected}
                      aria-label={`${day.fullDateLabel} $${day.amount.toLocaleString()}`}
                      className={`min-h-[46px] px-0.5 py-1 flex flex-col items-center justify-between transition-transform active:scale-95 ${getHeatmapCellClasses(
                        cell.intensity,
                        isSelected
                      )} ${
                        isSelected
                          ? 'border-2 border-white shadow-[0_0_0_1px_#1e1e1e]'
                          : day.isToday
                            ? 'border-2 border-yellow-400'
                            : 'border border-[#1e1e1e]'
                      } ${day.isFuture && !isSelected ? 'opacity-45' : ''}`}
                    >
                      <span className="text-[11px] font-bold leading-none tabular-nums">
                        {day.dayNum}
                      </span>
                      <span className="text-[10px] font-bold leading-none tabular-nums truncate max-w-full">
                        {compactAmt || '·'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="text-xs text-gray-400 text-center">{t('stats.heatmapHint')}</p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="w-full bg-gray-800/90 p-2.5 pixel-border-sm">
              <div className="relative w-full h-[185px]">
                <canvas ref={barCanvasRef} />
              </div>
            </div>
            <p className="text-xs text-gray-400 text-center">{t('stats.daySelectHint')}</p>
          </div>
        )}

        {/* Selected Date Quick Strip */}
        {selectedDayInfo && (
          <div className="bg-gray-800 p-3 pixel-border-sm flex justify-between items-center gap-2">
            <div className="min-w-0">
              <p className="font-bold text-yellow-400 text-sm truncate">
                {selectedDayInfo.fullDateLabel}
                {selectedDayInfo.isToday
                  ? ` · ${language === 'zh-TW' ? '今日' : 'Today'}`
                  : ''}
              </p>
              <p className="text-xs text-gray-300 mt-0.5 tabular-nums">
                {selectedDayInfo.amount > 0
                  ? `${displayType === 'expense' ? t('stats.expense') : t('stats.income')}: $${selectedDayInfo.amount.toLocaleString()} · ${selectedDayInfo.txCount} ${t('stats.txUnit')}`
                  : t('stats.noTxOnDay')}
              </p>
            </div>
            <button
              onClick={() => setSelectedDateStr(null)}
              aria-label={t('stats.clearFilter')}
              className="min-h-[36px] min-w-[36px] text-xs font-bold text-gray-200 bg-gray-700 pixel-border-sm active:translate-y-px shrink-0"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* Category Share Doughnut Chart + Progress-Bar Ranking */}
      <div className="p-4 bg-gray-700 pixel-border space-y-3">
        <div className="flex justify-between items-center gap-2">
          <h3 className="text-base font-bold text-yellow-400 truncate">{breakdownHeading}</h3>
          {selectedDateStr && (
            <button
              onClick={() => setSelectedDateStr(null)}
              className="text-xs font-bold text-yellow-300 bg-gray-800 px-2.5 py-1.5 pixel-border-sm active:translate-y-px whitespace-nowrap shrink-0"
            >
              ✕ {t('stats.clearFilter')}
            </button>
          )}
        </div>

        {categoryBreakdown.length === 0 ? (
          <div className="text-center text-gray-400 py-8 space-y-2">
            <p>
              {selectedDayInfo
                ? `${selectedDayInfo.fullDateLabel} ${t('stats.noDataOnSelectedDay')}`
                : t('stats.noData')}
            </p>
            {selectedDateStr && (
              <button
                onClick={() => setSelectedDateStr(null)}
                className="text-xs font-bold text-yellow-400 underline hover:text-yellow-300"
              >
                {t('stats.clearFilter')}
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Doughnut Chart with Centered Metric */}
            <div className="bg-gray-800/90 p-3 pixel-border-sm space-y-1">
              <div className="relative w-full h-[200px]">
                <canvas ref={doughnutCanvasRef} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-10">
                  {activeCategoryItem ? (
                    <>
                      <span className="text-xs font-bold text-yellow-300 truncate max-w-full">
                        {activeCategoryItem.icon} {activeCategoryItem.name}
                      </span>
                      <span className="text-lg font-bold text-white tabular-nums">
                        ${activeCategoryItem.amount.toLocaleString()}
                      </span>
                      <span className="text-xs text-gray-300 tabular-nums">
                        {activeCategoryItem.percentageText}% · {activeCategoryItem.txCount}{' '}
                        {t('stats.txUnit')}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-xs text-gray-400 font-bold">
                        {displayType === 'expense'
                          ? t('stats.totalExpense')
                          : t('stats.totalIncome')}
                      </span>
                      <span
                        className={`text-lg font-bold tabular-nums ${
                          displayType === 'expense' ? 'text-red-400' : 'text-green-400'
                        }`}
                      >
                        ${scopedTotalAmount.toLocaleString()}
                      </span>
                      <span className="text-xs text-gray-400 tabular-nums">
                        {t('stats.totalTxCount').replace('{count}', String(scopedTxCount))}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-gray-400 text-center">{t('stats.tapSliceHint')}</p>
            </div>

            {/* Category Ranking List with Color-Synced Pixel Progress Bars */}
            <div className="space-y-2">
              {categoryBreakdown.map((item, index) => {
                const sliceColor = CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
                const isSelected = activeCategoryKey === item.key;
                const fillWidth = Math.max(4, Math.min(100, item.percentage));

                return (
                  <div
                    key={item.key}
                    className={`bg-gray-800/80 pixel-border-sm overflow-hidden ${
                      isSelected ? 'ring-2 ring-yellow-400' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setActiveCategoryKey((prev) => (prev === item.key ? null : item.key))
                      }
                      aria-expanded={isSelected}
                      className="w-full text-left p-2.5 min-h-[56px] space-y-1.5 hover:bg-gray-800 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span
                            className="w-3 h-3 shrink-0 border border-[#1e1e1e]"
                            style={{ backgroundColor: sliceColor }}
                            aria-hidden="true"
                          />
                          <span className="text-xl shrink-0">{item.icon}</span>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-sm text-white truncate">
                              {item.name}
                            </p>
                            <p className="text-xs text-gray-400 tabular-nums">
                              {item.percentageText}% · {item.txCount} {t('stats.txUnit')}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-bold text-sm tabular-nums ${
                              displayType === 'expense' ? 'text-red-400' : 'text-green-400'
                            }`}
                          >
                            ${item.amount.toLocaleString()}
                          </span>
                          <span
                            aria-hidden="true"
                            className="text-gray-400 text-xs w-4 text-center"
                          >
                            {isSelected ? '▾' : '▸'}
                          </span>
                        </div>
                      </div>

                      {/* Color-Synced Horizontal Pixel Share Bar */}
                      <div className="w-full h-2 bg-gray-900 border border-[#1e1e1e]">
                        <div
                          className="h-full"
                          style={{ width: `${fillWidth}%`, backgroundColor: sliceColor }}
                        />
                      </div>
                    </button>

                    {/* Expanded Inline Transactions + Full Page Drilldown */}
                    {isSelected && (
                      <div className="border-t border-gray-700 bg-gray-900/70 p-2.5 space-y-2">
                        <div className="flex justify-between items-center text-xs text-gray-400">
                          <span>{t('stats.tapToEdit')}</span>
                          <button
                            type="button"
                            onClick={() => openCategoryDetailsPage(item)}
                            className="text-yellow-300 font-bold underline hover:text-yellow-200 whitespace-nowrap"
                          >
                            {t('stats.fullPageDetails')} →
                          </button>
                        </div>

                        <div className="divide-y divide-gray-800">
                          {item.transactions.map((tx) => (
                            <button
                              key={tx.id}
                              type="button"
                              onClick={() => openEditTransactionModal(tx as Transaction)}
                              className="w-full text-left py-2 px-1.5 min-h-[44px] flex justify-between items-center gap-2 hover:bg-gray-800/80 transition-colors"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold text-gray-100 truncate">
                                  {tx.notes || t('stats.noNote')}
                                </p>
                                <p className="text-[11px] text-gray-400 tabular-nums truncate">
                                  {normalizeDateStr(tx.date)}
                                  {tx.accountName ? ` · ${tx.accountName}` : ''}
                                  {tx.invoiceNumber ? ` · ${tx.invoiceNumber}` : ''}
                                </p>
                              </div>
                              <span
                                className={`text-sm font-bold tabular-nums shrink-0 ${
                                  displayType === 'expense'
                                    ? 'text-red-400'
                                    : 'text-green-400'
                                }`}
                              >
                                ${tx.amount.toLocaleString()}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
