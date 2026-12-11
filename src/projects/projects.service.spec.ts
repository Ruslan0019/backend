import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ProjectsService } from './projects.service';
import { Project } from './projects.entity';

describe('ProjectsService', () => {
  let service: ProjectsService;

  const projectsRepository = {
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: getRepositoryToken(Project), useValue: projectsRepository },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findAll returns projects ordered by id', async () => {
    const projects = [{ id: 1, title: 't', description: 'd' }];
    projectsRepository.find.mockResolvedValue(projects);

    await expect(service.findAll()).resolves.toEqual(projects);
    expect(projectsRepository.find).toHaveBeenCalledWith({
      order: { id: 'ASC' },
    });
  });

  it('create saves a project', async () => {
    const dto = { title: 't', description: 'd' };
    projectsRepository.create.mockReturnValue(dto);
    projectsRepository.save.mockResolvedValue({ id: 1, ...dto });

    await expect(service.create(dto)).resolves.toEqual({ id: 1, ...dto });
  });
});
