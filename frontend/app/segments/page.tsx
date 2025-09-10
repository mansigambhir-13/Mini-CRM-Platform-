'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuthStore } from '@/store/authStore'
import { Target, Plus, Users, RefreshCw } from 'lucide-react'
import Link from 'next/link'
import axios from 'axios'
import { API_URL, ENDPOINTS } from '@/lib/config'

interface Segment {
  _id: string
  name: string
  description?: string
  audienceSize: number
  lastCalculated: string
  createdAt: string
  naturalLanguageQuery?: string
}

export default function SegmentsPage() {
  const router = useRouter()
  const { token, isAuthenticated } = useAuthStore()
  const [segments, setSegments] = useState<Segment[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    fetchSegments()
  }, [isAuthenticated])

  const fetchSegments = async () => {
    try {
      const response = await axios.get(`${API_URL}${ENDPOINTS.SEGMENTS}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setSegments(response.data.data)
    } catch (error) {
      console.error('Failed to fetch segments:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const refreshAudience = async (segmentId: string) => {
    try {
      await axios.post(
        `${API_URL}${ENDPOINTS.SEGMENTS}/${segmentId}/refresh`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      )
      fetchSegments()
    } catch (error) {
      console.error('Failed to refresh segment:', error)
    }
  }

  if (!isAuthenticated) return null

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center space-x-8">
              <Link href="/" className="text-2xl font-bold text-primary-600">
                Mini CRM
              </Link>
              <div className="flex space-x-4">
                <Link href="/customers" className="text-gray-600 hover:text-gray-900">
                  Customers
                </Link>
                <Link href="/segments" className="font-medium text-gray-900">
                  Segments
                </Link>
                <Link href="/campaigns" className="text-gray-600 hover:text-gray-900">
                  Campaigns
                </Link>
                <Link href="/analytics" className="text-gray-600 hover:text-gray-900">
                  Analytics
                </Link>
              </div>
            </div>
            <Link href="/segments/new">
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                New Segment
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Audience Segments</h1>
          <p className="text-gray-600 mt-2">Create and manage customer segments for targeted campaigns</p>
        </div>

        {isLoading ? (
          <Card className="p-8">
            <div className="text-center">
              <p className="text-gray-500">Loading segments...</p>
            </div>
          </Card>
        ) : segments.length === 0 ? (
          <Card className="p-12">
            <div className="text-center">
              <Target className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-500 mb-4">No segments created yet</p>
              <Link href="/segments/new">
                <Button>Create Your First Segment</Button>
              </Link>
            </div>
          </Card>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {segments.map((segment) => (
              <Card key={segment._id} className="p-6 hover:shadow-lg transition-shadow">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">{segment.name}</h3>
                    {segment.description && (
                      <p className="text-sm text-gray-600 mt-1">{segment.description}</p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => refreshAudience(segment._id)}
                    title="Refresh audience size"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500">Audience Size</span>
                    <div className="flex items-center">
                      <Users className="w-4 h-4 text-primary-500 mr-1" />
                      <span className="font-semibold text-primary-600">
                        {segment.audienceSize}
                      </span>
                    </div>
                  </div>

                  {segment.naturalLanguageQuery && (
                    <div className="bg-purple-50 rounded-lg p-3">
                      <p className="text-xs text-purple-600 font-medium mb-1">AI Generated</p>
                      <p className="text-sm text-purple-800">
                        "{segment.naturalLanguageQuery}"
                      </p>
                    </div>
                  )}

                  <div className="text-xs text-gray-500">
                    Last updated: {new Date(segment.lastCalculated).toLocaleDateString()}
                  </div>
                </div>

                <div className="flex gap-2 mt-4 pt-4 border-t">
                  <Link href={`/campaigns/new?segmentId=${segment._id}`} className="flex-1">
                    <Button variant="outline" size="sm" className="w-full">
                      Create Campaign
                    </Button>
                  </Link>
                  <Button variant="ghost" size="sm">
                    View Details
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}