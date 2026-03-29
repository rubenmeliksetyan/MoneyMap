import { ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { GlobalExceptionFilter } from '../src/common/filters/global-exception.filter';
import { validationPipeOptions } from '../src/common/validation/validation-pipe.options';
import { AuthModule } from '../src/auth/auth.module';
import { CategoriesModule } from '../src/categories/categories.module';
import { Category } from '../src/categories/entities/category.entity';
import { Expense } from '../src/expenses/entities/expense.entity';
import { ExpensesModule } from '../src/expenses/expenses.module';
import { User } from '../src/users/entities/user.entity';
import { UsersModule } from '../src/users/users.module';

export async function createTestApp(): Promise<{
  app: import('@nestjs/common').INestApplication;
  module: TestingModule;
}> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        envFilePath: ['.env.test', '.env'],
      }),
      TypeOrmModule.forRootAsync({
        imports: [ConfigModule],
        inject: [ConfigService],
        useFactory: (config: ConfigService) => ({
          type: 'postgres' as const,
          host: config.get<string>('DATABASE_HOST', 'localhost'),
          port: parseInt(String(config.get('DATABASE_PORT', 5432)), 10),
          username: config.get<string>('DATABASE_USER'),
          password: config.get<string>('DATABASE_PASSWORD'),
          database: config.get<string>('DATABASE_NAME'),
          entities: [User, Category, Expense],
          synchronize: true,
          dropSchema: true,
        }),
      }),
      UsersModule,
      AuthModule,
      CategoriesModule,
      ExpensesModule,
    ],
  }).compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalFilters(new GlobalExceptionFilter());
  app.enableCors({ origin: true, credentials: true });
  app.useGlobalPipes(new ValidationPipe(validationPipeOptions));
  await app.init();
  return { app, module: moduleFixture };
}

export async function seedCategories(dataSource: DataSource): Promise<void> {
  const repo = dataSource.getRepository(Category);
  const names = [
    'Food',
    'Transport',
    'Entertainment',
    'Utilities',
    'Health',
    'Other',
  ];
  for (const name of names) {
    await repo.insert({ name });
  }
}

export async function resetDatabase(dataSource: DataSource): Promise<void> {
  await dataSource.query(
    'TRUNCATE TABLE "expenses", "users", "categories" RESTART IDENTITY CASCADE',
  );
  await seedCategories(dataSource);
}
