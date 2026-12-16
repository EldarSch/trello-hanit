// Demo build: no push notifications.
import type { BoardCard } from '../types';
export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';
export const pushConfigured = false;
export const pushState = async (): Promise<PushState> => 'unsupported';
export const enablePush = async (): Promise<PushState> => 'unsupported';
export const disablePush = async (): Promise<PushState> => 'off';
export const testPush = async () => null as { devices: number; sent: number } | null;
export const refreshPush = async () => undefined;
export const pushToTeammate = (_to: string, _msg: { title: string; body: string; url: string; tag?: string }) => undefined;
export const syncReminders = (_cards: BoardCard[]) => undefined;
