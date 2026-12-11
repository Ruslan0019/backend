import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateWishDto } from './dto/create-wish.dto';
import { ListWishesQueryDto, WishSortField } from './dto/list-wishes-query.dto';
import { UpdateWishDto } from './dto/update-wish.dto';
import { Wish } from './wish.entity';

const SORT_COLUMNS: Record<WishSortField, string> = {
  createdAt: 'wish.createdAt',
  priceCents: 'wish.priceCents',
  priority: 'wish.priority',
  title: 'wish.title',
};

const escapeLike = (value: string): string =>
  value.replace(/[\\%_]/g, (char) => `\\${char}`);

@Injectable()
export class WishesService {
  constructor(
    @InjectRepository(Wish)
    private readonly wishesRepository: Repository<Wish>,
  ) {}

  async findAll(query: ListWishesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const sort = query.sort ?? 'createdAt';
    const order = (query.order ?? 'desc').toUpperCase() as 'ASC' | 'DESC';

    const qb = this.wishesRepository.createQueryBuilder('wish');

    if (query.status) {
      qb.andWhere('wish.status = :status', { status: query.status });
    }

    const search = query.q?.trim();
    if (search) {
      qb.andWhere("wish.title ILIKE :search ESCAPE '\\'", {
        search: `%${escapeLike(search)}%`,
      });
    }

    if (sort === 'priority') {
      qb.orderBy(SORT_COLUMNS.priority, order, 'NULLS LAST');
    } else {
      qb.orderBy(SORT_COLUMNS[sort], order);
    }
    qb.addOrderBy('wish.id', 'DESC');

    qb.skip((page - 1) * limit).take(limit);

    const [items, total] = await qb.getManyAndCount();

    return { items, total, page, limit };
  }

  async findOne(id: number) {
    const wish = await this.wishesRepository.findOne({ where: { id } });

    if (!wish) {
      throw new NotFoundException(`Wish with id ${id} not found`);
    }

    return wish;
  }

  create(data: CreateWishDto) {
    const wish = this.wishesRepository.create(data);
    return this.wishesRepository.save(wish);
  }

  async update(id: number, data: UpdateWishDto) {
    const wish = await this.findOne(id);
    this.wishesRepository.merge(wish, data);

    return this.wishesRepository.save(wish);
  }

  async remove(id: number) {
    const result = await this.wishesRepository.delete({ id });

    if (!result.affected) {
      throw new NotFoundException(`Wish with id ${id} not found`);
    }
  }
}
