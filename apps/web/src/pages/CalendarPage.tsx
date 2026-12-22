import { TodayPanel } from '../components/TodayPanel';
import { WorkoutCalendar } from '../components/WorkoutCalendar';

export function CalendarPage() {
  return (
    <div className="space-y-4">
      <WorkoutCalendar />
      <TodayPanel />
    </div>
  );
}
