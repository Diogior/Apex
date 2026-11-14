import { LegalPage } from '@/features/more/LegalPage';

const SECTIONS = [
  {
    heading: 'Using APEX',
    body: 'APEX gives training, nutrition and tracking tools for general fitness. By using it you agree to these terms.',
  },
  {
    heading: 'Not medical advice',
    body: 'Programs, calorie targets and AI answers are guidance, not medical advice. Talk to a doctor before you change how you train or eat, especially if you have a health condition or an injury. Stop if something hurts.',
  },
  {
    heading: 'Your account',
    body: 'Keep your sign-in details safe. You are responsible for what happens under your account.',
  },
  {
    heading: 'AI answers can be wrong',
    body: 'Food estimates and label readings are estimates. Check them before you rely on them.',
  },
  {
    heading: 'Changes',
    body: 'Features, plans and these terms may change as the app grows. We will update this page when they do.',
  },
];

export default function Terms() {
  return <LegalPage title="Terms" sections={SECTIONS} />;
}
