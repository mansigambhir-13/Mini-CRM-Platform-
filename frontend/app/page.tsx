'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Users, Target, Send, BarChart3 } from 'lucide-react'
import Link from 'next/link'

export default function Home() {
  const router = useRouter()
  const { user, isAuthenticated } = useAuthStore()

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login')
    }
  }, [isAuthenticated, router])

  if (!isAuthenticated) {
    return null
  }

  const features = [
    {
      icon: Users,
      title: 'Customer Management',
      description: 'Import and manage customer data with ease',
      link: '/customers',
      color: 'bg-blue-500',
    },
    {
      icon: Target,
      title: 'Smart Segmentation',
      description: 'Create audience segments with AI-powered rules',
      link: '/segments',
      color: 'bg-green-500',
    },
    {
      icon: Send,
      title: 'Campaign Delivery',
      description: 'Launch and track personalized campaigns',
      link: '/campaigns',
      color: 'bg-purple-500',
    },
    {
      icon: BarChart3,
      title: 'Analytics & Insights',
      description: 'Get AI-powered insights on campaign performance',
      link: '/analytics',
      color: 'bg-orange-500',
    },
  ]

  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-primary-600">Mini CRM</h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-600">Welcome, {user?.name}</span>
              <Button
                variant="outline"
                onClick={() => {
                  useAuthStore.getState().logout()
                  router.push('/login')
                }}
              >
                Logout
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold text-gray-900 mb-4">
            Welcome to Your CRM Platform
          </h2>
          <p className="text-xl text-gray-600">
            Manage customers, create segments, and launch intelligent campaigns
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <Link key={feature.title} href={feature.link}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                  <div className="p-6">
                    <div className={`${feature.color} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                      <Icon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-gray-600 text-sm">{feature.description}</p>
                  </div>
                </Card>
              </Link>
            )
          })}
        </div>

        <Card className="p-8">
          <h3 className="text-2xl font-bold text-gray-900 mb-4">Quick Actions</h3>
          <div className="grid md:grid-cols-3 gap-4">
            <Link href="/campaigns/new">
              <Button className="w-full" size="lg">
                Create New Campaign
              </Button>
            </Link>
            <Link href="/segments/new">
              <Button className="w-full" size="lg" variant="outline">
                Build Audience Segment
              </Button>
            </Link>
            <Link href="/customers/import">
              <Button className="w-full" size="lg" variant="outline">
                Import Customers
              </Button>
            </Link>
          </div>
        </Card>
      </main>
    </div>
  )
}