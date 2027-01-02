import type { Metadata } from 'next';
import TextPage, { type Part } from '@/components/TextPage';

export const metadata: Metadata = { title: 'Privacy' };

const PARTS: Part[] = [
  { title: 'What we keep', text: [
    'Your email address, and what you enter: workouts, meals, weight, measurements and goals, and your district if you use Ramadan mode. If you use coaching, also your name, contact details, messages, your answers to the starting questions (injuries, health conditions, foods you avoid and how you train), notes you write on exercises, weekly check-ins (weight, energy, sleep, hunger, any pain or notes you add, and the four pictures of you), the cheat meals you send your coach, the video calls you book and what you write about them, the payments your coach writes down and any bKash transaction IDs you send. If you\'re a coach, also the bKash number you add and what you send to be approved: your certificate or achievement, experience and contact details. Only the people who run Meso & Diet see that and any photo, and we delete the photo once we\'ve decided. Clients see how you were approved, with the name of your certificate or achievement and who gave it. If you send feedback, we keep your message and it\'s emailed to us with your email address, so we can answer you.',
    'If you sign in with Google, we also receive your name and profile picture from Google. We never see your Google password.',
    'Some of it is also kept in your browser, so the app works with a weak connection. If you use the diet planner without an account, it stays only on your device.',
  ] },
  { title: 'What we use it for', text: ['To run the app for you. We don\'t sell your information or use it for advertising.'] },
  { title: 'Who can see it', text: [
    'You, and your coach if you have one. A coach sees your workouts, meals, weight, body stats, starting answers, exercise notes and check-ins only after you ask to join and they accept. When either of you stops, their access ends straight away. They keep their own record of your name, contact details, goal and payments. A coach\'s bKash number is shown to signed-in people who open their page to join, and to their clients.',
    'Our service providers store and deliver the app: Supabase holds the accounts and data, Vercel runs the website, and Resend sends our emails. Video calls happen on Google Meet, under Google\'s own rules. We don\'t see or record them. The people who run Meso & Diet can access the database when that\'s needed to keep it working.',
  ] },
  { title: 'Plate photos', text: ['If you take a photo of your plate, we make it smaller, remove hidden details such as the location, and send it to Anthropic, the AI company that reads it for us. We don\'t send your name or email with it, and we don\'t keep the photo, unless you send it to your coach as a cheat meal. Anthropic may keep it for a limited time under its own rules. We only count how many photos you\'ve used. Please keep people\'s faces out of the picture.'] },
  { title: 'Cheat meal pictures', text: ['If you send your coach a picture of a cheat meal, it\'s stored privately, for you and your coach only. We take out hidden details such as the location. Your coach can\'t open it after 30 days, and we delete it the next time you open your diet after that. All of them are deleted with your account.'] },
  { title: 'Alerts', text: ['If you turn on alerts, we keep a locked address for your phone so we can send them. They go through the alert service of your phone or browser (Apple, Google, Microsoft or Mozilla), which can\'t read them. You can turn them off in your phone\'s settings.'] },
  { title: 'Check-in pictures', text: ['Check-in pictures are only for people aged 18 or over. They are stored privately and never shown in public. You can see them, and so can your coach while they coach you. We take out hidden details such as the location. You can delete them week by week under Progress, and they are all deleted with your account.'] },
  { title: 'Cookies and visits', text: ['We only use the cookies needed to keep you signed in. We count visits to each page without cookies, so we can see what people use. The count isn\'t linked to your account.'] },
  { title: 'Your choices', text: ['In Profile you can download your data or delete your account. Deleting it removes your workouts, diet, messages, check-ins, check-in pictures, food pictures and call bookings for good. A coach you worked with keeps the payments they wrote down, including your name.'] },
];

export default function PrivacyPage() {
  return <TextPage title="Privacy" updated="2 January 2027" parts={PARTS} />;
}
