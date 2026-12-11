import { Test, TestingModule } from '@nestjs/testing';
import { UpdateWishDto } from './dto/update-wish.dto';
import { WishesController } from './wishes.controller';
import { WishesService } from './wishes.service';

describe('WishesController', () => {
  let controller: WishesController;

  const wishesService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WishesController],
      providers: [{ provide: WishesService, useValue: wishesService }],
    }).compile();

    controller = module.get<WishesController>(WishesController);
  });

  it('delegates findAll', async () => {
    const query = { page: 2, limit: 12, status: 'wanted' as const };
    wishesService.findAll.mockResolvedValue({ items: [], total: 0 });

    await expect(controller.findAll(query)).resolves.toEqual({
      items: [],
      total: 0,
    });
    expect(wishesService.findAll).toHaveBeenCalledWith(query);
  });

  it('delegates findOne', async () => {
    const wish = { id: 1 };
    wishesService.findOne.mockResolvedValue(wish);

    await expect(controller.findOne(1)).resolves.toBe(wish);
    expect(wishesService.findOne).toHaveBeenCalledWith(1);
  });

  it('delegates create', async () => {
    const dto = { title: 'Платье' };
    const wish = { id: 1, ...dto };
    wishesService.create.mockResolvedValue(wish);

    await expect(controller.create(dto)).resolves.toBe(wish);
    expect(wishesService.create).toHaveBeenCalledWith(dto);
  });

  it('delegates update', async () => {
    const dto: UpdateWishDto = { status: 'bought' };
    const wish = { id: 1, status: 'bought' };
    wishesService.update.mockResolvedValue(wish);

    await expect(controller.update(1, dto)).resolves.toBe(wish);
    expect(wishesService.update).toHaveBeenCalledWith(1, dto);
  });

  it('delegates remove', async () => {
    wishesService.remove.mockResolvedValue(undefined);

    await expect(controller.remove(1)).resolves.toBeUndefined();
    expect(wishesService.remove).toHaveBeenCalledWith(1);
  });
});
