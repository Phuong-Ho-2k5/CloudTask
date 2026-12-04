import { useSyncExternalStore } from 'react';
import { demoSession, DemoError } from './demo-store';

async function result(action: () => Promise<void>) {
  try { await action(); return { error: null }; }
  catch (error) { return { error: { code: error instanceof DemoError ? error.code : 'DEMO_ERROR', message: error instanceof Error ? error.message : 'Không mở được bản demo.' } }; }
}
export const auth = {
  useSession() {
    const session = useSyncExternalStore(demoSession.subscribe, demoSession.getSnapshot);
    return { ...session, isPending: false, refetch: async () => { demoSession.refresh(); } };
  },
  signUp: { email: (input: Parameters<typeof demoSession.register>[0]) => result(() => demoSession.register(input)) },
  signIn: { email: (input: Parameters<typeof demoSession.signIn>[0]) => result(() => demoSession.signIn(input)) },
  signOut: () => result(() => demoSession.signOut()),
};
