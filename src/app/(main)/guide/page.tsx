// logi - In-app guide. Plain English, one block per feature.
// Keep it in sync when a feature changes.

import Link from 'next/link';

import TopBar from '@/components/TopBar';

type Block = { title: string; lines: string[] };

const BLOCKS: Block[] = [
  {
    title: 'Three tabs',
    lines: [
      'Today is for now: start, stop, tick the routine, log bedtime.',
      'History looks back: Day, Week, Trend and Year.',
      'Plan looks forward: Targets, Schedule, Routine and Dates.',
      'Speak sits next to the tabs on every page.',
    ],
  },
  {
    title: 'The day',
    lines: [
      'A logi day runs from 04:00 to 04:00. Work until 1 am still counts for the day before.',
      'A session belongs to the day it started.',
      'A week has 89 tracked hours. Sleep is not one of them.',
      'The Day strip on Today shows it all: solid is done, dashed is planned, the line is now.',
    ],
  },
  {
    title: 'Start and stop',
    lines: [
      'Today has four buttons: Learn, Work, Fitness, Leisure. One tap starts a session. No confirm.',
      'The number on each button is what you did today against its target.',
      'Tap Stop to finish the running session. Undo stays for 5 seconds.',
      'Hold a button to pick when it started: a few minutes ago, an exact time, or "After" to plan it for later.',
      'Start links: opening /now?start=learn starts Learn at once, with the same 5-second Undo. Use work, fitness or leisure the same way. Add &label=gym to name it. Settings lists the 4 links to copy, for iPhone Shortcuts or the Home Screen.',
    ],
  },
  {
    title: 'Voice',
    lines: [
      'Hold Speak, talk, then let go. Or tap Speak to start and tap again to stop. logi shows what it heard before saving.',
      'Past blocks: "Gym from 6 to 7:30".',
      'Until now: "I studied from 8 until now" saves a finished block that ends now.',
      'Still going: "I have been reading since 7" starts a running session.',
      'Only a length: "I studied for 2 hours" ends now. "Ran 30 minutes, finished 10 minutes ago" works too.',
      'Other days: "Last Saturday I read from 9 to 11". Up to 7 days back.',
      'Past midnight: "Worked from 10 PM to 1 AM" is one block.',
      'Later: "Start studying in 10 minutes" or "Gym at 6" plans it.',
      'Switch: "Stop work and start the gym". Break: "Taking a break". Resume: "Back to work".',
      'Fix: "No, that was learning" or "The gym yesterday ended at 8". An older record asks first.',
      'Delete: "Delete the last one" or "Remove yesterday\'s gym". It always asks first, and Undo brings it back.',
      'If a new block overlaps a saved one, the card says so before you save.',
      'Several at once: "Worked 8 to 12, gym 6 to 7, then studied until now". You get a "Log these?" list. Untick what you do not want, then Save. One Undo removes them all.',
      'An item that cannot be saved is shown faint, with the reason. Add it by hand with Add on History.',
      'In that list, fix and delete are never saved, and stop only ends a running one. Say those on their own.',
      'Bedtime: "Yesterday I slept at 11:30" or "I went to bed at 1 last night".',
      'Wake-up time is not tracked.',
    ],
  },
  {
    title: 'Bedtime',
    lines: [
      'The Bedtime row on Today shows last night. Tap it to set or change the time for the last two nights.',
      'For an older night, open History, pick the day, and tap Bedtime there.',
      'After you log tonight\'s bedtime, a Today screen opens: hours per category against the target, routine done, and tomorrow\'s events.',
      'From 20:00, the word today next to Bedtime opens it again.',
      'Bedtime reminder: in Settings, set your wake time and hours of sleep. logi works out the bedtime. 30 minutes before, a push arrives and a faint line shows on Today. No reminder once bedtime is logged. Turn it off in Settings.',
    ],
  },
  {
    title: 'Routine',
    lines: [
      'Today\'s routine sits under the buttons on Today. It shows the next item. Show all opens the whole day.',
      'Tap an item to tick it. Tap again to untick.',
      'An item with a category has Start. When its planned time is up, logi asks "Done?". Yes stops it and ticks it. Not yet adds more time.',
      'Edit it on Plan, under Routine. Pick a weekday, or All. Change order shows the arrows.',
    ],
  },
  {
    title: 'History: Day',
    lines: [
      'Pick a day at the top. The arrows change the week. Tap the week in the middle for a calendar.',
      'Two columns to scale: Plan on the left, Did on the right. Tap a Did block to change or delete it.',
      'Add is for a block you forgot.',
      'The line under the columns names the biggest gap between plan and day.',
      'Below: bedtime, and each category against its target.',
    ],
  },
  {
    title: 'History: Week, Trend, Year',
    lines: [
      'Week: hours so far against the 89, each day as a column, each category against its target.',
      'By hour uses clock time, not the 04:00 day.',
      'Notes come last. They point out what to notice this week.',
      'Export downloads your data. Pick "All time" for a full backup.',
      'Trend: hours a week for each category, over 6, 12 or 26 weeks. Tap a bar to read that week. Bedtimes are below.',
      'Year: one cell a day, stronger means more hours. Totals, usual bedtime, best and lowest month are below.',
    ],
  },
  {
    title: 'Plan: Targets',
    lines: [
      'Set the hours for each category this week. The total is always 89 hours, so adding to one takes from another.',
      'Tap + or - to move one hour, then Save. Change picks a ready-made week.',
      'The small lock next to a category keeps its hours fixed.',
      'Weekly review opens three screens you swipe sideways.',
      'On Today, a review line shows from Sunday 19:00 until the end of Tuesday.',
    ],
  },
  {
    title: 'Plan: Schedule',
    lines: [
      'Your usual week as time blocks. Tap a day to edit its blocks.',
      'One plan for Mon-Fri, one for Saturday, one for Sunday.',
      'Today and History compare the day with it.',
    ],
  },
  {
    title: 'Plan: Dates',
    lines: [
      'Add a date to count down to. The time is optional.',
      'The nearest one comes first. Tap one to change or remove it.',
    ],
  },
  {
    title: 'mora',
    lines: [
      'Play in mora starts a session in logi. Pause or Stop in either app ends it.',
    ],
  },
  {
    title: 'Settings',
    lines: [
      'Reminders on the lock screen: checks at 06:15 and 20:45, and a Sunday wrap-up. On iPhone, add logi to the Home Screen first.',
      'Bedtime reminder: wake time and hours of sleep. On or off.',
      'Start links: the 4 links that start a category at once. Copy copies one.',
      'Saved AI notes can be deleted for good. Your records stay.',
      'Restore brings back records from an export file.',
      'Theme: system, light or dark.',
    ],
  },
  {
    title: 'Shortcuts',
    lines: [
      'For a keyboard.',
      'Esc: close the open panel.',
      'Enter or Space on a routine item: tick or untick it. Tab moves between items.',
      'Tab moves between buttons, Enter presses one.',
    ],
  },
];

export default function GuidePage() {
  return (
    <div className="flex flex-col gap-6 pb-8">
      <TopBar>
        <h1 className="text-2xl font-semibold tracking-tight">Guide</h1>
      </TopBar>

      {BLOCKS.map((b) => (
        <section key={b.title} className="flex flex-col gap-2">
          <h2 className="text-sm font-medium text-ink">{b.title}</h2>
          <ul className="flex flex-col gap-1.5">
            {b.lines.map((line) => (
              <li key={line} className="text-[15px] leading-relaxed text-ink-soft">
                {line}
              </li>
            ))}
          </ul>
        </section>
      ))}

      <Link href="/settings" className="text-[13px] text-ink-soft hover:text-ink active:text-ink">
        Back to Settings
      </Link>
    </div>
  );
}
