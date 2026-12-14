export type ApiStyle = 'gemini' | 'openai-compatible' | 'anthropic' | 'other';

export interface ProviderExtraField {
  key: string;
  label: string;
  placeholder: string;
  defaultValue?: string;
  required?: boolean;
  helpText?: string;
}

export interface ProviderConfig {
  id: string;
  order: number;
  name: string;
  apiStyle: ApiStyle;
  baseUrl: string;
  keyPageUrl: string;
  modelsEndpoint: string;
  fallbackModels: string[];
  extraFields: ProviderExtraField[];
  isLocal?: boolean;
  serverManaged?: boolean;
  unverified?: boolean;
  editableBaseUrl?: boolean;
  corsFriendly?: boolean;
  notes?: string;
}

export interface ProviderSavedProfile {
  apiKey: string;
  selectedModel: string;
  customModel: string;
  useCustomModel: boolean;
  baseUrlOverride: string;
  extraFields: Record<string, string>;
  liveModels?: string[];
}

export interface SavedAISettings {
  activeProviderId: string;
  profiles: Record<string, ProviderSavedProfile>;
}

export type StudyStepId =
  | 'topics'
  | 'summary'
  | 'flashcards'
  | 'quiz'
  | 'revise';

export type StepStatus = 'pending' | 'running' | 'done' | 'error';

export interface StudyStepState {
  id: StudyStepId;
  label: string;
  status: StepStatus;
  detail?: string;
}

export interface StudyTopic {
  title: string;
  explanation: string;
}

export interface StudySummary {
  bullets: string[];
  hundredWordSummary: string;
}

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  topic: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface RevisionConcept {
  concept: string;
  reason: string;
  actionTip: string;
  fromMistake?: boolean;
}

export interface StudyPack {
  id: string;
  createdAt: string;
  sourceTitle: string;
  wordCount: number;
  topics: StudyTopic[];
  summary: StudySummary;
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  reviseFirst: RevisionConcept[];
  revisedFromQuiz?: boolean;
}

export type FlashcardRating = 'knew' | 'again';

export interface QuizProgress {
  answers: Record<string, number>;
  submitted: boolean;
  score: number | null;
}

export interface SavedStudySession {
  notesText: string;
  sourceFileName: string | null;
  pack: StudyPack | null;
  flashcardRatings: Record<string, FlashcardRating>;
  quizProgress: QuizProgress;
}
