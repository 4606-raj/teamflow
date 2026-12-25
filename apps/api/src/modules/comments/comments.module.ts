import { Module } from '@nestjs/common';
import { CommentsController } from './comments.controller';
import { CommentsService } from './comments.service';
import { BoardsModule } from '../boards/boards.module';
import { TaskActivityModule } from '../task-activity/task-activity.module';
import { CommentsRepository } from './repositories/comments.repository';

@Module({
  imports: [BoardsModule, TaskActivityModule],
  controllers: [CommentsController],
  providers: [CommentsService, CommentsRepository],
})
export class CommentsModule {}
