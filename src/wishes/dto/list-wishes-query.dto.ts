import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import type { WishStatus } from '../wish.entity';

export type WishSortField = 'createdAt' | 'priceCents' | 'priority' | 'title';

export class ListWishesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(['wanted', 'bought'])
  status?: WishStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;

  @IsOptional()
  @IsIn(['createdAt', 'priceCents', 'priority', 'title'])
  sort?: WishSortField;

  @IsOptional()
  @IsIn(['asc', 'desc'])
  order?: 'asc' | 'desc';
}
