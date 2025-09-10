'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuthStore } from '@/store/authStore'
import { BarChart3, TrendingUp, Users, Target, Send, Brain } from 'lucide-react'
import Link from 'next/link'
import axios from 'axios'
import { API_URL, ENDPOINTS } from '@/lib/config'

export default function AnalyticsPage() {
  const router = useRouter()
  const { token, isAuthenticated } = useAuthStore()
  const [stats, setStats] = useState<any>(null)
  const [recentCampaigns, setRecentCampaigns] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login')
      return
    }
    fetchAnalytics()
  }, [isAuthenticated])

  const fetchAnalytics = async () => {
    try {
      const [statsRes, campaignsRes] = await Promise.all([
        axios.get(`${API_URL}${ENDPOINTS.CAMPAIGN_STATS}`, {
          headers: { Authorization: `Bearer ${token}` }
        }),
        axios.get(`${API_URL}${ENDPOINTS.CAMPAIGNS}?limit=5`, {
          headers: { Authorization: `Bearer ${token}` }
        })
      ])
      
      setStats(statsRes.data.data)
      setRecentCampaigns(campaignsRes.data.data)
    } catch (error) {
      console.error('Failed to fetch analytics:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const getInsights = async (campaignId: string) => {
    try {
      const response = await axios.post(
        `${API_URL}${ENDPOINTS.AI_CAMPAIGN_INSIGHTS}`,
        { campaignId },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      return response.data.data
    } catch (error) {
      console.error('Failed to get insights:', error)
      return null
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
                <Link href="/segments" className="text-gray-600 hover:text-gray-900">
                  Segments
                </Link>
                <Link href="/campaigns" className="text-gray-600 hover:text-gray-900">
                  Campaigns
                </Link>
                <Link href="/analytics" className="font-medium text-gray-900">
                  Analytics
                </Link>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-900">Analytics Dashboard</h1>
          <p className="text-gray-600 mt-2">Track performance and get AI-powered insights</p>
        </div>

        {isLoading ? (
          <div className="text-center py-12">
            <p className="text-gray-500">Loading analytics...</p>
          </div>
        ) : (
          <>
            {/* Key Metrics */}
            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Campaigns</p>
                    <p className="text-3xl font-bold text-gray-900">{stats?.totalCampaigns || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">All time</p>
                  </div>
                  <div className="bg-primary-100 p-3 rounded-lg">
                    <Send className="w-6 h-6 text-primary-600" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Messages Sent</p>
                    <p className="text-3xl font-bold text-gray-900">{stats?.totalMessagesSent || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Successfully delivered</p>
                  </div>
                  <div className="bg-green-100 p-3 rounded-lg">
                    <TrendingUp className="w-6 h-6 text-green-600" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Active Campaigns</p>
                    <p className="text-3xl font-bold text-gray-900">{stats?.runningCampaigns || 0}</p>
                    <p className="text-xs text-gray-500 mt-1">Currently running</p>
                  </div>
                  <div className="bg-blue-100 p-3 rounded-lg">
                    <BarChart3 className="w-6 h-6 text-blue-600" />
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Avg Delivery Rate</p>
                    <p className="text-3xl font-bold text-gray-900">
                      {stats?.totalCampaigns > 0
                        ? Math.round((stats.totalMessagesSent / (stats.totalCampaigns * 100)) * 100)
                        : 0}%
                    </p>
                    <p className="text-xs text-gray-500 mt-1">Success rate</p>
                  </div>
                  <div className="bg-purple-100 p-3 rounded-lg">
                    <Target className="w-6 h-6 text-purple-600" />
                  </div>
                </div>
              </Card>
            </div>

            {/* Performance Trends */}
            <div className="grid lg:grid-cols-2 gap-6 mb-8">
              <Card className="p-6">
                <h2 className="text-lg font-semibold mb-4">Campaign Performance</h2>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Completed Campaigns</span>
                    <span className="font-semibold">{stats?.completedCampaigns || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Running Campaigns</span>
                    <span className="font-semibold text-blue-600">{stats?.runningCampaigns || 0}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Total Messages</span>
                    <span className="font-semibold">{stats?.totalMessagesSent || 0}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-semibold">AI Insights</h2>
                  <Brain className="w-5 h-5 text-purple-600" />
                </div>
                <div className="space-y-3">
                  <div className="bg-purple-50 rounded-lg p-3">
                    <p className="text-sm text-purple-800">
                      💡 Your campaigns have an average delivery rate of {Math.round((stats?.totalMessagesSent / (stats?.totalCampaigns * 100)) * 100) || 0}%
                    </p>
                  </div>
                  <div className="bg-blue-50 rounded-lg p-3">
                    <p className="text-sm text-blue-800">
                      📈 Consider using AI-powered segmentation for better targeting
                    </p>
                  </div>
                  <div className="bg-green-50 rounded-lg p-3">
                    <p className="text-sm text-green-800">
                      ✨ Personalized messages increase engagement by up to 40%
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Recent Campaigns */}
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">Recent Campaign Performance</h2>
              {recentCampaigns.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-500">No campaigns yet</p>
                  <Link href="/campaigns/new">
                    <Button className="mt-4">Create Your First Campaign</Button>
                  </Link>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Campaign
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Audience
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Sent
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Delivery Rate
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {recentCampaigns.map((campaign: any) => (
                        <tr key={campaign._id}>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="text-sm font-medium text-gray-900">
                              {campaign.name}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                              campaign.status === 'completed'
                                ? 'bg-green-100 text-green-800'
                                : campaign.status === 'running'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-gray-100 text-gray-800'
                            }`}>
                              {campaign.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {campaign.stats.audienceSize}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {campaign.stats.sent}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <span className="text-sm font-medium text-gray-900">
                                {campaign.stats.deliveryRate}%
                              </span>
                              <div className="ml-2 w-16 bg-gray-200 rounded-full h-2">
                                <div
                                  className="bg-primary-600 h-2 rounded-full"
                                  style={{ width: `${campaign.stats.deliveryRate}%` }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </main>
    </div>
  )
}