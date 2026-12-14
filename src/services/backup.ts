import { exportAll, importAll } from './repository';
import { parseBackupText } from './backupValidation';
import type { BackupFile } from '../types';
import { toDateKey } from '../utils/date';

/** Build the backup and save it as a file on this device. Nothing is uploaded. */
export async function downloadBackup(): Promise<string> {
  const data = await exportAll();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const filename = `routine-backup-${toDateKey()}.json`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return filename;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024;

/** Read and validate a backup file. Throws BackupError on bad input. Does not write. */
export async function readBackupFile(file: File): Promise<BackupFile> {
  if (file.size > MAX_FILE_BYTES) throw new Error('File is too large');
  return parseBackupText(await file.text());
}

export async function restoreBackup(b: BackupFile): Promise<void> {
  await importAll(b);
}
