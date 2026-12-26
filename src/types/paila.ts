export type NavRoute =
  | 'dashboard'
  | 'goals'
  | 'habits'
  | 'gym'
  | 'jobs'
  | 'music'
  | 'learning'
  | 'health'
  | 'finance'
  | 'reading'
  | 'journal'
  | 'reminders'
  | 'settings'
  | 'admin';

export type GoalCategory = 'Career' | 'Health' | 'Music' | 'Learning' | 'Finance' | 'Personal';
export type Priority = 'low' | 'medium' | 'high';

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  title: string;
  category: GoalCategory;
  targetDate: string;
  progress: number; // 0-100
  priority: Priority;
  status: 'active' | 'completed' | 'paused';
  notes: string;
  milestones: Milestone[];
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  category: GoalCategory;
  targetPerWeek: number;
  completedDates: string[]; // YYYY-MM-DD
  frozenDates?: string[]; // YYYY-MM-DD rest / streak-freeze days
  createdAt: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  weight: string;
  isPR?: boolean;
}

export interface Workout {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  type: 'Push' | 'Pull' | 'Legs' | 'Full Body' | 'Cardio' | 'Core';
  durationMinutes: number;
  exercises: WorkoutExercise[];
  notes: string;
}

export type JobStatus = 'saved' | 'applied' | 'screening' | 'interview' | 'offer' | 'rejected';

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  status: JobStatus;
  appliedDate: string;
  followUpDate: string;
  salary: string;
  url: string;
  notes: string;
}

export type LeadStage = 'identified' | 'connected' | 'chatted' | 'referral' | 'dormant';

export interface NetworkLead {
  id: string;
  name: string;
  company: string;
  role: string;
  stage: LeadStage;
  contactInfo: string;
  lastContacted: string;
  followUpDate: string;
  notes: string;
}

export interface MusicPiece {
  id: string;
  title: string;
  artist: string;
  instrument: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  progress: number; // 0-100
  currentBpm: number;
  targetBpm: number;
  status: 'learning' | 'polishing' | 'mastered';
  lessonNotes: string;
}

export interface PracticeSession {
  id: string;
  date: string; // YYYY-MM-DD
  instrument: string;
  minutes: number;
  focus: string;
  pieceId?: string;
}

export interface LearningModule {
  id: string;
  title: string;
  done: boolean;
}

export interface LearningTrack {
  id: string;
  title: string;
  provider: string;
  category: string;
  targetDate: string;
  hoursLogged: number;
  resourceUrl: string;
  modules: LearningModule[];
  notes: string;
}

export interface HealthLog {
  date: string; // YYYY-MM-DD
  waterGlasses: number;
  sleepHours: number;
  sleepQuality: number; // 1-5
  energy: number; // 1-5
  mood: number; // 1-5
  steps: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  currentAmount: number;
  targetAmount: number;
  targetDate: string;
  category: string;
}

export interface FinanceTransaction {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  recurring?: boolean;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  genre: string;
  status: 'reading' | 'want' | 'finished';
  currentPage: number;
  totalPages: number;
  rating: number; // 0-5
  notes: string;
}

export interface JournalEntry {
  id: string;
  date: string; // YYYY-MM-DD
  kind: 'daily' | 'weekly';
  mood: number; // 1-5
  gratitude: string;
  win: string;
  nextStep: string;
  content: string;
  tags: string[];
}

export interface Reminder {
  id: string;
  title: string;
  category: GoalCategory | 'Reminder';
  dueDate: string; // YYYY-MM-DD
  dueTime: string; // HH:mm
  priority: Priority;
  recurrence: 'none' | 'daily' | 'weekly' | 'monthly';
  done: boolean;
  notes: string;
  smsAlert?: boolean;
}

export type AppLanguage = 'en' | 'ne';
export type AppTheme = 'light' | 'dark';

export interface Announcement {
  message: string;
  tone: 'info' | 'sage' | 'amber';
  active: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface UserSettings {
  name: string;
  dailyWaterTarget: number;
  dailySleepTarget: number;
  weeklyWorkoutTarget: number;
  weeklyMusicMinutesTarget: number;
  currencySymbol: string;
  phoneNumber?: string;
  defaultSmsAlerts?: boolean;
  ntfyTopic?: string;
  theme?: AppTheme;
  language?: AppLanguage;
  timezone?: string;
  timeFormat?: '12h' | '24h';
  categoryBudgets?: Record<string, number>;
}

export interface PailaState {
  version: number;
  settings: UserSettings;
  goals: Goal[];
  habits: Habit[];
  workouts: Workout[];
  jobs: JobApplication[];
  leads: NetworkLead[];
  musicPieces: MusicPiece[];
  practiceSessions: PracticeSession[];
  learningTracks: LearningTrack[];
  healthLogs: HealthLog[];
  savingsGoals: SavingsGoal[];
  transactions: FinanceTransaction[];
  books: Book[];
  journalEntries: JournalEntry[];
  reminders: Reminder[];
}
