// Core type definitions for AI Story & Cinematic Video Generator

export type Genre = 
  | 'fantasy'
  | 'sci-fi'
  | 'mystery'
  | 'romance'
  | 'thriller'
  | 'horror'
  | 'comedy'
  | 'drama'
  | 'adventure'
  | 'historical';

export interface Character {
  id: string;
  name: string;
  role: 'protagonist' | 'antagonist' | 'supporting' | 'minor';
  age?: number;
  gender?: string;
  appearance: string;
  personality: string;
  backstory?: string;
  characterArc?: string;
}

export interface Scene {
  id: string;
  sceneNumber: number;
  title: string;
  location: string;
  timeOfDay: 'dawn' | 'morning' | 'noon' | 'afternoon' | 'dusk' | 'night';
  characters: string[]; // character IDs
  action: string;
  dialogue?: string;
  mood: string;
  cameraAngle?: string;
  duration?: number; // in seconds
  generatedVideoUrl?: string;
  generationStatus: 'pending' | 'generating' | 'completed' | 'failed';
}

export interface Story {
  id: string;
  title: string;
  genre: Genre;
  logline: string;
  synopsis: string;
  theme?: string;
  targetAudience: 'all-ages' | 'teen' | 'mature';
  characters: Character[];
  scenes: Scene[];
  screenplay?: string;
  createdAt: string;
  updatedAt: string;
  status: 'draft' | 'in-progress' | 'completed';
}

export interface GenerationJob {
  id: string;
  storyId: string;
  sceneId?: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress: number; // 0-100
  videoUrl?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

export interface SafetyCheck {
  passed: boolean;
  violations: string[];
  suggestions?: string[];
}

export type ContentRating = 'G' | 'PG' | 'PG-13' | 'R';

export interface Storyboard {
  id: string;
  storyId: string;
  sceneId: string;
  panels: StoryboardPanel[];
}

export interface StoryboardPanel {
  id: string;
  panelNumber: number;
  description: string;
  cameraAngle: string;
  characters: string[];
  dialogue?: string;
  notes?: string;
}

export interface VideoGenerationRequest {
  sceneId: string;
  prompt: string;
  duration: number;
  style?: string;
  aspectRatio?: '16:9' | '9:16' | '1:1';
}

export interface VideoGenerationResponse {
  jobId: string;
  status: string;
  videoUrl?: string;
}
