import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Project } from './projects.entity';
import { CreateProjectDto } from './dto/create-project.dto';

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectsRepository: Repository<Project>,
  ) {}

  findAll() {
    return this.projectsRepository.find({ order: { id: 'ASC' } });
  }

  create(data: CreateProjectDto) {
    const project = this.projectsRepository.create(data);
    return this.projectsRepository.save(project);
  }
}
