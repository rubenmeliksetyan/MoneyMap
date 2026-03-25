import { readStoredToken } from './auth-storage';

export function getApiBase(): string {
  const base = process.env.NEXT_PUBLIC_API_URL;
  if (!base) {
    throw new Error('NEXT_PUBLIC_API_URL is not set');
  }
  return base.replace(/\/$/, '');
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body?: unknown,
  ) {
    super(message);
  }
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { token?: string | null },
): Promise<T> {
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(init?.headers);
  const hasBody = init?.body !== undefined && init?.body !== null;
  if (hasBody && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token =
    init?.token !== undefined
      ? init.token
      : typeof window !== 'undefined'
        ? readStoredToken()
        : null;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let data: unknown;
  if (text) {
    try {
      data = JSON.parse(text) as unknown;
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    let message = res.statusText;
    if (typeof data === 'object' && data !== null && 'message' in data) {
      const m = (data as { message: unknown }).message;
      message = Array.isArray(m) ? m.join(', ') : String(m);
    }
    throw new ApiError(res.status, message, data);
  }
  return data as T;
}

export async function loginRequest(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: { id: string; email: string } }> {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    token: null,
  });
}

export async function registerRequest(
  email: string,
  password: string,
): Promise<{ accessToken: string; user: { id: string; email: string } }> {
  return apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
    token: null,
  });
}

export async function meRequest(): Promise<{ id: string; email: string }> {
  return apiRequest('/auth/me');
}

export type Category = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export async function categoriesRequest(): Promise<Category[]> {
  return apiRequest('/categories');
}

export type Expense = {
  id: string;
  userId: string;
  categoryId: string;
  amount: string;
  date: string;
  note: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PaginatedExpenses = {
  items: Expense[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

export type ExpenseSortBy = 'date' | 'amount';
export type SortOrder = 'asc' | 'desc';

export async function expensesListRequest(params: {
  categoryId?: string;
  from?: string;
  to?: string;
  sortBy?: ExpenseSortBy;
  sortOrder?: SortOrder;
  page?: number;
  limit?: number;
}): Promise<PaginatedExpenses> {
  const sp = new URLSearchParams();
  if (params.categoryId) sp.set('categoryId', params.categoryId);
  if (params.from) sp.set('from', params.from);
  if (params.to) sp.set('to', params.to);
  if (params.sortBy) sp.set('sortBy', params.sortBy);
  if (params.sortOrder) sp.set('sortOrder', params.sortOrder);
  if (params.page) sp.set('page', String(params.page));
  if (params.limit) sp.set('limit', String(params.limit));
  const q = sp.toString();
  return apiRequest(`/expenses${q ? `?${q}` : ''}`);
}

export async function expenseSummaryRequest(params: {
  from: string;
  to: string;
  categoryId?: string;
}): Promise<{ total: string }> {
  const sp = new URLSearchParams({
    from: params.from,
    to: params.to,
  });
  if (params.categoryId) sp.set('categoryId', params.categoryId);
  return apiRequest(`/expenses/summary/total?${sp.toString()}`);
}

export async function createExpenseRequest(body: {
  categoryId: string;
  amount: number;
  date: string;
  note?: string;
}): Promise<Expense> {
  return apiRequest('/expenses', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getExpenseRequest(id: string): Promise<Expense> {
  return apiRequest(`/expenses/${id}`);
}

export async function updateExpenseRequest(
  id: string,
  body: Partial<{
    categoryId: string;
    amount: number;
    date: string;
    note: string | null;
  }>,
): Promise<Expense> {
  return apiRequest(`/expenses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export async function deleteExpenseRequest(id: string): Promise<void> {
  await apiRequest<unknown>(`/expenses/${id}`, { method: 'DELETE' });
}
