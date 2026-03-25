import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ExpenseSortField } from '../common/enums/expense-sort-field.enum';
import { SortOrder } from '../common/enums/sort-order.enum';
import { Category } from '../categories/entities/category.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ExpenseSummaryQueryDto } from './dto/expense-summary-query.dto';
import { ListExpensesQueryDto } from './dto/list-expenses-query.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { Expense } from './entities/expense.entity';

export type PaginatedExpenses = {
  items: Expense[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

@Injectable()
export class ExpensesService {
  constructor(
    @InjectRepository(Expense)
    private readonly expensesRepository: Repository<Expense>,
    @InjectRepository(Category)
    private readonly categoriesRepository: Repository<Category>,
  ) {}

  async create(userId: string, dto: CreateExpenseDto): Promise<Expense> {
    const category = await this.categoriesRepository.findOne({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    const amount = dto.amount.toFixed(2);
    const expense = this.expensesRepository.create({
      userId,
      categoryId: dto.categoryId,
      amount,
      date: dto.date.slice(0, 10),
      note: dto.note ?? null,
    });
    return this.expensesRepository.save(expense);
  }

  async findAllForUser(
    userId: string,
    query: ListExpensesQueryDto,
  ): Promise<PaginatedExpenses> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sortBy = query.sortBy ?? ExpenseSortField.Date;
    const sortOrder = query.sortOrder ?? SortOrder.Desc;

    const fromDate = query.from?.slice(0, 10);
    const toDate = query.to?.slice(0, 10);
    if (fromDate && toDate && fromDate > toDate) {
      throw new BadRequestException(
        'Invalid date range: from must be before or equal to to',
      );
    }

    const qb = this.expensesRepository
      .createQueryBuilder('e')
      .where('e.userId = :userId', { userId });

    if (query.categoryId) {
      qb.andWhere('e.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }
    if (fromDate) {
      qb.andWhere('e.date >= :fromDate', { fromDate });
    }
    if (toDate) {
      qb.andWhere('e.date <= :toDate', { toDate });
    }

    const sortColumn =
      sortBy === ExpenseSortField.Amount ? 'e.amount' : 'e.date';
    const order = sortOrder === SortOrder.Asc ? 'ASC' : 'DESC';
    qb.orderBy(sortColumn, order);

    const skip = (page - 1) * limit;
    const [items, total] = await qb.skip(skip).take(limit).getManyAndCount();
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return { items, total, page, limit, totalPages };
  }

  async findOneForUser(userId: string, id: string): Promise<Expense> {
    const expense = await this.expensesRepository.findOne({
      where: { id, userId },
    });
    if (!expense) {
      throw new NotFoundException('Expense not found');
    }
    return expense;
  }

  async updateForUser(
    userId: string,
    id: string,
    dto: UpdateExpenseDto,
  ): Promise<Expense> {
    const expense = await this.findOneForUser(userId, id);
    if (dto.categoryId !== undefined) {
      const category = await this.categoriesRepository.findOne({
        where: { id: dto.categoryId },
      });
      if (!category) {
        throw new NotFoundException('Category not found');
      }
      expense.categoryId = dto.categoryId;
    }
    if (dto.amount !== undefined) {
      expense.amount = dto.amount.toFixed(2);
    }
    if (dto.date !== undefined) {
      expense.date = dto.date.slice(0, 10);
    }
    if (dto.note !== undefined) {
      expense.note = dto.note;
    }
    return this.expensesRepository.save(expense);
  }

  async removeForUser(userId: string, id: string): Promise<void> {
    const result = await this.expensesRepository.delete({ id, userId });
    if (result.affected === 0) {
      throw new NotFoundException('Expense not found');
    }
  }

  async getTotalForUser(
    userId: string,
    query: ExpenseSummaryQueryDto,
  ): Promise<{ total: string }> {
    const fromDate = query.from.slice(0, 10);
    const toDate = query.to.slice(0, 10);
    if (fromDate > toDate) {
      throw new BadRequestException(
        'Invalid date range: from must be before or equal to to',
      );
    }

    const qb = this.expensesRepository
      .createQueryBuilder('e')
      .select('COALESCE(SUM(e.amount::numeric), 0)', 'total')
      .where('e.userId = :userId', { userId })
      .andWhere('e.date >= :fromDate', { fromDate })
      .andWhere('e.date <= :toDate', { toDate });

    if (query.categoryId) {
      qb.andWhere('e.categoryId = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    const raw = await qb.getRawOne<{ total: string }>();
    const n = Number(raw?.total ?? 0);
    return { total: n.toFixed(2) };
  }
}
