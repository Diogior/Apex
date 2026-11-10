import { Redirect } from 'expo-router';

// Onboarding (step 4) will decide where a new user lands. Until then, open on Workout.
export default function Index() {
  return <Redirect href="/workout" />;
}
