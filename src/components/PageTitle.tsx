import type { ReactNode } from 'react';

import TopBar from '@/components/TopBar';

/** The title row of a main tab: 24px on the left, the gear on the right. */
export default function PageTitle({ children }: { children: ReactNode }) {
  return (
    <TopBar>
      <h1 className="text-2xl font-semibold tracking-[-0.01em]">{children}</h1>
    </TopBar>
  );
}
