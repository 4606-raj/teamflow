import { taskActivityEventSchema, type TaskActivityItem } from '@teamflow/types';
import type { TaskActivityRow } from '../types/task-activity.types';

export class TaskActivityMapper {
  // Returns null for a row whose code or metadata is not understood (an old or removed
  // action), so one bad row cannot break the whole timeline.
  static toItem(row: TaskActivityRow): TaskActivityItem | null {
    const event = taskActivityEventSchema.safeParse({
      action: row.action,
      metadata: row.metadata,
    });

    if (!event.success) {
      return null;
    }

    return {
      ...event.data,
      id: row.id,
      taskId: row.taskId,
      actor: row.user,
      createdAt: row.createdAt.toISOString(),
    };
  }

  static toItems(rows: TaskActivityRow[]): TaskActivityItem[] {
    return rows
      .map(TaskActivityMapper.toItem)
      .filter((item): item is TaskActivityItem => item !== null);
  }
}
