import 'reflect-metadata';
import dataSource from '../../data-source';
import { Category } from '../../categories/entities/category.entity';

const CATEGORY_NAMES = [
  'Food',
  'Transport',
  'Entertainment',
  'Utilities',
  'Health',
  'Other',
] as const;

async function run(): Promise<void> {
  await dataSource.initialize();
  const repo = dataSource.getRepository(Category);
  for (const name of CATEGORY_NAMES) {
    const existing = await repo.findOne({ where: { name } });
    if (!existing) {
      await repo.insert({ name });
    }
  }
  await dataSource.destroy();
}

run().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
