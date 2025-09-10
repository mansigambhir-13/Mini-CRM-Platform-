'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuthStore } from '@/store/authStore'
import { Brain, Plus, Trash2, Eye } from 'lucide-react'
import axios from 'axios'
import { API_URL } from '@/lib/config'

interface Condition {
  field: string
  operator: string
  value: any
  dataType?: string
}

interface Rule {
  operator: 'AND' | 'OR'
  conditions: Condition[]
}

export default function NewSegmentPage() {
  const router = useRouter()
  const { token } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [aiQuery, setAiQuery] = useState('')
  const [segmentName, setSegmentName] = useState('')
  const [segmentDescription, setSegmentDescription] = useState('')
  const [rules, setRules] = useState<Rule>({
    operator: 'AND',
    conditions: [
      { field: '', operator: 'equals', value: '', dataType: 'string' }
    ]
  })
  const [preview, setPreview] = useState<any>(null)

  const fields = [
    { value: 'totalSpend', label: 'Total Spend', type: 'number' },
    { value: 'visits', label: 'Number of Visits', type: 'number' },
    { value: 'lastVisit', label: 'Last Visit', type: 'date' },
    { value: 'tags', label: 'Tags', type: 'array' },
    { value: 'email', label: 'Email', type: 'string' },
    { value: 'name', label: 'Name', type: 'string' },
  ]

  const operators = {
    string: ['equals', 'not_equals', 'contains', 'not_contains'],
    number: ['equals', 'not_equals', 'greater_than', 'less_than', 'greater_than_equals', 'less_than_equals'],
    date: ['equals', 'not_equals', 'greater_than', 'less_than'],
    array: ['in', 'not_in', 'contains'],
  }

  const handleAIConvert = async () => {
    if (!aiQuery) return

    setIsLoading(true)
    try {
      const response = await axios.post(
        `${API_URL}/api/ai/segment-from-text`,
        { query: aiQuery },
        { headers: { Authorization: `Bearer ${token}` } }
      )

      const data = response.data.data
      setSegmentName(data.name)
      setSegmentDescription(data.description)
      setRules(data.rules)
      
      // Auto-preview after AI conversion
      handlePreview(data.rules)
    } catch (error) {
      console.error('Failed to convert with AI:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handlePreview = async (customRules?: Rule) => {
    setIsLoading(true)
    try {
      const response = await axios.post(
        `${API_URL}/api/segments/preview`,
        { rules: customRules || rules },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      setPreview(response.data.data)
    } catch (error) {
      console.error('Failed to preview segment:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleSave = async () => {
    if (!segmentName) {
      alert('Please enter a segment name')
      return
    }

    setIsLoading(true)
    try {
      await axios.post(
        `${API_URL}/api/segments`,
        {
          name: segmentName,
          description: segmentDescription,
          rules,
          naturalLanguageQuery: aiQuery || undefined,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      router.push('/segments')
    } catch (error) {
      console.error('Failed to save segment:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const addCondition = () => {
    setRules({
      ...rules,
      conditions: [...rules.conditions, { field: '', operator: 'equals', value: '', dataType: 'string' }]
    })
  }

  const removeCondition = (index: number) => {
    setRules({
      ...rules,
      conditions: rules.conditions.filter((_, i) => i !== index)
    })
  }

  const updateCondition = (index: number, updates: Partial<Condition>) => {
    const newConditions = [...rules.conditions]
    newConditions[index] = { ...newConditions[index], ...updates }
    setRules({ ...rules, conditions: newConditions })
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <h1 className="text-2xl font-bold text-gray-900">Create Segment</h1>
            <Button variant="outline" onClick={() => router.push('/segments')}>
              Back to Segments
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* AI Query Builder */}
        <Card className="mb-6 p-6">
          <div className="flex items-center mb-4">
            <Brain className="w-5 h-5 text-purple-600 mr-2" />
            <h2 className="text-lg font-semibold">AI-Powered Segment Builder</h2>
          </div>
          <div className="flex gap-4">
            <Input
              placeholder="Describe your segment in natural language (e.g., 'Customers who spent over 10000 and haven't visited in 90 days')"
              value={aiQuery}
              onChange={(e) => setAiQuery(e.target.value)}
              className="flex-1"
            />
            <Button onClick={handleAIConvert} disabled={isLoading || !aiQuery}>
              <Brain className="w-4 h-4 mr-2" />
              Convert with AI
            </Button>
          </div>
        </Card>

        {/* Segment Details */}
        <Card className="mb-6 p-6">
          <h2 className="text-lg font-semibold mb-4">Segment Details</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Segment Name
              </label>
              <Input
                value={segmentName}
                onChange={(e) => setSegmentName(e.target.value)}
                placeholder="e.g., High-Value Inactive Customers"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description (Optional)
              </label>
              <Input
                value={segmentDescription}
                onChange={(e) => setSegmentDescription(e.target.value)}
                placeholder="Brief description of this segment"
              />
            </div>
          </div>
        </Card>

        {/* Rule Builder */}
        <Card className="mb-6 p-6">
          <h2 className="text-lg font-semibold mb-4">Segment Rules</h2>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Combine conditions with
            </label>
            <Select
              value={rules.operator}
              onChange={(e) => setRules({ ...rules, operator: e.target.value as 'AND' | 'OR' })}
              className="w-32"
            >
              <option value="AND">AND</option>
              <option value="OR">OR</option>
            </Select>
          </div>

          <div className="space-y-3">
            {rules.conditions.map((condition, index) => {
              const selectedField = fields.find(f => f.value === condition.field)
              const fieldType = selectedField?.type || 'string'
              const availableOperators = operators[fieldType as keyof typeof operators] || operators.string

              return (
                <div key={index} className="flex gap-3 items-center">
                  <Select
                    value={condition.field}
                    onChange={(e) => {
                      const field = fields.find(f => f.value === e.target.value)
                      updateCondition(index, { 
                        field: e.target.value,
                        dataType: field?.type || 'string'
                      })
                    }}
                    className="flex-1"
                  >
                    <option value="">Select field...</option>
                    {fields.map(field => (
                      <option key={field.value} value={field.value}>
                        {field.label}
                      </option>
                    ))}
                  </Select>

                  <Select
                    value={condition.operator}
                    onChange={(e) => updateCondition(index, { operator: e.target.value })}
                    className="w-40"
                  >
                    {availableOperators.map(op => (
                      <option key={op} value={op}>
                        {op.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </Select>

                  <Input
                    type={fieldType === 'number' ? 'number' : fieldType === 'date' ? 'date' : 'text'}
                    value={condition.value}
                    onChange={(e) => updateCondition(index, { value: e.target.value })}
                    placeholder="Enter value..."
                    className="flex-1"
                  />

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => removeCondition(index)}
                    disabled={rules.conditions.length === 1}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              )
            })}
          </div>

          <Button
            variant="outline"
            onClick={addCondition}
            className="mt-4"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Condition
          </Button>
        </Card>

        {/* Preview */}
        {preview && (
          <Card className="mb-6 p-6">
            <h2 className="text-lg font-semibold mb-4">Audience Preview</h2>
            <div className="bg-primary-50 rounded-lg p-4 mb-4">
              <p className="text-2xl font-bold text-primary-700">
                {preview.audienceSize} customers
              </p>
              <p className="text-sm text-primary-600">match your segment criteria</p>
            </div>
            {preview.sampleCustomers && preview.sampleCustomers.length > 0 && (
              <div>
                <h3 className="text-sm font-medium text-gray-700 mb-2">Sample Customers</h3>
                <div className="space-y-2">
                  {preview.sampleCustomers.slice(0, 5).map((customer: any) => (
                    <div key={customer._id} className="flex justify-between text-sm bg-gray-50 p-2 rounded">
                      <span>{customer.name || customer.email}</span>
                      <span className="text-gray-500">Spent: ₹{customer.totalSpend}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-4">
          <Button
            variant="outline"
            onClick={() => handlePreview()}
            disabled={isLoading || rules.conditions.some(c => !c.field)}
          >
            <Eye className="w-4 h-4 mr-2" />
            Preview Audience
          </Button>
          <Button
            onClick={handleSave}
            disabled={isLoading || !segmentName || rules.conditions.some(c => !c.field)}
          >
            Save Segment & Continue
          </Button>
        </div>
      </main>
    </div>
  )
}