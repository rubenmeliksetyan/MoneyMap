'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ApiError,
  categoriesRequest,
  deleteExpenseRequest,
  expenseSummaryRequest,
  expensesListRequest,
} from '@/lib/api';
import { clearSession } from '@/lib/auth-storage';

const defaultLimit = 10;

export default function DashboardPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [categoryId, setCategoryId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'amount'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesRequest,
  });

  const listParams = useMemo(
    () => ({
      categoryId: categoryId || undefined,
      from: from || undefined,
      to: to || undefined,
      sortBy,
      sortOrder,
      page,
      limit: defaultLimit,
    }),
    [categoryId, from, to, sortBy, sortOrder, page],
  );

  const expensesQuery = useQuery({
    queryKey: ['expenses', listParams],
    queryFn: () => expensesListRequest(listParams),
  });

  const summaryEnabled = Boolean(from && to);
  const summaryQuery = useQuery({
    queryKey: ['expense-summary', from, to, categoryId],
    queryFn: () =>
      expenseSummaryRequest({
        from,
        to,
        categoryId: categoryId || undefined,
      }),
    enabled: summaryEnabled,
  });

  const categoryNameById = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of categoriesQuery.data ?? []) {
      m.set(c.id, c.name);
    }
    return m;
  }, [categoriesQuery.data]);

  const deleteMutation = useMutation({
    mutationFn: deleteExpenseRequest,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['expense-summary'] });
    },
  });

  const logout = () => {
    clearSession();
    router.push('/login');
    router.refresh();
  };

  const applyFilters = () => {
    setPage(1);
    void queryClient.invalidateQueries({ queryKey: ['expenses'] });
    void queryClient.invalidateQueries({ queryKey: ['expense-summary'] });
  };

  const listError =
    expensesQuery.error instanceof ApiError
      ? expensesQuery.error.message
      : expensesQuery.error
        ? 'Failed to load expenses'
        : null;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4">
          <h1 className="text-lg font-semibold text-zinc-900">MoneyMap</h1>
          <div className="flex items-center gap-3">
            <Link
              href="/expenses/new"
              className="rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              New expense
            </Link>
            <button
              type="button"
              onClick={logout}
              className="text-sm text-zinc-600 hover:text-zinc-900"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-medium text-zinc-700">Filters</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1 text-xs text-zinc-600">
              Category
              <select
                className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm text-zinc-900"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                <option value="">All</option>
                {(categoriesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600">
              From
              <input
                type="date"
                className="rounded-lg border border-zinc-300 px-2 py-2 text-sm"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600">
              To
              <input
                type="date"
                className="rounded-lg border border-zinc-300 px-2 py-2 text-sm"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600">
              Sort by
              <select
                className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value as 'date' | 'amount')
                }
              >
                <option value="date">Date</option>
                <option value="amount">Amount</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-zinc-600">
              Order
              <select
                className="rounded-lg border border-zinc-300 bg-white px-2 py-2 text-sm"
                value={sortOrder}
                onChange={(e) =>
                  setSortOrder(e.target.value as 'asc' | 'desc')
                }
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </label>
          </div>
          <button
            type="button"
            onClick={applyFilters}
            className="mt-4 rounded-lg border border-zinc-300 bg-zinc-50 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Apply filters
          </button>
          {categoriesQuery.isError && (
            <p className="mt-2 text-sm text-red-600">Could not load categories.</p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-medium text-zinc-700">Total (range)</h2>
          {!summaryEnabled && (
            <p className="mt-2 text-sm text-zinc-500">
              Select <strong>From</strong> and <strong>To</strong> dates to see
              the total for the current filters.
            </p>
          )}
          {summaryEnabled && summaryQuery.isLoading && (
            <p className="mt-2 text-sm text-zinc-500">Calculating…</p>
          )}
          {summaryEnabled && summaryQuery.isError && (
            <p className="mt-2 text-sm text-red-600">Could not load total.</p>
          )}
          {summaryEnabled && summaryQuery.data && (
            <p className="mt-2 text-2xl font-semibold text-zinc-900">
              ${summaryQuery.data.total}
            </p>
          )}
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
            <h2 className="text-sm font-medium text-zinc-700">Expenses</h2>
            {expensesQuery.isFetching && (
              <span className="text-xs text-zinc-500">Updating…</span>
            )}
          </div>
          {listError && (
            <p className="p-4 text-sm text-red-600" role="alert">
              {listError}
            </p>
          )}
          {!expensesQuery.isLoading &&
            !listError &&
            expensesQuery.data?.items.length === 0 && (
              <p className="p-6 text-sm text-zinc-500">
                No expenses match these filters.
              </p>
            )}
          {expensesQuery.isLoading && (
            <p className="p-6 text-sm text-zinc-500">Loading expenses…</p>
          )}
          {!expensesQuery.isLoading &&
            expensesQuery.data &&
            expensesQuery.data.items.length > 0 && (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-xs uppercase text-zinc-500">
                    <tr>
                      <th className="px-4 py-2">Date</th>
                      <th className="px-4 py-2">Category</th>
                      <th className="px-4 py-2">Amount</th>
                      <th className="px-4 py-2">Note</th>
                      <th className="px-4 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expensesQuery.data.items.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-zinc-100 text-zinc-800"
                      >
                        <td className="px-4 py-2 whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="px-4 py-2">
                          {categoryNameById.get(row.categoryId) ?? '—'}
                        </td>
                        <td className="px-4 py-2 font-medium">
                          ${row.amount}
                        </td>
                        <td className="px-4 py-2 max-w-xs truncate">
                          {row.note ?? '—'}
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          <Link
                            href={`/expenses/${row.id}/edit`}
                            className="text-blue-600 hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            disabled={deleteMutation.isPending}
                            onClick={() => deleteMutation.mutate(row.id)}
                            className="ml-3 text-red-600 hover:underline disabled:opacity-50"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          {expensesQuery.data && expensesQuery.data.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-zinc-100 px-4 py-3 text-sm">
              <span className="text-zinc-600">
                Page {expensesQuery.data.page} of{' '}
                {expensesQuery.data.totalPages} ({expensesQuery.data.total}{' '}
                total)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded border border-zinc-300 px-3 py-1 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= expensesQuery.data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded border border-zinc-300 px-3 py-1 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
