// Demo build: no push notifications.
export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';
export const pushState = async (): Promise<PushState> => 'unsupported';
export const enablePush = async (_uid: string): Promise<PushState> => 'unsupported';
export const disablePush = async (_uid: string): Promise<PushState> => 'off';
export const refreshPush = async (_uid: string) => undefined;
export const pushConfigured = false;
