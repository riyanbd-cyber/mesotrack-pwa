import { redirect } from 'next/navigation';

/** Old address. Setting up now happens on the Diet page. */
export default function OnboardingPage() {
  redirect('/app/diet');
}
