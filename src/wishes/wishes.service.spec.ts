import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Wish } from './wish.entity';
import { WishesService } from './wishes.service';

describe('WishesService', () => {
  let service: WishesService;

  const queryBuilder = {
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn(),
  };

  const wishesRepository = {
    createQueryBuilder: jest.fn(() => queryBuilder),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    merge: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WishesService,
        { provide: getRepositoryToken(Wish), useValue: wishesRepository },
      ],
    }).compile();

    service = module.get<WishesService>(WishesService);
  });

  describe('findAll', () => {
    it('returns paginated wishes with default sort', async () => {
      const wishes = [{ id: 1 }] as Wish[];
      queryBuilder.getManyAndCount.mockResolvedValue([wishes, 1]);

      await expect(service.findAll({})).resolves.toEqual({
        items: wishes,
        total: 1,
        page: 1,
        limit: 20,
      });

      expect(queryBuilder.andWhere).not.toHaveBeenCalled();
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'wish.createdAt',
        'DESC',
      );
      expect(queryBuilder.addOrderBy).toHaveBeenCalledWith('wish.id', 'DESC');
      expect(queryBuilder.skip).toHaveBeenCalledWith(0);
      expect(queryBuilder.take).toHaveBeenCalledWith(20);
    });

    it('applies status filter, escaped search and pagination', async () => {
      queryBuilder.getManyAndCount.mockResolvedValue([[], 0]);

      await service.findAll({
        page: 2,
        limit: 5,
        status: 'wanted',
        q: ' 50% ',
        sort: 'priority',
        order: 'asc',
      });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'wish.status = :status',
        { status: 'wanted' },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        "wish.title ILIKE :search ESCAPE '\\'",
        { search: '%50\\%%' },
      );
      expect(queryBuilder.orderBy).toHaveBeenCalledWith(
        'wish.priority',
        'ASC',
        'NULLS LAST',
      );
      expect(queryBuilder.skip).toHaveBeenCalledWith(5);
      expect(queryBuilder.take).toHaveBeenCalledWith(5);
    });
  });

  describe('findOne', () => {
    it('returns the wish', async () => {
      const wish = { id: 7 } as Wish;
      wishesRepository.findOne.mockResolvedValue(wish);

      await expect(service.findOne(7)).resolves.toBe(wish);
      expect(wishesRepository.findOne).toHaveBeenCalledWith({
        where: { id: 7 },
      });
    });

    it('throws when the wish does not exist', async () => {
      wishesRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(7)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('create', () => {
    it('saves a new wish', async () => {
      const dto = { title: 'Платье', priceCents: 199900 };
      const wish = { id: 1, ...dto } as Wish;
      wishesRepository.create.mockReturnValue(wish);
      wishesRepository.save.mockResolvedValue(wish);

      await expect(service.create(dto)).resolves.toBe(wish);
      expect(wishesRepository.create).toHaveBeenCalledWith(dto);
      expect(wishesRepository.save).toHaveBeenCalledWith(wish);
    });
  });

  describe('update', () => {
    it('merges changes and saves', async () => {
      const wish = { id: 1, status: 'wanted' } as Wish;
      const dto = { status: 'bought' as const };
      wishesRepository.findOne.mockResolvedValue(wish);
      wishesRepository.merge.mockImplementation(
        (target: Wish, source: Partial<Wish>): Wish =>
          Object.assign(target, source),
      );
      wishesRepository.save.mockImplementation((value: Wish) =>
        Promise.resolve(value),
      );

      await expect(service.update(1, dto)).resolves.toEqual({
        id: 1,
        status: 'bought',
      });
      expect(wishesRepository.merge).toHaveBeenCalledWith(wish, dto);
      expect(wishesRepository.save).toHaveBeenCalledWith(wish);
    });

    it('throws when the wish does not exist', async () => {
      wishesRepository.findOne.mockResolvedValue(null);

      await expect(service.update(1, { note: null })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(wishesRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes the wish', async () => {
      wishesRepository.delete.mockResolvedValue({ affected: 1, raw: [] });

      await expect(service.remove(1)).resolves.toBeUndefined();
      expect(wishesRepository.delete).toHaveBeenCalledWith({ id: 1 });
    });

    it('throws when nothing was deleted', async () => {
      wishesRepository.delete.mockResolvedValue({ affected: 0, raw: [] });

      await expect(service.remove(1)).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
