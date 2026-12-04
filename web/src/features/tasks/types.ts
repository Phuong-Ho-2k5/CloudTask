export type Task = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: 'todo' | 'done';
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
};
export type User = { id: string; name: string; email: string };
