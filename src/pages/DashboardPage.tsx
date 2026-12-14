import { useEffect, useState } from 'react';
import { Feedback } from '../components/Feedback';
import { FiberCard, VegetableCard } from '../components/FoodCards';
import { FoodList } from '../components/FoodList';
import { FoodSheet } from '../components/FoodSheet';
import { ReminderCard } from '../components/ReminderCard';
import { WaterCard } from '../components/WaterCard';
import { useAppData } from '../hooks/useAppData';
import { dayProgressFraction } from '../utils/date';

export function DashboardPage() {
  const { profile } = useAppData();
  const [sheet, setSheet] = useState<null | 'vegetable' | 'all'>(null);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  if (!profile) return null;
  const dayFraction = dayProgressFraction(now, profile.wakeTime, profile.sleepTime);

  return (
    <main className="page">
      <ReminderCard />
      <Feedback dayFraction={dayFraction} />
      <WaterCard />
      <VegetableCard dayFraction={dayFraction} onAdd={() => setSheet('vegetable')} />
      <FiberCard onAdd={() => setSheet('all')} />
      <FoodList />
      <FoodSheet open={sheet !== null} initialFilter={sheet ?? 'all'} onClose={() => setSheet(null)} />
    </main>
  );
}
