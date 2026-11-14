import { LegalPage } from '@/features/more/LegalPage';

const SECTIONS = [
  {
    heading: 'What APEX keeps',
    body: 'Your profile, workouts, food log, weigh-ins, check-ins and settings. They are saved on your phone, and copied to your account when you are signed in so you can restore them on another device.',
  },
  {
    heading: 'Where it is stored',
    body: 'Account data lives with our cloud provider, Firebase, and is tied to your sign-in. Only you can read it through the app.',
  },
  {
    heading: 'AI features',
    body: 'When you ask the AI to log a meal or read a nutrition label, the text or photo you send goes through our server to an AI model so it can answer. It is used to give you that answer.',
  },
  {
    heading: 'Food lookups',
    body: 'Searching foods and scanning barcodes sends the search or the barcode number, not your name or profile, to public food databases through our server.',
  },
  {
    heading: 'Camera and notifications',
    body: 'The camera is used only to scan barcodes and labels. Notifications are used only for the reminders you turn on, and you can turn them off at any time.',
  },
  {
    heading: 'Your choices',
    body: 'You can edit or delete entries in the app. Signing out leaves your data in your account. Deleting your account and data will be available from this screen.',
  },
];

export default function Privacy() {
  return <LegalPage title="Privacy" sections={SECTIONS} />;
}
