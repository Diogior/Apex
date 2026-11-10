import { Card, Screen } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

export default function Nutrition() {
  return (
    <Screen title="Nutrition">
      <Card>
        <EmptyState icon="nutrition" title="Coming in step 5" body="Day timeline, macro views, AI log, food search and barcode scan." />
      </Card>
    </Screen>
  );
}
