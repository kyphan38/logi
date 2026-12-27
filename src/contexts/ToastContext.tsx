'use client';

import { createContext, useContext, type ReactNode } from 'react';

import Toasts from '@/components/Toasts';
import { useToasts } from '@/hooks/useToasts';

export type PushToast = ReturnType<typeof useToasts>['push'];

const Push = createContext<PushToast>(() => 0);
const List = createContext<ReactNode>(null);

/** One toast list for the whole app: the voice dock and the page never stack two. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { toasts, push, dismiss } = useToasts();
  return (
    <Push.Provider value={push}>
      <List.Provider value={<Toasts toasts={toasts} onDismiss={dismiss} />}>{children}</List.Provider>
    </Push.Provider>
  );
}

export function usePush(): PushToast {
  return useContext(Push);
}

/** Where the toasts show: AppShell puts it right above the bottom bar. */
export function ToastOutlet() {
  return useContext(List);
}
