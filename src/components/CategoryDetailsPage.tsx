import React, { useMemo } from 'react';
import dayjs from 'dayjs';
import { useApp } from '@/context/AppContext';
import { useI18n } from '@/i18n';
import type { Transaction } from '@/types';
import { normalizeDateStr } from '@/utils/statsUtils';

export const CategoryDetailsPage: React.FC = () => {
  const {
    statsDetailsContext,
    categories,
    transactionsWithDetails,
    setCurrentPage,
    openEditTransactionModal,
  } = useApp();
  const { t, language } = useI18n();

  const categoryInfo = useMemo(() => {
    if (!statsDetailsContext) return { name: '', icon: '📦' };
    if (statsDetailsContext.categoryId === null) {
      return { name: t('categories.uncategorized'), icon: '📦' };
    }
    const cat = categories.find((c) => c.id === statsDetailsContext.categoryId);
    if (!cat) {
      return { name: t('categories.uncategorized'), icon: '📦' };
    }
    return {
      name: cat.isDefault ? t('categories.uncategorized') : cat.name,
      icon: cat.icon || '📦',
    };
  }, [statsDetailsContext, categories, t]);

  const dateRangeLabel = useMemo(() => {
    if (!statsDetailsContext?.startDate || !statsDetailsContext?.endDate) return '';
    const startStr = normalizeDateStr(statsDetailsContext.startDate);
    const endStr = normalizeDateStr(statsDetailsContext.endDate);
    const start = dayjs(startStr);
    const end = dayjs(endStr);

    if (startStr === endStr) {
      return language === 'zh-TW'
        ? `${start.year()}年${start.month() + 1}月${start.date()}日`
        : start.format('MMM D, YYYY');
    }
    return language === 'zh-TW'
      ? `${start.year()}/${start.month() + 1}/${start.date()} - ${end.month() + 1}/${end.date()}`
      : `${start.format('YYYY/M/D')} - ${end.format('M/D')}`;
  }, [statsDetailsContext, language]);

  const transactions = useMemo(() => {
    if (!statsDetailsContext) return [];
    const { categoryId, startDate, endDate, type } = statsDetailsContext;
    const startStr = normalizeDateStr(startDate);
    const endStr = normalizeDateStr(endDate);

    return transactionsWithDetails.filter((tx) => {
      const txDateStr = normalizeDateStr(tx.date);
      const matchesDate = txDateStr >= startStr && txDateStr <= endStr;
      const matchesType = tx.categoryType === type;
      const matchesCategory =
        categoryId === null
          ? tx.categoryId === null || tx.categoryId === undefined
          : tx.categoryId === categoryId;

      return matchesDate && matchesType && matchesCategory;
    });
  }, [statsDetailsContext, transactionsWithDetails]);

  const totalAmount = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.amount, 0),
    [transactions]
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-yellow-400 truncate">
            {categoryInfo.icon} {categoryInfo.name}
          </h1>
          <p className="text-gray-400 text-xs tabular-nums">
            {dateRangeLabel} · {transactions.length} {t('stats.txUnit')} · $
            {totalAmount.toLocaleString()}
          </p>
        </div>
        <button
          onClick={() => setCurrentPage('stats')}
          className="min-h-[44px] px-4 py-2 text-base font-bold transition-transform active:translate-y-px active:translate-x-px pixel-border bg-gray-600 shrink-0 whitespace-nowrap"
        >
          {t('common.back')}
        </button>
      </div>

      <div className="space-y-2 max-h-[75vh] overflow-y-auto">
        {transactions.length === 0 ? (
          <div className="text-center text-gray-400 py-8">{t('search.noResults')}</div>
        ) : (
          transactions.map((tx) => (
            <button
              key={tx.id}
              type="button"
              onClick={() => openEditTransactionModal(tx as Transaction)}
              className="w-full text-left flex justify-between items-center bg-gray-700 p-3 min-h-[56px] pixel-border-sm cursor-pointer hover:bg-gray-600 active:translate-y-px active:translate-x-px transition-transform gap-3"
            >
              <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                <span className="text-xl shrink-0">{tx.categoryIcon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-white truncate">
                    {tx.notes || t('stats.noNote')}
                  </p>
                  <p className="text-xs text-gray-300 tabular-nums truncate">
                    {normalizeDateStr(tx.date)}
                    {tx.accountName ? ` · ${tx.accountName}` : ''}
                    {tx.invoiceNumber ? ` · ${tx.invoiceNumber}` : ''}
                  </p>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p
                  className={`font-bold text-base tabular-nums ${
                    tx.categoryType === 'income' ? 'text-green-400' : 'text-red-400'
                  }`}
                >
                  ${tx.amount.toLocaleString()}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};
