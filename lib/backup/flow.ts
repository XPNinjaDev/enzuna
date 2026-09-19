import { Alert } from 'react-native';

import { exportNotebook, pickAndParseBackup, restoreNotebook } from './index';
import type { BackupCounts, EnzunaBackup } from './types';

function waitForAlert(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 400);
  });
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

function formatExportedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function peopleLabel(count: number): string {
  return count === 1 ? '1 person' : `${count} people`;
}

function profileLabel(count: number): string {
  return count === 1 ? '1 profile' : `${count} profiles`;
}

function followUpLabel(count: number): string {
  return count === 1 ? '1 follow-up' : `${count} follow-ups`;
}

export function describeBackupForConfirm(backup: EnzunaBackup): string {
  const { counts } = backup;
  return [
    `This backup from ${formatExportedAt(backup.exportedAt)} has ${peopleLabel(counts.contacts)}, ${profileLabel(counts.profiles)}, and ${followUpLabel(counts.followUps)}.`,
    '',
    'Everything currently in Enzuna on this device will be replaced.',
  ].join('\n');
}

export function describeRestoreSuccess(counts: BackupCounts): string {
  return `Restored ${peopleLabel(counts.contacts)}, ${profileLabel(counts.profiles)}, and ${followUpLabel(counts.followUps)}.`;
}

export async function runExportFlow(): Promise<boolean> {
  try {
    await exportNotebook();
    return true;
  } catch (error) {
    Alert.alert('Could not export', errorMessage(error, 'Something went wrong while exporting your notebook.'));
    return false;
  }
}

export async function runImportFlow(): Promise<boolean> {
  try {
    const picked = await pickAndParseBackup();
    if (picked.canceled) return false;

    await waitForAlert();

    if (!picked.ok) {
      Alert.alert('Could not import', picked.error);
      return false;
    }

    const { backup } = picked;

    return await new Promise((resolve) => {
      Alert.alert('Replace this notebook?', describeBackupForConfirm(backup), [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        {
          text: 'Replace',
          style: 'destructive',
          onPress: () => {
            restoreNotebook(backup)
              .then((summary) => {
                Alert.alert('Notebook restored', describeRestoreSuccess(summary.counts), [
                  { text: 'OK', onPress: () => resolve(true) },
                ]);
              })
              .catch((error) => {
                Alert.alert(
                  'Could not import',
                  errorMessage(error, 'Something went wrong while restoring this backup.'),
                );
                resolve(false);
              });
          },
        },
      ]);
    });
  } catch (error) {
    Alert.alert('Could not import', errorMessage(error, 'Something went wrong while reading this backup.'));
    return false;
  }
}
