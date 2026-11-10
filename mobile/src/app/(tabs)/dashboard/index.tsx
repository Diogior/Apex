import { Card, Screen } from '@/ui';
import { EmptyState } from '@/ui/EmptyState';

export default function Dashboard() {
  return (
    <Screen title="Dashboard">
      <Card>
        <EmptyState
          icon="dashboard"
          title="Coming in step 6"
          body="Train, Fuel and Track rings, bodyweight, weigh-ins, habits, lifetime stats and medals."
        />
      </Card>
    </Screen>
  );
}
