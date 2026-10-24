import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { InteractionManager } from 'react-native';
import type * as SQLite from 'expo-sqlite';

import { syncContactsFromDevice } from '@/lib/database/contacts';
import { getDatabase, verifyDatabaseHealth } from '@/lib/database';
import { rescheduleAllNotifications } from '@/lib/notifications';

type DatabaseContextValue = {
  db: SQLite.SQLiteDatabase | null;
  ready: boolean;
  healthy: boolean;
};

const DatabaseContext = createContext<DatabaseContextValue>({
  db: null,
  ready: false,
  healthy: false,
});

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SQLite.SQLiteDatabase | null>(null);
  const [ready, setReady] = useState(false);
  const [healthy, setHealthy] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function init() {
      const database = await getDatabase();
      const ok = await verifyDatabaseHealth();
      if (!mounted) return;
      setDb(database);
      setHealthy(ok);
      setReady(true);
    }

    init().catch(console.error);

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    // Let the open screen read before sync takes the only SQLite connection.
    const task = InteractionManager.runAfterInteractions(() => {
      syncContactsFromDevice()
        .catch(console.error)
        .finally(() => {
          if (cancelled) return;
          rescheduleAllNotifications().catch(console.error);
        });
    });
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [ready]);

  return (
    <DatabaseContext.Provider value={{ db, ready, healthy }}>
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase() {
  return useContext(DatabaseContext);
}
