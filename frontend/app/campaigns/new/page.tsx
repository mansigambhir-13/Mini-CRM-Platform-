'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuthStore } from '@/store/authStore'
import { Brain, Send, Users, Calendar } from 'lucide-react'
import axios from 'axios'
import { API_URL, ENDPOINTS } from '@/lib/config'
import { toast } from '@/components/ui/Toaster'

interface Segment {
  _id: string
  name: string
  audienceSize: number
}

export default function NewCampaignPage() {
  const router = useRouter()
  const { token } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [segments, setSegments] = useState<Segment[]>([])
  const [messageVariants, setMessageVariants] = useState<any[]>([])
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    segmentId: '',
    message: '',
    objective: '',
    tone: 'friendly',
    includeOffer: true,
  })

  useEffect(() => {
    fetchSegments()
  }, [])

  const fetchSegments = async () => {
    try {
      const response = await axios.get(`${API_URL}${ENDPOINTS.SEGMENTS}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      setSegments(response.data.data)
    } catch (error) {
      console.error('Failed to fetch segments:', error)
    }
  }

  const handleAISuggestions = async () => {
    if (!formData.objective || !formData.segmentId) {
      toast({
        title: 'Missing Information',
        description: 'Please select a segment and enter an objective',
        type: 'warning'
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await axios.post(
        `${API_URL}${ENDPOINTS.AI_SUGGEST_MESSAGE}`,
        {
          objective: formData.objective,
          segmentId: formData.segmentId,
          tone: formData.tone,
          includeOffer: formData.includeOffer,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      
      setMessageVariants(response.data.data.variants)
      if (response.data.data.variants.length > 0) {
        setFormData({ ...formData, message: response.data.data.variants[0].message })
      }
    } catch (error) {
      console.error('Failed to get AI suggestions:', error)
      toast({
        title: 'Error',
        description: 'Failed to generate message suggestions',
        type: 'error'
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.name || !formData.segmentId || !formData.message) {
      toast({
        title: 'Missing Fields',
        description: 'Please fill in all required fields',
        type: 'warning'
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await axios.post(
        `${API_URL}${ENDPOINTS.CAMPAIGNS}`,
        {
          name: formData.name,
          description: formData.description,
          segmentId: formData.segmentId,
          message: formData.message,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      
      toast({
        title: 'Campaign Launched!',
        description: 'Your campaign is now running',
        type: 'success'
      })
      
      // Auto-tag the campaign
      try {
        await axios.post(
          `${API_URL}${ENDPOINTS.AI_AUTO_TAG}`,
          { campaignId: response.data.data._id },
          { headers: { Authorization: `Bearer ${token}` } }
        )
      } catch (tagError) {
        console.error('Failed to auto-tag campaign:', tagError)
      }
      
      router.push('/campaigns')
    } catch (error) {
      console.error('Failed to create campaign:', error)
      toast({
        title: 'Error',
        description: 'Failed to create campaign',
        type: 'error'
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-2xl font-bold text-gray-900">Create Campaign</h1>
            <Button variant="outline" onClick={() => router.push('/campaigns')}>
              Back to Campaigns
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Campaign Details */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Campaign Details</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Campaign Name *
                </label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Holiday Sale Campaign"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Description
                </label>
                <Input
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of your campaign"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Target Segment *
                </label>
                <Select
                  value={formData.segmentId}
                  onChange={(e) => setFormData({ ...formData, segmentId: e.target.value })}
                  required
                >
                  <option value="">Select a segment...</option>
                  {segments.map(segment => (
                    <option key={segment._id} value={segment._id}>
                      {segment.name} ({segment.audienceSize} customers)
                    </option>
                  ))}
                </Select>
                {!segments.length && (
                  <p className="text-sm text-gray-500 mt-2">
                    No segments available. <a href="/segments/new" className="text-primary-600 hover:underline">Create one first</a>
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* AI Message Generator */}
          <Card className="p-6">
            <div className="flex items-center mb-4">
              <Brain className="w-5 h-5 text-purple-600 mr-2" />
              <h2 className="text-lg font-semibold">AI Message Generator</h2>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Campaign Objective
                </label>
                <Input
                  value={formData.objective}
                  onChange={(e) => setFormData({ ...formData, objective: e.target.value })}
                  placeholder="e.g., bring back inactive users, promote new product"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tone
                  </label>
                  <Select
                    value={formData.tone}
                    onChange={(e) => setFormData({ ...formData, tone: e.target.value })}
                  >
                    <option value="formal">Formal</option>
                    <option value="casual">Casual</option>
                    <option value="friendly">Friendly</option>
                    <option value="urgent">Urgent</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Include Offer
                  </label>
                  <Select
                    value={formData.includeOffer ? 'yes' : 'no'}
                    onChange={(e) => setFormData({ ...formData, includeOffer: e.target.value === 'yes' })}
                  >
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </Select>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleAISuggestions}
                disabled={isLoading || !formData.segmentId}
                variant="outline"
              >
                <Brain className="w-4 h-4 mr-2" />
                Generate Message Suggestions
              </Button>

              {messageVariants.length > 0 && (
                <div className="space-y-3 mt-4">
                  <p className="text-sm font-medium text-gray-700">Select a message variant:</p>
                  {messageVariants.map((variant, index) => (
                    <div
                      key={index}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        formData.message === variant.message
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                      onClick={() => setFormData({ ...formData, message: variant.message })}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="text-xs font-medium text-primary-600">
                          Variant {variant.variant}
                        </span>
                        <span className="text-xs text-gray-500">{variant.focusArea}</span>
                      </div>
                      <p className="text-sm text-gray-700">{variant.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Message Content */}
          <Card className="p-6">
            <h2 className="text-lg font-semibold mb-4">Message Content</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Campaign Message *
              </label>
              <textarea
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                rows={4}
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="Hi {name}, your personalized message here..."
                required
              />
              <p className="text-xs text-gray-500 mt-2">
                Use {'{name}'} to personalize the message with customer names
              </p>
            </div>
          </Card>

          {/* Actions */}
          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push('/campaigns')}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isLoading || !formData.name || !formData.segmentId || !formData.message}
            >
              <Send className="w-4 h-4 mr-2" />
              Launch Campaign
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}