import { NextRequest, NextResponse } from 'next/server'
import RunwayML from '@runwayml/sdk'

const runway = new RunwayML({
  accessToken: process.env.RUNWAYML_API_SECRET,
})

// Content validation - reject explicit sexual content and graphic violence
function validateContent(prompt: string): { valid: boolean; reason?: string } {
  const lowerPrompt = prompt.toLowerCase()
  
  // Reject explicit sexual content
  const sexualPatterns = [
    'nude', 'naked', 'sex', 'explicit', 'erotic', 'pornographic',
    'sexual', 'intimate', 'sensual', 'seductive'
  ]
  
  // Reject graphic violence
  const violencePatterns = [
    'gore', 'graphic violence', 'blood', 'gory', 'brutal',
    'violent death', 'mutilation', 'dismemberment'
  ]
  
  for (const pattern of sexualPatterns) {
    if (lowerPrompt.includes(pattern)) {
      return { valid: false, reason: 'Content contains explicit sexual material. Please revise your prompt to maintain age-appropriate content.' }
    }
  }
  
  for (const pattern of violencePatterns) {
    if (lowerPrompt.includes(pattern)) {
      return { valid: false, reason: 'Content contains graphic violence. Please revise your prompt to maintain age-appropriate content.' }
    }
  }
  
  return { valid: true }
}

export async function POST(request: NextRequest) {
  try {
    // Check if API key is configured
    if (!process.env.RUNWAYML_API_SECRET) {
      return NextResponse.json(
        { 
          error: 'Configuration error', 
          message: 'RUNWAYML_API_SECRET environment variable is not set. Please configure your Runway API key in .env.local file.' 
        },
        { status: 500 }
      )
    }

    const body = await request.json()
    const { prompt, aspectRatio = '16:9', duration = 5 } = body

    // Validate inputs
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'Prompt is required and must be a non-empty string.' },
        { status: 400 }
      )
    }

    if (prompt.length > 1000) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'Prompt must be less than 1000 characters.' },
        { status: 400 }
      )
    }

    // Validate content safety
    const contentCheck = validateContent(prompt)
    if (!contentCheck.valid) {
      return NextResponse.json(
        { error: 'Content policy violation', message: contentCheck.reason },
        { status: 400 }
      )
    }

    // Validate aspect ratio
    const validAspectRatios = ['16:9', '9:16', '1:1']
    if (!validAspectRatios.includes(aspectRatio)) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'Aspect ratio must be one of: 16:9, 9:16, 1:1' },
        { status: 400 }
      )
    }

    // Validate duration
    if (duration !== 5 && duration !== 10) {
      return NextResponse.json(
        { error: 'Invalid input', message: 'Duration must be 5 or 10 seconds.' },
        { status: 400 }
      )
    }

    // Create video generation task using Runway SDK
    const task = await runway.textToVideo.create({
      model: 'gen3a_turbo',
      promptText: prompt,
      duration: duration,
      ratio: aspectRatio,
    })

    return NextResponse.json({
      taskId: task.id,
      status: task.status,
      message: 'Video generation started successfully.'
    })

  } catch (error: any) {
    console.error('Error in generate route:', error)
    
    // Handle specific Runway API errors
    if (error?.status === 401 || error?.message?.includes('authentication')) {
      return NextResponse.json(
        { 
          error: 'Authentication error', 
          message: 'Invalid Runway API key. Please check your RUNWAYML_API_SECRET configuration.' 
        },
        { status: 401 }
      )
    }
    
    if (error?.status === 403) {
      return NextResponse.json(
        { 
          error: 'Account error', 
          message: 'Your Runway account may not have sufficient credits or permissions. Please check your Runway account status.' 
        },
        { status: 403 }
      )
    }

    if (error?.status === 429) {
      return NextResponse.json(
        { 
          error: 'Rate limit exceeded', 
          message: 'Too many requests. Please try again later.' 
        },
        { status: 429 }
      )
    }

    return NextResponse.json(
      { 
        error: 'Generation failed', 
        message: error?.message || 'An unexpected error occurred while starting video generation.' 
      },
      { status: 500 }
    )
  }
}
