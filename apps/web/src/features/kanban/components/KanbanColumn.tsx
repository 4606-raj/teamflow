import { memo, useMemo } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

import { Button } from '@/shared/components/ui';
import { Card } from '@/shared/components/ui/card';
import { cn } from '@/shared/utils/cn';

import { KanbanColumnHeader } from './KanbanColumnHeader';
import { KanbanTaskCard } from './KanbanTaskCard';

import type { KanbanColumnData } from '../types/kanban.types';

interface KanbanColumnProps {
  column: KanbanColumnData;
  onOpenTask?: (taskId: string) => void;
  onAddTask?: (columnId: string) => void;
  onRename?: (columnId: string, name: string) => void;
  onDelete?: (columnId: string) => void;
}

export const KanbanColumn = memo(function KanbanColumn({
  column,
  onOpenTask,
  onAddTask,
  onRename,
  onDelete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });

  const isEmpty = column.tasks.length === 0;
  const taskIds = useMemo(
    () => column.tasks.map((task) => task.id),
    [column.tasks],
  );

  return (
    <div className="flex h-full w-[85vw] shrink-0 snap-start flex-col gap-3 sm:w-80">
      <KanbanColumnHeader
        name={column.name}
        taskCount={column.tasks.length}
        onRename={onRename && ((name) => onRename(column.id, name))}
        onDelete={onDelete && (() => onDelete(column.id))}
      />

      <Card
        ref={setNodeRef}
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto bg-muted/40 p-2 transition-colors',
          isOver ? 'bg-muted/70' : undefined,
        )}
      >
        <SortableContext
          items={taskIds}
          strategy={verticalListSortingStrategy}
        >
          {column.tasks.map((task) => (
            <KanbanTaskCard key={task.id} task={task} onOpen={onOpenTask} />
          ))}
        </SortableContext>

        {isEmpty && (
          <div
            className={cn(
              'flex min-h-24 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground',
              isOver ? 'border-primary/50 bg-primary/5' : undefined,
            )}
          >
            {isOver ? 'Drop task here' : 'No tasks'}
          </div>
        )}

        {onAddTask && (
          <Button
            variant="soft"
            className="w-full"
            aria-label={`Add task to ${column.name}`}
            onClick={() => onAddTask(column.id)}
          >
            <Plus aria-hidden="true" />
            Add task
          </Button>
        )}
      </Card>
    </div>
  );
});
