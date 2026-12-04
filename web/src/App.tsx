import { useEffect, useState } from 'react';
import { auth } from './lib/auth-client';
import { AuthScreen } from './features/auth/AuthScreen';
import { Dashboard } from './features/dashboard/Dashboard';

export function App() {
  const { data, isPending, error, refetch } = auth.useSession();
  const [expired, setExpired] = useState(false);
  const [sessionChecked, setSessionChecked] = useState(false);
  useEffect(() => {
    if (!isPending && !error) setSessionChecked(true);
  }, [isPending, error]);
  // Background session refreshes must not unmount forms with unsaved input.
  if (isPending && !sessionChecked)
    return (
      <div className="full-state" role="status">
        <span className="spinner" />
        Đang kiểm tra phiên…
      </div>
    );
  if (error && !expired && !sessionChecked)
    return (
      <div className="full-state">
        <h1>Không thể kiểm tra phiên</h1>
        <p>Kiểm tra kết nối và thử lại.</p>
        <button className="primary" onClick={() => refetch()}>
          Thử lại
        </button>
      </div>
    );
  if (!data?.user || expired)
    return (
      <AuthScreen
        expired={expired}
        onSuccess={async () => {
          setExpired(false);
          await refetch();
        }}
      />
    );
  return (
    <Dashboard
      key={data.user.id}
      user={data.user}
      onExpired={() => {
        setExpired(true);
      }}
      onLogout={async () => {
        await refetch();
      }}
    />
  );
}
