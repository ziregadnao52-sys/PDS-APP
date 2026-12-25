// Runway API Provider Adapter
// This module handles all communication with Runway's video generation API
// API Key is stored server-side only - never exposed to client

interface RunwayConfig {
  apiKey: string;
  apiBase: string;
  model: string;
}

interface VideoGenerationRequest {
  prompt: string;
  duration: number;
  aspectRatio?: '16:9' | '9:16' | '1:1';
  style?: string;
}

interface VideoGenerationResponse {
  jobId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  videoUrl?: string;
  error?: string;
}

// Configuration - reads from environment variables (server-side only)
function getConfig(): RunwayConfig {
  const apiKey = process.env.RUNWAY_API_KEY;
  
  if (!apiKey) {
    throw new Error('RUNWAY_API_KEY environment variable is not set');
  }
  
  return {
    apiKey,
    apiBase: process.env.RUNWAY_API_BASE || 'https://api.runwayml.com/v1',
    model: process.env.RUNWAY_MODEL || 'gen3a_turbo',
  };
}

// Generate video from prompt
export async function generateVideo(
  request: VideoGenerationRequest
): Promise
