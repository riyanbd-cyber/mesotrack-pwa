import type { Metadata } from 'next';
import TextPage, { type Part } from '@/components/TextPage';

export const metadata: Metadata = { title: 'Terms' };

const PARTS: Part[] = [
  { title: 'Not medical advice', text: [
    'Calorie targets, meals and workouts here are general estimates. Talk to a doctor before you start if you\'re pregnant, have a health condition, have had an eating disorder, or take medicine that affects your weight or heart.',
    'Stop and get help if you feel pain, dizziness or shortness of breath while training.',
  ] },
  { title: 'Your account', text: ['Keep your password to yourself and enter your own information. Don\'t use the app to harm, harass or mislead anyone, or try to reach other people\'s data.'] },
  { title: 'Coaching', text: [
    'We approve coaches before they can take clients, based on a certificate, international achievements or a talk with them. Their page says which. Approval isn\'t a guarantee of their work. Coaches are independent. They set their own fees and are responsible for the advice they give.',
    'Coaches aren\'t doctors or therapists, on a video call or anywhere else. For an illness, an injury or a mental health problem, see a professional.',
    'You pay your coach directly, for example with bKash. The transaction ID you enter only helps your coach find your payment. Meso & Diet doesn\'t take or hold the money, so refunds are between you and your coach.',
  ] },
  { title: 'The app', text: ['We work to keep the app running and your data safe, but we can\'t promise it will never have errors or downtime. We may change these terms, and the date above shows when they last changed.'] },
];

export default function TermsPage() {
  return <TextPage title="Terms" updated="30 December 2026" parts={PARTS} />;
}
