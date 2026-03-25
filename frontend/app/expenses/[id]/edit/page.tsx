'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  ApiError,
  categoriesRequest,
  deleteExpenseRequest,
  getExpenseRequest,
  updateExpenseRequest,
} from '@/lib/api';

const schema = z.object({
  categoryId: z.string().uuid(),
  amount: z
    .string()
    .min(1, 'Amount is required')
    .transform((v) => Number(v))
    .refine((v) => !Number.isNaN(v) && v > 0, 'Enter a positive amount'),
  date: z.string().min(1),
  note: z.string().max(2000).optional(),
});

type FormInput = z.input<typeof schema>;
type FormOutput = z.output<typeof schema>;

export default function EditExpensePage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const expenseQuery = useQuery({
    queryKey: ['expense', id],
    queryFn: () => getExpenseRequest(id),
    enabled: Boolean(id),
  });

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesRequest,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (expenseQuery.data) {
      reset({
        categoryId: expenseQuery.data.categoryId,
        amount: String(expenseQuery.data.amount),
        date: expenseQuery.data.date,
        note: expenseQuery.data.note ?? '',
      });
    }
  }, [expenseQuery.data, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: FormOutput) =>
      updateExpenseRequest(id, {
        categoryId: values.categoryId,
        amount: values.amount,
        date: values.date,
        note: values.note && values.note.length > 0 ? values.note : null,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['expense', id] });
      void queryClient.invalidateQueries({ queryKey: ['expense-summary'] });
      router.push('/dashboard');
      router.refresh();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteExpenseRequest(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['expenses'] });
      void queryClient.invalidateQueries({ queryKey: ['expense-summary'] });
      router.push('/dashboard');
      router.refresh();
    },
  });

  const onSubmit = async (values: FormOutput) => {
    setFormError(null);
    try {
      await updateMutation.mutateAsync(values);
    } catch (e) {
      if (e instanceof ApiError) {
        setFormError(e.message);
      } else {
        setFormError('Could not update expense');
      }
    }
  };

  const onDelete = async () => {
    if (!window.confirm('Delete this expense?')) return;
    setFormError(null);
    try {
      await deleteMutation.mutateAsync();
    } catch (e) {
      if (e instanceof ApiError) {
        setFormError(e.message);
      } else {
        setFormError('Could not delete expense');
      }
    }
  };

  if (expenseQuery.isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 px-4 py-8 text-sm text-zinc-500">
        Loading expense…
      </div>
    );
  }

  if (expenseQuery.isError) {
    return (
      <div className="min-h-screen bg-zinc-50 px-4 py-8">
        <p className="text-sm text-red-600">
          {expenseQuery.error instanceof ApiError
            ? expenseQuery.error.message
            : 'Expense not found.'}
        </p>
        <Link href="/dashboard" className="mt-4 inline-block text-blue-600">
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-8">
      <div className="mx-auto max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold text-zinc-900">Edit expense</h1>
          <Link
            href="/dashboard"
            className="text-sm text-blue-600 hover:underline"
          >
            Back
          </Link>
        </div>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Category
            </label>
            <select
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              {...register('categoryId')}
            >
              {(categoriesQuery.data ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1 text-sm text-red-600">
                {errors.categoryId.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Amount
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              {...register('amount')}
            />
            {errors.amount && (
              <p className="mt-1 text-sm text-red-600">
                {errors.amount.message}
              </p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Date
            </label>
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              {...register('date')}
            />
            {errors.date && (
              <p className="mt-1 text-sm text-red-600">{errors.date.message}</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Note (optional)
            </label>
            <textarea
              rows={3}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              {...register('note')}
            />
            {errors.note && (
              <p className="mt-1 text-sm text-red-600">{errors.note.message}</p>
            )}
          </div>
          {formError && (
            <p className="text-sm text-red-600" role="alert">
              {formError}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <button
              type="submit"
              disabled={
                isSubmitting || updateMutation.isPending || deleteMutation.isPending
              }
              className="flex-1 rounded-lg bg-zinc-900 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updateMutation.isPending ? 'Saving…' : 'Save changes'}
            </button>
            <button
              type="button"
              onClick={onDelete}
              disabled={
                deleteMutation.isPending || updateMutation.isPending
              }
              className="rounded-lg border border-red-200 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4"
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
