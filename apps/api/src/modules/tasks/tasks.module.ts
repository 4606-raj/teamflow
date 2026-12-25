import { Module } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { TasksController } from './tasks.controller';
import { TasksRepository } from './repositories/tasks.repository';
import { BoardsModule } from '../boards/boards.module';
import { TaskActivityModule } from '../task-activity/task-activity.module';
import { ProjectRepository } from '../projects/repositories/projects.respository';

@Module({
  imports: [BoardsModule, TaskActivityModule],
  controllers: [TasksController],
  providers: [TasksService, TasksRepository, ProjectRepository],
})
export class TasksModule {}
