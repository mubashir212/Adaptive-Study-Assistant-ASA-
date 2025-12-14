export enum Role {
  USER = 'user',
  MODEL = 'model'
}

export enum TeachingStyle {
  FORMAL = 'Formal Lecture',
  SOCRATIC = 'Socratic Dialogue',
  ANALOGY = 'Analogy Heavy',
  ELI5 = 'Explain Like I\'m 5',
  CODE_MENTOR = 'Code Mentor'
}

export enum SubscriptionTier {
  FREE = 'Free',
  PRO = 'Pro',
  INSTITUTION = 'Institution'
}

export interface Attachment {
  mimeType: string;
  data: string; // Base64
  fileName?: string;
}

export interface ChatMessage {
  id: string;
  role: Role;
  text: string;
  attachments?: Attachment[];
  timestamp: number;
  isError?: boolean;
}

export interface UserSettings {
  teachingStyle: TeachingStyle;
  subscriptionTier: SubscriptionTier;
  hasSeenOnboarding: boolean;
}