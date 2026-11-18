// Admin ↔ user console switching. The admin console itself re-checks the role
// with the server, so this is only a convenience (not a security boundary).
import * as SecureStore from 'expo-secure-store';
import { router } from 'expo-router';

import { resetToLogin } from './navigation';

const KEY = 'last_console';

export type ConsoleMode = 'user' | 'admin';

export async function getLastConsole(): Promise<ConsoleMode> {
  try {
    return (await SecureStore.getItemAsync(KEY)) === 'admin' ? 'admin' : 'user';
  } catch {
    return 'user';
  }
}

export async function rememberConsole(mode: ConsoleMode) {
  try {
    await SecureStore.setItemAsync(KEY, mode);
  } catch {}
}

export async function clearConsoleMode() {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {}
}

/**
 * One navigation action per switch. Calling dismissAll() and replace() back-to-back
 * can leave no screen mounted (black screen), so we use dismissTo(): it returns to the
 * target if it is already in the stack, otherwise opens it.
 */
export function resetStackTo(path: '/admin' | '/dashboard' | '/auth/login') {
  // Login: drop every screen (see utils/navigation.ts) so nothing keeps running signed out.
  if (path === '/auth/login') resetToLogin();
  else router.dismissTo(path);
}

export async function switchToAdmin() {
  await rememberConsole('admin');
  resetStackTo('/admin');
}

export async function switchToUser() {
  await rememberConsole('user');
  resetStackTo('/dashboard');
}
