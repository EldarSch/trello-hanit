// Demo build: phone notifications are simulated (the switch works, nothing is sent).
import type { BoardCard } from '../types';
export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';
let state: PushState = 'off';
export const pushConfigured = true;
export const pushState = async (): Promise<PushState> => state;
export const enablePush = async (): Promise<PushState> => (state = 'on');
export const disablePush = async (): Promise<PushState> => (state = 'off');
export const testPush = async () => ({ devices: state === 'on' ? 1 : 0, sent: state === 'on' ? 1 : 0 }) as { devices: number; sent: number } | null;
export const refreshPush = async () => undefined;
export const pushToTeammate = (_to: string, _msg: { title: string; body: string; url: string; tag?: string }) => undefined;
export const syncReminders = (_cards: BoardCard[]) => undefined;
