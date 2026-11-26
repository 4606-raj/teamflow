import { Module } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { TasksRepository } from './repositories/tasks.repository';
import { BoardsModule } from '../boards/boards.module';
import { ProjectRepository } from '../projects/repositories/projects.respository';

@Module({
  imports: [BoardsModule],
  controllers: [TasksController],
  providers: [TasksService, TasksRepository, ProjectRepository],
})
export class TasksModule {}
