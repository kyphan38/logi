import PageTitle from '@/components/PageTitle';
import SubTabs from '@/components/SubTabs';

const VIEWS = [
  { href: '/history', label: 'Day' },
  { href: '/analytics', label: 'Week' },
  { href: '/analytics/trend', label: 'Trend' },
  { href: '/analytics/year', label: 'Year' },
];

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PageTitle>History</PageTitle>
      <div className="flex flex-col gap-5 pt-1.5">
        <SubTabs tabs={VIEWS} label="History view" />
        {children}
      </div>
    </>
  );
}
