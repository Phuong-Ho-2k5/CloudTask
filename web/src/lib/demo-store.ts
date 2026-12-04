import type { Task, User } from '../features/tasks/types';
import { todayVN, validDate } from './date';

const DATA_KEY = 'cloudtask.demo.data.v1';
const SESSION_KEY = 'cloudtask.demo.session.v1';
type DemoUser = User & { salt: string; passwordHash: string };
type StoredTask = Omit<Task, 'overdue'> & { userId: string };
type DemoData = { version: 1; users: DemoUser[]; tasks: StoredTask[] };
type TaskInput = { title?: string; description?: string | null; dueDate?: string | null; status?: 'todo' | 'done' };
type SessionSnapshot = { data: { user: User } | null; error: Error | null };

export class DemoError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

function readData(): DemoData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return { version: 1, users: [], tasks: [] };
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !Array.isArray(data.users) || !Array.isArray(data.tasks)) throw new Error();
    if (!data.users.every((u: DemoUser) => u && ['id', 'name', 'email', 'salt', 'passwordHash'].every((key) => typeof u[key as keyof DemoUser] === 'string'))) throw new Error();
    if (!data.tasks.every((t: StoredTask) => t && typeof t.id === 'string' && typeof t.userId === 'string' && typeof t.title === 'string' && ['todo', 'done'].includes(t.status) && typeof t.createdAt === 'string' && typeof t.updatedAt === 'string' && (t.description === null || typeof t.description === 'string') && (t.dueDate === null || typeof t.dueDate === 'string' && validDate(t.dueDate)))) throw new Error();
    return data;
  } catch { throw new DemoError('STORAGE_UNAVAILABLE', 'Không đọc được dữ liệu demo. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.'); }
}
function writeData(data: DemoData) {
  try { localStorage.setItem(DATA_KEY, JSON.stringify(data)); }
  catch { throw new DemoError('STORAGE_UNAVAILABLE', 'Không lưu được dữ liệu demo. Dữ liệu đang nhập vẫn được giữ để bạn thử lại.'); }
}

const listeners = new Set<() => void>();
let snapshot: SessionSnapshot = { data: null, error: null };
function refreshSession() {
  try {
    const id = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
    const account = id ? readData().users.find((user) => user.id === id) : undefined;
    const user = account ? { id: account.id, name: account.name, email: account.email } : null;
    if (!snapshot.error && JSON.stringify(snapshot.data?.user ?? null) === JSON.stringify(user)) return;
    snapshot = { data: user ? { user } : null, error: null };
  } catch (error) { snapshot = { data: snapshot.data, error: error instanceof Error ? error : new Error('Không đọc được bản demo.') }; }
  listeners.forEach((listener) => listener());
}
function setSession(userId: string, remember = true) {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, userId);
  } catch { throw new DemoError('STORAGE_UNAVAILABLE', 'Trình duyệt không cho phép lưu phiên demo.'); }
  refreshSession();
}
function currentUser(): User {
  refreshSession();
  if (snapshot.error) throw snapshot.error;
  if (!snapshot.data) throw new DemoError('SIGNED_OUT', 'Vui lòng mở lại bản demo.');
  return snapshot.data.user;
}
const hex = (value: Uint8Array) => Array.from(value, (byte) => byte.toString(16).padStart(2, '0')).join('');
async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 100_000, hash: 'SHA-256' }, key, 256)));
}
function validateEmail(email: string): string {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw new DemoError('INVALID_EMAIL', 'Email không hợp lệ.');
  return normalized;
}

export const demoSession = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot: () => snapshot,
  refresh: refreshSession,
  async register({ name, email, password }: { name: string; email: string; password: string }) {
    email = validateEmail(email);
    if (!name.trim() || name.trim().length > 100) throw new DemoError('INVALID_NAME', 'Tên hiển thị phải dài từ 1 đến 100 ký tự.');
    if (password.length < 8) throw new DemoError('PASSWORD_TOO_SHORT', 'Mật khẩu demo cần ít nhất 8 ký tự.');
    if (password.length > 128) throw new DemoError('PASSWORD_TOO_LONG', 'Mật khẩu demo quá dài.');
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    const passwordHash = await hashPassword(password, salt);
    const data = readData();
    if (data.users.some((user) => user.email === email)) throw new DemoError('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'Email này đã có trong bản demo.');
    const user = { id: crypto.randomUUID(), name: name.trim(), email, salt, passwordHash };
    data.users.push(user);
    writeData(data);
    setSession(user.id);
  },
  async signIn({ email, password, rememberMe = true }: { email: string; password: string; rememberMe?: boolean }) {
    email = validateEmail(email);
    const user = readData().users.find((account) => account.email === email);
    if (!user || await hashPassword(password, user.salt) !== user.passwordHash) throw new DemoError('INVALID_EMAIL_OR_PASSWORD', 'Email hoặc mật khẩu demo không đúng.');
    setSession(user.id, rememberMe);
  },
  async signOut() {
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem(SESSION_KEY); }
    catch { throw new DemoError('STORAGE_UNAVAILABLE', 'Không đóng được phiên demo.'); }
    refreshSession();
  },
};

function publicTask(row: StoredTask): Task {
  const { userId: _owner, ...task } = row;
  return { ...task, overdue: task.status === 'todo' && task.dueDate !== null && task.dueDate < todayVN() };
}
function validateTask(input: TaskInput, create: boolean): TaskInput {
  const value = { ...input };
  if (create || 'title' in value) {
    if (typeof value.title !== 'string' || value.title.trim().length < 1 || value.title.trim().length > 120) throw new DemoError('INVALID_INPUT', 'Tiêu đề phải dài từ 1 đến 120 ký tự.');
    value.title = value.title.trim();
  }
  if (value.description !== undefined && value.description !== null) {
    if (typeof value.description !== 'string' || value.description.length > 1000) throw new DemoError('INVALID_INPUT', 'Mô tả tối đa 1.000 ký tự.');
    if (!value.description.trim()) value.description = null;
  }
  if (value.dueDate !== undefined && value.dueDate !== null && !validDate(value.dueDate)) throw new DemoError('INVALID_INPUT', 'Ngày đến hạn không hợp lệ.');
  if (value.status !== undefined && value.status !== 'todo' && value.status !== 'done') throw new DemoError('INVALID_INPUT', 'Trạng thái không hợp lệ.');
  return value;
}
export const taskStore = {
  async list(filters: { status?: string; due?: string } = {}): Promise<{ items: Task[] }> {
    const user = currentUser();
    const today = todayVN();
    const items = readData().tasks.filter((task) => task.userId === user.id)
      .filter((task) => !filters.status || task.status === filters.status)
      .filter((task) => !filters.due || filters.due === 'overdue' && task.status === 'todo' && task.dueDate !== null && task.dueDate < today || filters.due === 'today' && task.dueDate === today || filters.due === 'upcoming' && task.dueDate !== null && task.dueDate > today)
      .sort((a, b) => Number(a.dueDate === null) - Number(b.dueDate === null) || (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
      .map(publicTask);
    return { items };
  },
  async create(input: TaskInput): Promise<{ item: Task }> {
    const user = currentUser();
    const value = validateTask(input, true);
    const now = new Date().toISOString();
    const row: StoredTask = { id: crypto.randomUUID(), userId: user.id, title: value.title!, description: value.description ?? null, dueDate: value.dueDate ?? null, status: 'todo', createdAt: now, updatedAt: now };
    const data = readData();
    data.tasks.push(row);
    writeData(data);
    return { item: publicTask(row) };
  },
  async update(id: string, input: TaskInput): Promise<{ item: Task }> {
    const user = currentUser();
    const data = readData();
    const row = data.tasks.find((task) => task.id === id && task.userId === user.id);
    if (!row) throw new DemoError('NOT_FOUND', 'Không tìm thấy công việc.');
    Object.assign(row, validateTask(input, false), { updatedAt: new Date().toISOString() });
    writeData(data);
    return { item: publicTask(row) };
  },
  async remove(id: string): Promise<void> {
    const user = currentUser();
    const data = readData();
    const index = data.tasks.findIndex((task) => task.id === id && task.userId === user.id);
    if (index < 0) throw new DemoError('NOT_FOUND', 'Không tìm thấy công việc.');
    data.tasks.splice(index, 1);
    writeData(data);
  },
};
window.addEventListener('storage', refreshSession);
refreshSession();
