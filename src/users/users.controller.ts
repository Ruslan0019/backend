import { Body, Controller, Get, Post } from '@nestjs/common';
import { UsersService } from './users.service';
import { User } from './users.entity';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}
  @Get()
  async findAll() {
    return this.usersService.getUsers();
  }
  @Post()
  async create(@Body() body: Omit<User, 'id'>) {
    return this.usersService.createUser(body);
  }
}
