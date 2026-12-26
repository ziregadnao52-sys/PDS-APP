import { NextRequest, NextResponse } from 'next/server'
import RunwayML from '@runwayml/sdk'

const runway = new RunwayML({
  accessToken: process.env.RUNWAYML_API_SECRET,
})

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Check if API key is configured
    if (!process.env.RUNWAYML_API_SECRET) {
      return NextResponse.json(
        { 
          error: 'Configuration error', 
          message: 'RUNWAYML_API_SECRET environment variable is not set.' 
        },
        { status: 500 }
      )
    }

    const taskId = params.id

    if (!taskId) {
      return NextResponse.json(
        { error: 'Invalid request', message: 'Task ID is required.' },
        { status: 400 }
      )
    }

    // Retrieve task status from Runway API
    const task = await runway.textToVideo.tasks.retrieve(taskId)

    return NextResponse.json({
      taskId: task.id,
      status: task.status,
      videoUrl: task.output?.[0],
      failure: task.failure,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt
    })

  } catch (error: any) {
    console.error('Error in status route:', error)
    
    if (error?.status === 404) {
      return NextResponse.json(
        { error: 'Not found', message: 'Task not found or has expired.' },
        { status: 404 }
      )
    }

    if (error?.status === 401) {
      return NextResponse.json(
        { 
          error: 'Authentication error', 
          message: 'Invalid Runway API key.' 
        },
        { status: 401 }
      )
    }

    return NextResponse.json(
      { 
        error: 'Status check failed', 
        message: error?.message || 'An unexpected error occurred while checking task status.' 
      },
      { status: 500 }
    )
  }
}
