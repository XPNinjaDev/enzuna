import { getDatabase, runInTransaction } from '@/lib/database';
import {
  listNameError,
  normalizeListName,
  type ListNameError,
} from '@/lib/database/contact-list-rules';
import { createId } from '@/lib/utils/id';

export {
  listNameError,
  listNameErrorMessage,
  membershipChangeCount,
  normalizeListName,
  profileListChips,
} from '@/lib/database/contact-list-rules';
export type { ListNameError } from '@/lib/database/contact-list-rules';

export type ContactListSummary = {
  id: string;
  name: string;
  sortOrder: number;
  memberCount: number;
};

export type ListMutationResult = { ok: true; id?: string } | { ok: false; error: ListNameError };

type ListRow = {
  id: string;
  name: string;
  sort_order: number;
  member_count: number;
};

function mapSummary(row: ListRow): ContactListSummary {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    memberCount: row.member_count,
  };
}

const LIST_SUMMARY_SQL = `
  SELECT l.id, l.name, l.sort_order,
         (SELECT COUNT(*) FROM contact_list_members m WHERE m.list_id = l.id) AS member_count
  FROM contact_lists l
`;

export async function getContactListSummaries(): Promise<ContactListSummary[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ListRow>(
    `${LIST_SUMMARY_SQL} ORDER BY l.sort_order ASC, l.name COLLATE NOCASE ASC`,
  );
  return rows.map(mapSummary);
}

export async function getContactList(listId: string): Promise<ContactListSummary | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ListRow>(`${LIST_SUMMARY_SQL} WHERE l.id = ?`, listId);
  return row ? mapSummary(row) : null;
}

export async function getListsForContact(contactId: string): Promise<ContactListSummary[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ListRow>(
    `${LIST_SUMMARY_SQL}
     INNER JOIN contact_list_members mine ON mine.list_id = l.id
     WHERE mine.contact_id = ?
     ORDER BY l.sort_order ASC, l.name COLLATE NOCASE ASC`,
    contactId,
  );
  return rows.map(mapSummary);
}

async function existingListNames(): Promise<string[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ name: string }>('SELECT name FROM contact_lists');
  return rows.map((row) => row.name);
}

export async function createContactList(
  name: string,
  contactIds: readonly string[],
): Promise<ListMutationResult> {
  const error = listNameError(name, await existingListNames());
  if (error) return { ok: false, error };
  const db = await getDatabase();
  const id = createId();
  const normalized = normalizeListName(name);
  const uniqueContactIds = [...new Set(contactIds)];
  await runInTransaction(db, async (txn) => {
    const next = await txn.getFirstAsync<{ sort_order: number }>(
      'SELECT COALESCE(MAX(sort_order), -1) + 1 AS sort_order FROM contact_lists',
    );
    await txn.runAsync(
      'INSERT INTO contact_lists (id, name, sort_order) VALUES (?, ?, ?)',
      id,
      normalized,
      next?.sort_order ?? 0,
    );
    for (const contactId of uniqueContactIds) {
      await txn.runAsync(
        'INSERT OR IGNORE INTO contact_list_members (list_id, contact_id) VALUES (?, ?)',
        id,
        contactId,
      );
    }
  });
  return { ok: true, id };
}

export async function reorderContactLists(orderedIds: readonly string[]): Promise<void> {
  const db = await getDatabase();
  await runInTransaction(db, async (txn) => {
    for (let index = 0; index < orderedIds.length; index += 1) {
      await txn.runAsync(
        `UPDATE contact_lists
         SET sort_order = ?, updated_at = datetime('now')
         WHERE id = ?`,
        index,
        orderedIds[index]!,
      );
    }
  });
}

export async function deleteContactList(listId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM contact_lists WHERE id = ?', listId);
}

export async function replaceContactListMemberships(
  contactId: string,
  listIds: readonly string[],
): Promise<void> {
  const db = await getDatabase();
  const uniqueListIds = [...new Set(listIds)];
  await runInTransaction(db, async (txn) => {
    await txn.runAsync('DELETE FROM contact_list_members WHERE contact_id = ?', contactId);
    for (const listId of uniqueListIds) {
      await txn.runAsync(
        'INSERT OR IGNORE INTO contact_list_members (list_id, contact_id) VALUES (?, ?)',
        listId,
        contactId,
      );
    }
  });
}

export async function addContactsToList(
  listId: string,
  contactIds: readonly string[],
): Promise<number> {
  const db = await getDatabase();
  let added = 0;
  await runInTransaction(db, async (txn) => {
    for (const contactId of new Set(contactIds)) {
      const result = await txn.runAsync(
        'INSERT OR IGNORE INTO contact_list_members (list_id, contact_id) VALUES (?, ?)',
        listId,
        contactId,
      );
      added += result.changes ?? 0;
    }
  });
  return added;
}

export async function saveContactListEdits(
  listId: string,
  name: string,
  removeContactIds: readonly string[],
): Promise<ListMutationResult> {
  const current = await getContactList(listId);
  if (!current) return { ok: false, error: 'empty' };
  const error = listNameError(name, await existingListNames(), current.name);
  if (error) return { ok: false, error };
  const db = await getDatabase();
  const normalized = normalizeListName(name);
  await runInTransaction(db, async (txn) => {
    await txn.runAsync(
      `UPDATE contact_lists
       SET name = ?, updated_at = datetime('now')
       WHERE id = ?`,
      normalized,
      listId,
    );
    for (const contactId of new Set(removeContactIds)) {
      await txn.runAsync(
        'DELETE FROM contact_list_members WHERE list_id = ? AND contact_id = ?',
        listId,
        contactId,
      );
    }
  });
  return { ok: true, id: listId };
}
