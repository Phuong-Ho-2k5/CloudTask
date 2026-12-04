import { useEffect, useRef, useState } from 'react';
import type { Task, User } from '../tasks/types';
import { taskApi } from '../../lib/task-client';
import { HttpError } from '../../lib/api';
import { auth } from '../../lib/auth-client';
import { d } from '../../lib/design';
import { Img } from '../../components/Img';
import { Icon } from '../../components/Icon';
import { Modal } from '../../components/Modal';
import { TaskCard } from '../tasks/TaskCard';
import { TaskForm } from '../tasks/TaskForm';
import { Progress } from './Progress';

export function Dashboard({
  user,
  onExpired,
  onLogout,
}: {
  user: User;
  onExpired: () => void;
  onLogout: () => Promise<void>;
}) {
  const [items, setItems] = useState<Task[]>([]),
    [all, setAll] = useState<Task[]>([]);
  const [loadedFilterKey, setLoadedFilterKey] = useState<string | null>(null);
  const [status, setStatus] = useState(''),
    [due, setDue] = useState(''),
    [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [busy, setBusy] = useState('');
  const [editing, setEditing] = useState<Task | 'new' | null>(null),
    [deleting, setDeleting] = useState<Task | null>(null);
  const [view, setView] = useState('dashboard'),
    [toast, setToast] = useState('');
  const requestSeq = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const currentFilters = useRef({ status, due });
  currentFilters.current = { status, due };
  function handleError(err: unknown) {
    if (!active.current) return;
    if (err instanceof DOMException && err.name === 'AbortError') return;
    if (err instanceof HttpError && err.status === 401) {
      setItems([]);
      setAll([]);
      onExpired();
      return;
    }
    setError(err instanceof Error ? err.message : 'Có lỗi xảy ra. Vui lòng thử lại.');
  }
  async function load() {
    if (!active.current) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    const sequence = ++requestSeq.current;
    setLoading(true);
    setError('');
    const filters = currentFilters.current;
    try {
      const totalRequest = taskApi.list({}, controller.signal);
      const [filtered, total] = await Promise.all([
        filters.status || filters.due
          ? taskApi.list(filters, controller.signal)
          : totalRequest,
        totalRequest,
      ]);
      if (sequence === requestSeq.current) {
        setItems(filtered.items);
        setAll(total.items);
        setLoadedFilterKey(JSON.stringify(filters));
      }
    } catch (err) {
      if (sequence === requestSeq.current) handleError(err);
    } finally {
      if (sequence === requestSeq.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
    return () => {
      abort.current?.abort();
      requestSeq.current++;
    };
  }, [status, due]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function toggle(task: Task) {
    setBusy(task.id);
    setError('');
    try {
      await taskApi.update(task.id, { status: task.status === 'done' ? 'todo' : 'done' });
      if (!active.current) return;
      setToast(task.status === 'done' ? 'Đã mở lại công việc.' : 'Đã hoàn thành công việc.');
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy('');
    }
  }
  async function remove() {
    if (!deleting) return;
    setBusy(deleting.id);
    setError('');
    try {
      await taskApi.remove(deleting.id);
      if (!active.current) return;
      setDeleting(null);
      setToast('Đã xóa công việc.');
      await load();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy('');
    }
  }
  async function logout() {
    setBusy('logout');
    setError('');
    try {
      const result = await auth.signOut();
      if (!active.current) return;
      if (result.error) throw new Error('Không thể đăng xuất. Vui lòng thử lại.');
      requestSeq.current++;
      setItems([]);
      setAll([]);
      await onLogout();
    } catch (err) {
      handleError(err);
    } finally {
      setBusy('');
    }
  }
  function navigate(next: string) {
    setView(next);
    setStatus('');
    setDue(next === 'overdue' ? 'overdue' : '');
    setSearch('');
  }
  function changeDue(next: string) {
    setDue(next);
    if (view === 'overdue' && next !== 'overdue') setView('tasks');
  }
  const visible = (loadedFilterKey === JSON.stringify({ status, due }) ? items : []).filter((t) =>
    (t.title + ' ' + (t.description || ''))
      .toLocaleLowerCase('vi')
      .includes(search.toLocaleLowerCase('vi')),
  );
  const doneCount = all.filter((t) => t.status === 'done').length,
    todoCount = all.length - doneCount;
  const date = new Date(),
    today = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'short',
    }).format(date);
  const nav = [
    { id: 'dashboard', text: 'Tổng quan', icon: d.imgVector2 },
    { id: 'overdue', text: 'Công việc quá hạn', icon: d.imgVector1 },
    { id: 'tasks', text: 'Công việc của tôi', icon: d.imgMyTask },
  ];
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="wordmark" href="/">
          Cloud<span>Task</span>
        </a>
        <label className="search">
          <span className="sr-only">Tìm công việc</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm công việc của bạn…"
          />
          <Img src={d.imgSearchICon} />
        </label>
        <div className="header-date">
          <Img src={d.imgCal} />
          <div>
            <strong>
              {new Intl.DateTimeFormat('vi-VN', {
                timeZone: 'Asia/Ho_Chi_Minh',
                weekday: 'long',
              }).format(date)}
            </strong>
            <span>{today}</span>
          </div>
        </div>
      </header>
      <aside className="sidebar">
        <div className="profile">
          <div className="avatar">
            {user.name
              .trim()
              .split(/\s+/)
              .slice(-2)
              .map((s) => s[0])
              .join('')
              .toUpperCase()}
          </div>
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </div>
        <nav aria-label="Điều hướng chính">
          {nav.map((n) => (
            <button
              key={n.id}
              className={view === n.id ? 'active' : ''}
              aria-current={view === n.id ? 'page' : undefined}
              onClick={() => navigate(n.id)}
            >
              <Img src={n.icon} />
              {n.text}
              {n.id === 'overdue' && all.some((t) => t.overdue) && (
                <span className="nav-count">{all.filter((t) => t.overdue).length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <p>
            Một việc nhỏ hôm nay.
            <br />
            Một bước tiến ngày mai.
          </p>
          <button disabled={!!busy} onClick={logout}>
            <Icon type="logout" />
            {busy === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </div>
      </aside>
      <main className="workspace">
        <div className="welcome">
          <div>
            <h1>
              {view === 'dashboard'
                ? `Chào mừng trở lại, ${user.name.split(' ').at(-1)}`
                : view === 'overdue'
                  ? 'Công việc quá hạn'
                  : 'Công việc của tôi'}
              {view === 'dashboard' && <Img src={d.imgProperty1Default} />}
            </h1>
            <p>
              {view === 'overdue'
                ? 'Ưu tiên hoàn thành những việc còn đang chờ bạn.'
                : 'Sắp xếp công việc, dành thời gian cho điều quan trọng.'}
            </p>
          </div>
          <button className="primary" onClick={() => setEditing('new')}>
            <Icon type="plus" /> Thêm công việc
          </button>
        </div>
        {error && (
          <div role="alert" className="error-banner">
            {error} <button onClick={() => void load()}>Thử lại</button>
          </div>
        )}
        <div className="filters">
          <div className="filter-label">
            Danh sách công việc <span>{all.length}</span>
          </div>
          <label>
            <span className="sr-only">Lọc theo trạng thái</span>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Tất cả trạng thái</option>
              <option value="todo">Chưa hoàn thành</option>
              <option value="done">Hoàn thành</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Lọc theo hạn</span>
            <select value={due} onChange={(e) => changeDue(e.target.value)}>
              <option value="">Tất cả thời hạn</option>
              <option value="today">Hôm nay</option>
              <option value="overdue">Quá hạn</option>
              <option value="upcoming">Sắp tới</option>
            </select>
          </label>
          {(status || due || search) && (
            <button
              className="text-button"
              onClick={() => {
                setStatus('');
                changeDue('');
                setSearch('');
              }}
            >
              Bỏ lọc
            </button>
          )}
        </div>
        <div className="dashboard-grid">
          <section className="panel task-panel" aria-label="Danh sách công việc">
            <div className="panel-heading">
              <h2>
                <Img src={d.imgPending} />
                {status === 'done' ? 'Hoàn thành' : 'Công việc'}
              </h2>
              <button className="text-button" onClick={() => setEditing('new')}>
                <Icon type="plus" /> Thêm mới
              </button>
            </div>
            <p className="list-date">
              {today}
              <span> • Hôm nay</span>
            </p>
            {loading ? (
              <div className="empty-state" role="status">
                <span className="spinner" />
                Đang tải công việc…
              </div>
            ) : visible.length ? (
              <div className="task-list">
                {visible.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    busy={!!busy}
                    onToggle={() => void toggle(task)}
                    onEdit={() => setEditing(task)}
                    onDelete={() => {
                      setError('');
                      setDeleting(task);
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-symbol">✓</div>
                <h3>{all.length ? 'Không có kết quả phù hợp' : 'Bắt đầu một ngày hiệu quả'}</h3>
                <p>
                  {all.length
                    ? 'Thử thay đổi bộ lọc hoặc từ khóa tìm kiếm.'
                    : 'Thêm công việc đầu tiên và từng bước hoàn thành mục tiêu.'}
                </p>
                {!all.length && (
                  <button className="primary" onClick={() => setEditing('new')}>
                    Thêm công việc đầu tiên
                  </button>
                )}
              </div>
            )}
          </section>
          <div className="right-column">
            <section className="panel status-panel">
              <div className="panel-heading">
                <h2>
                  <Img src={d.imgTaskComplete} />
                  Tiến độ công việc
                </h2>
              </div>
              <div className="progress-rings">
                <Progress
                  value={doneCount}
                  total={all.length}
                  color="var(--success)"
                  label="Hoàn thành"
                />
                <Progress
                  value={todoCount}
                  total={all.length}
                  color="var(--accent)"
                  label="Chưa hoàn thành"
                />
              </div>
              <p className="progress-summary">
                {doneCount}/{all.length} công việc đã hoàn thành
              </p>
            </section>
            <section className="panel completed-panel">
              <div className="panel-heading">
                <h2>
                  <Img src={d.imgBook} />
                  Đã hoàn thành
                </h2>
                <span className="count-pill">{doneCount}</span>
              </div>
              {all
                .filter((t) => t.status === 'done')
                .slice(0, 3)
                .map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    compact
                    busy={!!busy}
                    onToggle={() => void toggle(task)}
                    onEdit={() => setEditing(task)}
                    onDelete={() => {
                      setError('');
                      setDeleting(task);
                    }}
                  />
                ))}
              {!doneCount && (
                <div className="completed-empty">
                  <span>✓</span>
                  <p>
                    Mỗi công việc hoàn thành
                    <br />
                    là một bước tiến của bạn.
                  </p>
                </div>
              )}
              {doneCount > 3 && (
                <button
                  className="text-button"
                  onClick={() => {
                    setStatus('done');
                    changeDue('');
                  }}
                >
                  Xem tất cả {doneCount} công việc
                </button>
              )}
            </section>
          </div>
        </div>
        <footer className="workspace-footer">
          CloudTask <span>Không gian làm việc của bạn</span>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <span>✓</span>
          {toast}
        </div>
      )}
      {editing && (
        <TaskForm
          task={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            if (!active.current) return;
            setEditing(null);
            setToast('Đã lưu công việc.');
            await load();
          }}
          onExpired={() => { if (active.current) onExpired(); }}
        />
      )}
      {deleting && (
        <Modal
          title="Xóa công việc?"
          onClose={() => {
            if (!busy) setDeleting(null);
          }}
        >
          {error && (
            <p className="error-banner" role="alert">
              {error}
            </p>
          )}
          <p className="delete-copy">
            Bạn muốn xóa <strong>“{deleting.title}”</strong>? Thao tác này không thể hoàn tác.
          </p>
          <div className="modal-actions">
            <button className="secondary" disabled={!!busy} onClick={() => setDeleting(null)}>
              Hủy
            </button>
            <button className="primary" disabled={!!busy} onClick={() => void remove()}>
              {busy ? 'Đang xóa…' : 'Xác nhận xóa'}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
