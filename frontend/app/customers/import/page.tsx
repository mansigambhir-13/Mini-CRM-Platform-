'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuthStore } from '@/store/authStore'
import { Upload, FileText, CheckCircle, XCircle } from 'lucide-react'
import axios from 'axios'
import { API_URL, ENDPOINTS } from '@/lib/config'
import { toast } from '@/components/ui/Toaster'

export default function ImportCustomersPage() {
  const router = useRouter()
  const { token } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [csvData, setCsvData] = useState('')
  const [parsedData, setParsedData] = useState<any[]>([])
  const [importResult, setImportResult] = useState<any>(null)

  const sampleCSV = `name,email,phone,totalSpend,visits,tags
John Doe,john@example.com,+919876543210,15000,5,"premium,loyal"
Jane Smith,jane@example.com,+919876543211,8000,3,"regular"
Bob Johnson,bob@example.com,,25000,10,"vip,frequent"
Alice Brown,alice@example.com,+919876543212,3000,1,"new"`

  const parseCSV = (csv: string) => {
    const lines = csv.trim().split('\n')
    const headers = lines[0].split(',').map(h => h.trim())
    
    const data = lines.slice(1).map(line => {
      const values = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || []
      const obj: any = {}
      
      headers.forEach((header, index) => {
        let value = values[index]?.replace(/^"|"$/g, '').trim()
        
        if (header === 'totalSpend' || header === 'visits') {
          obj[header] = parseInt(value) || 0
        } else if (header === 'tags') {
          obj[header] = value ? value.split(',').map(t => t.trim()) : []
        } else {
          obj[header] = value || ''
        }
      })
      
      return obj
    })
    
    return data.filter(item => item.email) // Filter out empty rows
  }

  const handleParse = () => {
    try {
      const data = parseCSV(csvData)
      setParsedData(data)
      toast({
        title: 'CSV Parsed',
        description: `Found ${data.length} customers to import`,
        type: 'success'
      })
    } catch (error) {
      toast({
        title: 'Parse Error',
        description: 'Failed to parse CSV. Please check the format.',
        type: 'error'
      })
    }
  }

  const handleImport = async () => {
    if (parsedData.length === 0) {
      toast({
        title: 'No Data',
        description: 'Please parse CSV data first',
        type: 'warning'
      })
      return
    }

    setIsLoading(true)
    try {
      const response = await axios.post(
        `${API_URL}${ENDPOINTS.CUSTOMERS_BULK}`,
        { customers: parsedData },
        { headers: { Authorization: `Bearer ${token}` } }
      )
      
      setImportResult(response.data)
      toast({
        title: 'Import Queued',
        description: 'Your import job has been queued for processing',
        type: 'success'
      })
      
      setTimeout(() => {
        router.push('/customers')
      }, 2000)
    } catch (error: any) {
      console.error('Import failed:', error)
      toast({
        title: 'Import Failed',
        description: error.response?.data?.error?.message || 'Failed to import customers',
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
            <h1 className="text-2xl font-bold text-gray-900">Import Customers</h1>
            <Button variant="outline" onClick={() => router.push('/customers')}>
              Back to Customers
            </Button>
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        {/* Instructions */}
        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Import Instructions</h2>
          <div className="space-y-2 text-sm text-gray-600">
            <p>1. Prepare your CSV file with customer data</p>
            <p>2. Required fields: name, email</p>
            <p>3. Optional fields: phone, totalSpend, visits, tags</p>
            <p>4. Tags should be comma-separated within quotes</p>
          </div>
        </Card>

        {/* Sample CSV */}
        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Sample CSV Format</h2>
          <pre className="bg-gray-100 p-4 rounded-lg text-xs overflow-x-auto">
            {sampleCSV}
          </pre>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => {
              setCsvData(sampleCSV)
              toast({
                title: 'Sample Loaded',
                description: 'Sample CSV data has been loaded',
                type: 'info'
              })
            }}
          >
            Use Sample Data
          </Button>
        </Card>

        {/* CSV Input */}
        <Card className="p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Paste CSV Data</h2>
          <textarea
            className="w-full h-48 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-sm"
            placeholder="Paste your CSV data here..."
            value={csvData}
            onChange={(e) => setCsvData(e.target.value)}
          />
          <div className="flex gap-4 mt-4">
            <Button
              onClick={handleParse}
              disabled={!csvData || isLoading}
            >
              <FileText className="w-4 h-4 mr-2" />
              Parse CSV
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setCsvData('')
                setParsedData([])
                setImportResult(null)
              }}
            >
              Clear
            </Button>
          </div>
        </Card>

        {/* Preview */}
        {parsedData.length > 0 && (
          <Card className="p-6 mb-6">
            <h2 className="text-lg font-semibold mb-4">
              Preview ({parsedData.length} customers)
            </h2>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead>
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Name
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Email
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Total Spend
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Visits
                    </th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Tags
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {parsedData.slice(0, 5).map((customer, index) => (
                    <tr key={index}>
                      <td className="px-4 py-2 text-sm">{customer.name}</td>
                      <td className="px-4 py-2 text-sm">{customer.email}</td>
                      <td className="px-4 py-2 text-sm">₹{customer.totalSpend || 0}</td>
                      <td className="px-4 py-2 text-sm">{customer.visits || 0}</td>
                      <td className="px-4 py-2 text-sm">
                        {customer.tags?.join(', ') || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedData.length > 5 && (
                <p className="text-sm text-gray-500 mt-2">
                  ... and {parsedData.length - 5} more customers
                </p>
              )}
            </div>
          </Card>
        )}

        {/* Import Button */}
        {parsedData.length > 0 && !importResult && (
          <div className="flex justify-end">
            <Button
              size="lg"
              onClick={handleImport}
              disabled={isLoading}
            >
              <Upload className="w-4 h-4 mr-2" />
              {isLoading ? 'Importing...' : `Import ${parsedData.length} Customers`}
            </Button>
          </div>
        )}

        {/* Import Result */}
        {importResult && (
          <Card className="p-6">
            <div className="flex items-center mb-4">
              <CheckCircle className="w-8 h-8 text-green-500 mr-3" />
              <div>
                <h2 className="text-lg font-semibold">Import Queued Successfully</h2>
                <p className="text-sm text-gray-600">Job ID: {importResult.jobId}</p>
              </div>
            </div>
            <p className="text-sm text-gray-600">
              Your import job is being processed. You'll be redirected to the customers page shortly.
            </p>
          </Card>
        )}
      </main>
    </div>
  )
}