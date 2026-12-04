import type { Task } from './types';
import { Icon } from '../../components/Icon';

export function TaskCard({
  task,
  busy,
  compact,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: Task;
  busy: boolean;
  compact?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      className={
        'task-card ' + (compact ? 'compact ' : '') + (task.status === 'done' ? 'is-done' : '')
      }
    >
      <button
        disabled={busy}
        className="task-check"
        aria-label={(task.status === 'done' ? 'Mở lại ' : 'Hoàn thành ') + task.title}
        onClick={onToggle}
      >
        {task.status === 'done' && '✓'}
      </button>
      <div className="task-body">
        <h3>{task.title}</h3>
        {task.description && <p className="description">{task.description}</p>}
        <div className="task-meta">
          <span className={'task-status ' + task.status}>
            {task.status === 'done' ? 'Hoàn thành' : 'Chưa hoàn thành'}
          </span>
          {task.dueDate && (
            <span className={task.overdue ? 'overdue' : 'due-date'}>
              {task.overdue ? 'Quá hạn · ' : 'Hạn · '}
              {task.dueDate.split('-').reverse().join('/')}
            </span>
          )}
        </div>
        {!compact && (
          <p className="created-date">
            Đã tạo{' '}
            {new Intl.DateTimeFormat('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              dateStyle: 'short',
            }).format(new Date(task.createdAt))}
          </p>
        )}
      </div>
      <div className="task-actions">
        <button disabled={busy} aria-label={'Sửa ' + task.title} onClick={onEdit}>
          <Icon type="edit" />
        </button>
        <button disabled={busy} aria-label={'Xóa ' + task.title} onClick={onDelete}>
          <Icon type="delete" />
        </button>
      </div>
    </article>
  );
}
