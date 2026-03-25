'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, categoriesRequest, createExpenseRequest } from '@/lib/api';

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

export default function NewExpensePage() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: categoriesRequest,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: new Date().toISOString().slice(0, 10),
    },
  });

  const onSubmit = async (values: FormOutput) => {
    setFormError(null);
    try {
      await createExpenseRequest({
        categoryId: values.categoryId,
        amount: values.amount,
        date: values.date,
        note: values.note || undefined,
      });
      router.push('/dashboard');
      router.refresh();
    } catch (e) {
      if (e instanceof ApiError) {
        setFormError(e.message);
      } else {
        setFormError('Could not create expense');
      }
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-8">
      <div className="mx-auto max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold text-zinc-900">New expense</h1>
          <Link
            href="/dashboard"
            className="text-sm text-blue-600 hover:underline"
          >
            Back
          </Link>
        </div>
        {categoriesQuery.isLoading && (
          <p className="mt-4 text-sm text-zinc-500">Loading categories…</p>
        )}
        {categoriesQuery.isError && (
          <p className="mt-4 text-sm text-red-600">Could not load categories.</p>
        )}
        <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label className="block text-sm font-medium text-zinc-700">
              Category
            </label>
            <select
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              {...register('categoryId')}
              disabled={!categoriesQuery.data?.length}
            >
              <option value="">Select…</option>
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
          <button
            type="submit"
            disabled={isSubmitting || categoriesQuery.isLoading}
            className="w-full rounded-lg bg-zinc-900 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Saving…' : 'Save expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
