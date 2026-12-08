import { X } from 'lucide-react';

import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/components/ui';
import { cn } from '@/shared/utils/cn';
import { formatDate, isPastDue } from '@/shared/utils/date';

import type { TaskListItem } from '@teamflow/types';

export interface TaskLinkProps {
  /** When set, task titles open that task. */
  onOpen?: (taskId: string) => void;
  /** Titles of tasks this returns false for stay plain text. */
  canOpen?: (taskId: string) => boolean;
}

interface TaskTableProps extends TaskLinkProps {
  tasks: TaskListItem[];
  onRemove: (taskId: string) => void;
}

/** Linked tasks of the open task: its parent or its subtasks. */
export function TaskTable({ tasks, onRemove, onOpen, canOpen }: TaskTableProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Ticket</TableHead>
            <TableHead>Title</TableHead>
            <TableHead className="w-36">Assignee</TableHead>
            <TableHead className="w-28">Due date</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {tasks.map((task) => (
            <TableRow key={task.id}>
              <TableCell className="text-xs text-muted-foreground">{task.ticketNumber}</TableCell>
              <TableCell className="truncate">
                {onOpen && (canOpen?.(task.id) ?? true) ? (
                  <button
                    type="button"
                    className="max-w-full cursor-pointer truncate text-left hover:underline focus-visible:underline"
                    onClick={() => onOpen(task.id)}
                  >
                    {task.title}
                  </button>
                ) : (
                  task.title
                )}
              </TableCell>
              <TableCell className="truncate text-xs">
                {[task.assignee?.firstName, task.assignee?.lastName].filter(Boolean).join(' ') || '—'}
              </TableCell>
              <TableCell className={cn('text-xs', isPastDue(task.dueDate) ? 'text-destructive' : undefined)}>
                {formatDate(task.dueDate) || '—'}
              </TableCell>
              <TableCell>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Remove ${task.ticketNumber}`}
                  onClick={() => onRemove(task.id)}
                >
                  <X aria-hidden="true" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
