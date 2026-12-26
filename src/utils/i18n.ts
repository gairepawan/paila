import { AppLanguage, NavRoute } from '../types/paila';
import { getHourInTimezone, getSyncedNow } from './dates';

export const NAV_LABELS: Record<AppLanguage, Record<NavRoute, string>> = {
  en: {
    dashboard: 'Today',
    reminders: 'Reminders',
    goals: 'Personal Goals',
    habits: 'Habits & Streaks',
    gym: 'Gym Tracker',
    jobs: 'Jobs & Leads',
    music: 'Music Lessons',
    learning: 'Learning & Certs',
    health: 'Health & Sleep',
    finance: 'Finance & Savings',
    reading: 'Reading & Books',
    journal: 'Journal & Review',
    settings: 'Settings & Backup',
    admin: 'Admin Portal',
  },
  ne: {
    dashboard: 'आज',
    reminders: 'सम्झनाहरू',
    goals: 'व्यक्तिगत लक्ष्य',
    habits: 'बानी र निरन्तरता',
    gym: 'व्यायाम / जिम',
    jobs: 'जागिर र सम्पर्क',
    music: 'संगीत अभ्यास',
    learning: 'सिकाइ र प्रमाणपत्र',
    health: 'स्वास्थ्य र निद्रा',
    finance: 'बचत र खर्च',
    reading: 'पुस्तक अध्ययन',
    journal: 'डायरी र समीक्षा',
    settings: 'सेटिङ र ब्याकअप',
    admin: 'एडमिन पोर्टल',
  },
};

export const GROUP_LABELS: Record<AppLanguage, { daily: string; core: string; growth: string }> = {
  en: {
    daily: 'Daily',
    core: 'Core Life',
    growth: 'Growth & Balance',
  },
  ne: {
    daily: 'दैनिक',
    core: 'मुख्य जीवन',
    growth: 'विकास र सन्तुलन',
  },
};

export const COPY: Record<AppLanguage, {
  goodMorning: string;
  goodAfternoon: string;
  goodEvening: string;
  goodNight: string;
  taglineShort: string;
  checkInTitle: string;
  checkInSubtitle: string;
  morningFocus: string;
  eveningWin: string;
  eveningGratitude: string;
  saveCheckIn: string;
  searchPlaceholder: string;
  previewBanner: string;
  signIn: string;
  signUp: string;
  createAccount: string;
  signOut: string;
  more: string;
  quickAdd: string;
  dailySteps: string;
  dailyStepsSub: string;
  activeGoals: string;
}> = {
  en: {
    goodMorning: 'Good morning',
    goodAfternoon: 'Good afternoon',
    goodEvening: 'Good evening',
    goodNight: 'Good night',
    taglineShort: 'Small steps. A meaningful life. One step at a time.',
    checkInTitle: '60-Second Daily Check-In',
    checkInSubtitle: 'One calm moment to set your focus or close the day.',
    morningFocus: "Today's single most meaningful step",
    eveningWin: 'One win from today (big or small)',
    eveningGratitude: 'One thing you feel grateful for',
    saveCheckIn: 'Save Check-In',
    searchPlaceholder: 'Jump to a page or search your items...',
    previewBanner: 'Previewing Paila with sample entries. Sign in or create a free account to start your own blank journey.',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    createAccount: 'Create Account',
    signOut: 'Sign out',
    more: 'More',
    quickAdd: 'Quick Add',
    dailySteps: 'Daily Steps',
    dailyStepsSub: "Check off today's small habits.",
    activeGoals: 'Active Goals',
  },
  ne: {
    goodMorning: 'शुभ प्रभात',
    goodAfternoon: 'शुभ अपराह्न',
    goodEvening: 'शुभ सन्ध्या',
    goodNight: 'शुभ रात्री',
    taglineShort: 'साना पाइलाहरू। अर्थपूर्ण जीवन। एक पटकमा एक पाइला।',
    checkInTitle: '६०-सेकेन्ड दैनिक चेक-इन',
    checkInSubtitle: 'आजको प्राथमिकता तय गर्न वा दिन शान्तसँग समापन गर्न।',
    morningFocus: 'आजको एक मुख्य पाइला',
    eveningWin: 'आजको एउटा उपलब्धि (सानो वा ठूलो)',
    eveningGratitude: 'आज कृतज्ञ महसुस भएको कुरा',
    saveCheckIn: 'चेक-इन सुरक्षित गर्नुहोस्',
    searchPlaceholder: 'पृष्ठ वा विवरण खोज्नुहोस्...',
    previewBanner: 'नमूना विवरण सहित पाइला हेर्दै हुनुहुन्छ। आफ्नो खाली यात्रा सुरु गर्न खाता बनाउनुहोस्।',
    signIn: 'साइन इन',
    signUp: 'साइन अप',
    createAccount: 'खाता बनाउनुहोस्',
    signOut: 'साइन आउट',
    more: 'थप',
    quickAdd: 'छिटो थप्नुहोस्',
    dailySteps: 'दैनिक पाइलाहरू',
    dailyStepsSub: 'आजका साना बानीहरू चिन्ह लगाउनुहोस्।',
    activeGoals: 'सक्रिय लक्ष्यहरू',
  },
};

export function getLocalizedGreeting(lang: AppLanguage, date: Date = getSyncedNow()): string {
  const h = getHourInTimezone(date);
  if (h < 12) return COPY[lang].goodMorning;
  if (h < 17) return COPY[lang].goodAfternoon;
  if (h < 21) return COPY[lang].goodEvening;
  return COPY[lang].goodNight;
}
