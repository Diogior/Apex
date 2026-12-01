import { useState } from 'react';

import { GoalCard } from '@/features/dashboard/GoalCard';
import { TargetSheet } from '@/features/dashboard/GoalSheets';
import { useGoal } from '@/features/dashboard/useGoal';
import { useSessionStore } from '@/state/session';
import { BackButton, Screen, Text } from '@/ui';

/** Your goal in full: the target, your pace against it, body fat now and at the target, and this week's calories. */
export default function Goal() {
  const goal = useGoal();
  const unit = useSessionStore((s) => s.unit);
  const [target, setTarget] = useState(false);
  return (
    <>
      <Screen title="Goal" subtitle="Built from what you picked in onboarding" right={<BackButton to="/dashboard" label="Back to Dashboard" />}>
        {goal ? (
          <GoalCard goal={goal} unit={unit} onChangeTarget={() => setTarget(true)} />
        ) : (
          <Text variant="body" tone="secondary">
            Finish setting up your plan to see your goal.
          </Text>
        )}
      </Screen>
      {goal ? <TargetSheet visible={target} onClose={() => setTarget(false)} unit={unit} goal={goal} /> : null}
    </>
  );
}
