export type View = 'showroom' | 'browse' | 'sell' | 'account';

export type AuthTab = 'signin' | 'signup';

export type AuthReason = 'checkout' | 'sell' | 'account' | 'session';

export interface AuthModalState {
  tab: AuthTab;
  reason?: AuthReason;
}

export type LoadStatus = 'loading' | 'ready' | 'error';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  message: string;
  tone: ToastTone;
}
