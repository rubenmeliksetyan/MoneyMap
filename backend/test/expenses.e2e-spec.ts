import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { Category } from '../src/categories/entities/category.entity';
import {
  createTestApp,
  resetDatabase,
} from './test-app.factory';

describe('Expenses (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const { app: nestApp } = await createTestApp();
    app = nestApp;
    dataSource = app.get(DataSource);
    await resetDatabase(dataSource);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(dataSource);
  });

  async function registerAndToken(
    email: string,
    password = 'password12',
  ): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);
    return res.body.accessToken as string;
  }

  async function foodCategoryId(): Promise<string> {
    const row = await dataSource.getRepository(Category).findOne({
      where: { name: 'Food' },
    });
    if (!row) throw new Error('Food category missing');
    return row.id;
  }

  it('creates an expense scoped to user', async () => {
    const token = await registerAndToken('u1@example.com');
    const catId = await foodCategoryId();
    const res = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categoryId: catId,
        amount: 12.5,
        date: '2025-01-15',
        note: 'lunch',
      })
      .expect(201);
    expect(res.body.amount).toBe('12.50');
    expect(res.body.userId).toBeDefined();
  });

  it('lists only current user expenses', async () => {
    const t1 = await registerAndToken('a@example.com');
    const t2 = await registerAndToken('b@example.com');
    const catId = await foodCategoryId();
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${t1}`)
      .send({ categoryId: catId, amount: 10, date: '2025-02-01' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${t2}`)
      .send({ categoryId: catId, amount: 20, date: '2025-02-02' })
      .expect(201);
    const list = await request(app.getHttpServer())
      .get('/expenses')
      .set('Authorization', `Bearer ${t1}`)
      .expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items).toHaveLength(1);
    expect(Number(list.body.items[0].amount)).toBe(10);
  });

  it('filters by category and date range at database level', async () => {
    const token = await registerAndToken('f@example.com');
    const food = await foodCategoryId();
    const transport = await dataSource.getRepository(Category).findOneOrFail({
      where: { name: 'Transport' },
    });
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: food, amount: 5, date: '2025-03-10' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: transport.id, amount: 7, date: '2025-03-20' })
      .expect(201);
    const byCat = await request(app.getHttpServer())
      .get('/expenses')
      .query({ categoryId: food })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(byCat.body.total).toBe(1);
    const byDate = await request(app.getHttpServer())
      .get('/expenses')
      .query({ from: '2025-03-01', to: '2025-03-15' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(byDate.body.total).toBe(1);
    expect(byDate.body.items[0].categoryId).toBe(food);
  });

  it('sorts by amount and paginates', async () => {
    const token = await registerAndToken('p@example.com');
    const catId = await foodCategoryId();
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: catId, amount: 1, date: '2025-04-01' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: catId, amount: 99, date: '2025-04-02' })
      .expect(201);
    const asc = await request(app.getHttpServer())
      .get('/expenses')
      .query({
        sortBy: 'amount',
        sortOrder: 'asc',
        limit: 1,
        page: 1,
      })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(asc.body.items).toHaveLength(1);
    expect(Number(asc.body.items[0].amount)).toBe(1);
    expect(asc.body.totalPages).toBe(2);
    const page2 = await request(app.getHttpServer())
      .get('/expenses')
      .query({
        sortBy: 'amount',
        sortOrder: 'asc',
        limit: 1,
        page: 2,
      })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(Number(page2.body.items[0].amount)).toBe(99);
  });

  it('returns 404 for another users expense', async () => {
    const t1 = await registerAndToken('o1@example.com');
    const t2 = await registerAndToken('o2@example.com');
    const catId = await foodCategoryId();
    const created = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${t1}`)
      .send({ categoryId: catId, amount: 3, date: '2025-05-01' })
      .expect(201);
    await request(app.getHttpServer())
      .get(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${t2}`)
      .expect(404);
    await request(app.getHttpServer())
      .patch(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${t2}`)
      .send({ amount: 99 })
      .expect(404);
    await request(app.getHttpServer())
      .delete(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${t2}`)
      .expect(404);
  });

  it('updates and deletes own expense', async () => {
    const token = await registerAndToken('e@example.com');
    const catId = await foodCategoryId();
    const created = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: catId, amount: 4, date: '2025-06-01' })
      .expect(201);
    await request(app.getHttpServer())
      .patch(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 8 })
      .expect(200);
    await request(app.getHttpServer())
      .delete(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);
    await request(app.getHttpServer())
      .get(`/expenses/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
  });

  it('returns summary total for range and optional category', async () => {
    const token = await registerAndToken('s@example.com');
    const food = await foodCategoryId();
    const transport = await dataSource.getRepository(Category).findOneOrFail({
      where: { name: 'Transport' },
    });
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: food, amount: 10, date: '2025-07-01' })
      .expect(201);
    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: transport.id, amount: 5, date: '2025-07-02' })
      .expect(201);
    const all = await request(app.getHttpServer())
      .get('/expenses/summary/total')
      .query({ from: '2025-07-01', to: '2025-07-31' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(all.body.total).toBe('15.00');
    const foodOnly = await request(app.getHttpServer())
      .get('/expenses/summary/total')
      .query({ from: '2025-07-01', to: '2025-07-31', categoryId: food })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(foodOnly.body.total).toBe('10.00');
  });

  it('returns empty list and zero-page metadata when no expenses', async () => {
    const token = await registerAndToken('empty@example.com');
    const res = await request(app.getHttpServer())
      .get('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(0);
    expect(res.body.totalPages).toBe(0);
  });
});
