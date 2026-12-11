import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { SkillsService } from './skills.service';
import { Skill } from './skill.entity';

describe('SkillsService', () => {
  let service: SkillsService;

  const skillsRepository = {
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SkillsService,
        { provide: getRepositoryToken(Skill), useValue: skillsRepository },
      ],
    }).compile();

    service = module.get<SkillsService>(SkillsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findAll returns skills ordered by id', async () => {
    const skills = [{ id: 1, name: 'TypeScript' }];
    skillsRepository.find.mockResolvedValue(skills);

    await expect(service.findAll()).resolves.toEqual(skills);
    expect(skillsRepository.find).toHaveBeenCalledWith({
      order: { id: 'ASC' },
    });
  });

  it('create saves a skill', async () => {
    const dto = { name: 'TypeScript' };
    skillsRepository.create.mockReturnValue(dto);
    skillsRepository.save.mockResolvedValue({ id: 1, ...dto });

    await expect(service.create(dto)).resolves.toEqual({ id: 1, ...dto });
  });
});
