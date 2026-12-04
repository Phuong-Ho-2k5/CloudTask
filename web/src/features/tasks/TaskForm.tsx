import React, { useState } from 'react';
import type { Task } from './types';
import { taskApi } from '../../lib/task-client';
import { HttpError } from '../../lib/api';
import { Modal } from '../../components/Modal';

export function TaskForm({
  task,
  onClose,
  onSaved,
  onExpired,
}: {
  task: Task | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onExpired: () => void;
}) {
  const [title, setTitle] = useState(task?.title || ''),
    [description, setDescription] = useState(task?.description || ''),
    [dueDate, setDueDate] = useState(task?.dueDate || '');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [titleError, setTitleError] = useState('');
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setTitleError('');
    if (!title.trim() || title.trim().length > 120) {
      setTitleError('Tiêu đề phải dài từ 1 đến 120 ký tự.');
      return;
    }
    setBusy(true);
    try {
      const values = {
        title: title.trim(),
        description: description || null,
        dueDate: dueDate || null,
      };
      if (task) await taskApi.update(task.id, values);
      else await taskApi.create(values);
      await onSaved();
    } catch (err) {
      if (err instanceof HttpError && err.status === 401) onExpired();
      else setError(err instanceof Error ? err.message : 'Không thể lưu công việc.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={task ? 'Chỉnh sửa công việc' : 'Thêm công việc mới'}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={save} className="task-form">
        {error && (
          <p className="error-banner" role="alert">
            {error}
          </p>
        )}
        <fieldset disabled={busy}>
          <div className="form-fields">
            <label>
              Tiêu đề <span className="required">*</span>
              <input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={120}
                aria-invalid={!!titleError}
                aria-describedby={titleError ? 'title-error' : undefined}
                placeholder="Bạn cần làm gì?"
              />
              {titleError && (
                <span id="title-error" className="field-error" role="alert">
                  {titleError}
                </span>
              )}
            </label>
            <label>
              Ngày đến hạn
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                min="0001-01-01"
                max="9999-12-31"
              />
              <span className="field-hint">Không bắt buộc · Tính theo giờ Việt Nam</span>
            </label>
            <label>
              Mô tả
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                maxLength={1000}
                placeholder="Thêm chi tiết cho công việc…"
              />
              <span className="field-hint character-count">{description.length}/1.000</span>
            </label>
          </div>
          <div className="modal-actions">
            <button type="button" className="secondary" onClick={onClose}>
              Hủy
            </button>
            <button className="primary" type="submit">
              {busy ? 'Đang lưu…' : 'Lưu công việc'}
            </button>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}
