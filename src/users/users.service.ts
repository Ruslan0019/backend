import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './users.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async getUsers() {
    return this.usersRepository.find();
  }
  async createUser(data: Omit<User, 'id'>) {
    const user = this.usersRepository.create(data);
    return this.usersRepository.save(user);
  }
}
