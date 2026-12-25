import Link from 'next/link'
import { Sparkles, Film, BookOpen, Users, Video } from 'lucide-react'

export default function HomePage() {
  return (
    main className="min-h-screen bg-gradient-to-b from-blue-50 to-white">
      {/* Hero Section */}
      div className="container mx-auto px-4 py-16">
        div className="text-center mb-16">
          h1 className="text-5xl font-bold text-gray-900 mb-4">
            AI Story & Video Generator
          /h1>
          p className="text-xl text-gray-600 mb-8">
            Create engaging stories, screenplays, storyboards, and cinematic videos with AI-powered tools
          /p>
          Link 
            href="/dashboard"
            className="inline-flex items-center px-8 py-4 bg-blue-600 text-white text-lg font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-lg"
          >
            Get Started
            Sparkles className="ml-2 h-5 w-5" />
          /Link>
        /div>

        {/* Features Grid */}
        div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 max-w-6xl mx-auto">
          div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
            BookOpen className="h-12 w-12 text-blue-600 mb-4" />
            h3 className="text-xl font-semibold mb-2">Story Creation/
            p className="text-gray-600">
              Generate compelling stories with AI assistance. Choose genres, develop characters, and build engaging narratives.
            /p>
          /div>

          div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
            Film className="h-12 w-12 text-purple-600 mb-4" />
            h3 className="text-xl font-semibold mb-2">Screenplay & Storyboard/
            p className="text-gray-600">
              Convert your story into professional screenplays and visual storyboards automatically.
            /p>
          /div>

          div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
            Users className="h-12 w-12 text-green-600 mb-4" />
            h3 className="text-xl font-semibold mb-2">Character Management/
            p className="text-gray-600">
              Create and manage detailed character profiles with appearances, personalities, and arcs.
            /p>
          /div>

          div className="bg-white p-6 rounded-xl shadow-md border border-gray-200">
            Video className="h-12 w-12 text-orange-600 mb-4" />
            h3 className="text-xl font-semibold mb-2">Video Generation/
            p className="text-gray-600">
              Generate cinematic videos from your scenes using AI video generation technology.
            /p>
          /div>
        /div>

        {/* CTA Section */}
        div className="mt-16 text-center">
          div className="bg-blue-600 rounded-2xl p-12 text-white max-w-4xl mx-auto">
            h2 className="text-3xl font-bold mb-4">
              Ready to Create Your Story?
            /h2>
            p className="text-xl mb-8 opacity-90">
              Start building your cinematic masterpiece today with our AI-powered tools
            /p>
            Link 
              href="/dashboard"
              className="inline-flex items-center px-8 py-4 bg-white text-blue-600 text-lg font-semibold rounded-lg hover:bg-gray-100 transition-colors"
            >
              Open Dashboard
              Sparkles className="ml-2 h-5 w-5" />
            /Link>
          /div>
        /div>

        {/* Safety Notice */}
        div className="mt-12 text-center text-sm text-gray-500">
          p>
            This platform enforces age-appropriate content guidelines. 
            Explicit sexual content and graphic violence are not permitted.
          /p>
        /div>
      /div>
    /main>
  )
}
