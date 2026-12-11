import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Skill } from './skill.entity';
import { CreateSkillDto } from './dto/create-skill.dto';

@Injectable()
export class SkillsService {
  constructor(
    @InjectRepository(Skill)
    private readonly skillsRepository: Repository<Skill>,
  ) {}

  findAll() {
    return this.skillsRepository.find({ order: { id: 'ASC' } });
  }

  create(data: CreateSkillDto) {
    const skill = this.skillsRepository.create(data);
    return this.skillsRepository.save(skill);
  }
}
