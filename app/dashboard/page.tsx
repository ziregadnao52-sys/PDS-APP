'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Plus, Film, BookOpen, Users, Video, Sparkles, Trash2, Edit, Play, Download, Check, X, Loader2 } from 'lucide-react'

type Tab = 'story' | 'characters' | 'scenes' | 'screenplay' | 'storyboard' | 'generate'

interface Character {
  id: string
  name: string
  role: string
  description: string
  personality: string
}

interface Scene {
  id: string
  number: number
  title: string
  description: string
  characters: string[]
  duration: number
  status: 'draft' | 'generating' | 'completed' | 'failed'
  videoUrl?: string
}

const GENRES = [
  { value: 'fantasy', label: 'Fantasy', emoji: '🐉' },
  { value: 'sci-fi', label: 'Sci-Fi', emoji: '🚀' },
  { value: 'mystery', label: 'Mystery', emoji: '🔍' },
  { value: 'romance', label: 'Romance', emoji: '💕' },
  { value: 'thriller', label: 'Thriller', emoji: '😨' },
  { value: 'comedy', label: 'Comedy', emoji: '😂' },
  { value: 'drama', label: 'Drama', emoji: '🎭' },
  { value: 'adventure', label: 'Adventure', emoji: '🗺️' },
  { value: 'horror', label: 'Horror', emoji: '👻' },
  { value: 'historical', label: 'Historical', emoji: '🏛️' },
]

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState
