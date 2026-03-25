import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { Expense } from './entities/expense.entity';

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
}
