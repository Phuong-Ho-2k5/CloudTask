import React, { useState } from 'react';
import { auth } from '../../lib/demo-auth';
import { loginAssets, registerAssets } from '../../lib/design';
import { Img } from '../../components/Img';

export function AuthScreen({ onSuccess, expired }: { onSuccess: () => Promise<void>; expired: boolean }) {
  const [register, setRegister] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState('');
  const [remember, setRemember] = useState(true);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (register && !name.trim()) {
      setError('Vui lòng nhập tên hiển thị.');
      return;
    }
    if (register && password !== confirm) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      const result = register
        ? await auth.signUp.email({ name: name.trim(), email, password })
        : await auth.signIn.email({ email, password, rememberMe: remember });
      if (result.error) {
        const messages: Record<string, string> = {
          INVALID_EMAIL_OR_PASSWORD: 'Email hoặc mật khẩu không đúng.',
          INVALID_EMAIL: 'Email không hợp lệ.',
          USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'Email này đã được đăng ký.',
          PASSWORD_TOO_SHORT: 'Mật khẩu phải có ít nhất 8 ký tự.',
          PASSWORD_TOO_LONG: 'Mật khẩu quá dài.',
          TOO_MANY_REQUESTS: 'Bạn thao tác quá nhanh. Vui lòng thử lại sau.',
        };
        setError(messages[result.error.code ?? ''] || 'Không thể xác thực. Vui lòng thử lại.');
        return;
      }
      await onSuccess();
    } catch {
      setError('Không mở được bản demo. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={'auth-page ' + (register ? 'register-page' : '')}>
      <div className="auth-pattern">
        <Img src={loginAssets.imgIstockphoto14838634472048X20482} />
      </div>
      <section className="auth-card">
        <div className="auth-illustration">
          <Img src={register ? registerAssets.imgR2 : loginAssets.imgAch31} />
          <div className="auth-caption">Mỗi ngày, một bước tiến.</div>
        </div>
        <form className="auth-form" onSubmit={submit}>
          <a className="wordmark" href="/">
            Cloud<span>Task</span>
            <small>CÁ NHÂN</small>
          </a>
          <h1>{register ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
          <p className="auth-intro">
            {register
              ? 'Một nơi cho mọi công việc của bạn.'
              : 'Chào bạn, cùng bắt đầu một ngày hiệu quả.'}
          </p>
          <p className="demo-notice">Bản demo giao diện. Dữ liệu chỉ nằm trong trình duyệt này; không nhập mật khẩu thật.</p>
          {expired && <p className="notice">Phiên demo đã đóng. Vui lòng mở lại.</p>}
          {error && (
            <p role="alert" className="error-banner">
              {error}
            </p>
          )}
          <fieldset disabled={busy}>
            {register && (
              <label className="auth-input">
                <Img src={registerAssets.imgMdiUser} />
                <span className="sr-only">Tên hiển thị</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Tên hiển thị"
                  autoComplete="name"
                  required
                  maxLength={100}
                />
              </label>
            )}
            <label className="auth-input">
              <Img src={registerAssets.imgIcBaselineEmail} />
              <span className="sr-only">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Địa chỉ email"
                autoComplete="email"
                required
              />
            </label>
            <label className="auth-input">
              <Img src={loginAssets.imgMdiPassword} />
              <span className="sr-only">Mật khẩu</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu"
                minLength={8}
                maxLength={128}
                autoComplete={register ? 'new-password' : 'current-password'}
                required
              />
            </label>
            {register && (
              <>
                <label className="auth-input">
                  <Img src={registerAssets.imgMdiPasswordOutline} />
                  <span className="sr-only">Xác nhận mật khẩu</span>
                  <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    placeholder="Xác nhận mật khẩu"
                    minLength={8}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
                <p className="field-hint">Dùng ít nhất 8 ký tự cho mật khẩu.</p>
              </>
            )}
            {!register && (
              <label className="remember">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />{' '}
                Ghi nhớ đăng nhập
              </label>
            )}
            <button className="primary auth-submit" type="submit">
              {busy ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}
            </button>
          </fieldset>
          <p className="switch-auth">
            {register ? 'Bạn đã có tài khoản?' : 'Bạn chưa có tài khoản?'}{' '}
            <button
              disabled={busy}
              type="button"
              onClick={() => {
                setRegister(!register);
                setError('');
              }}
            >
              {register ? 'Đăng nhập' : 'Tạo tài khoản'}
            </button>
          </p>
        </form>
      </section>
      <p className="auth-footer">CloudTask · Không gian làm việc cá nhân của bạn</p>
    </main>
  );
}
