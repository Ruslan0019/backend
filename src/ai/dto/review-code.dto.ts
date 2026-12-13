import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ReviewCodeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(20000)
  code: string;
}
