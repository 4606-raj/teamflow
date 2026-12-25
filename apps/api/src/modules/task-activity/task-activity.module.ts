import { Module } from '@nestjs/common';
import { BoardsModule } from '../boards/boards.module';
import { TaskActivityRepository } from './repositories/task-activity.repository';
import { TaskActivityService } from './task-activity.service';

@Module({
	imports: [BoardsModule],
	providers: [TaskActivityService, TaskActivityRepository],
	exports: [TaskActivityService],
})
export class TaskActivityModule {}
