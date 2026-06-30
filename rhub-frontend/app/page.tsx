'use client';

import React, { useState } from 'react';
import TeamDashboard from './pages/TeamDashboard';
import ExecutiveDashboard from './pages/ExecutiveDashboard';
import HiringWizard from './pages/HiringWizard';
import { Button } from './components/atoms/Button';
import { ProtectedRoute } from './components/ProtectedRoute';
import { UserNav } from './components/UserNav';
import Login from './pages/Login';

export default function Home() {
  const [view, setView] = useState<'home' | 'team' | 'executive' | 'hiring'>('home');

  return (
    <ProtectedRoute fallback={<Login />}>
      {view === 'team' && <TeamDashboard />}
      {view === 'executive' && <ExecutiveDashboard />}
      {view === 'hiring' && <HiringWizard />}
      {view === 'home' && (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-4xl font-bold text-gray-900">RHub</h1>
            <p className="text-lg text-gray-600 mt-1">Strategic Management Cockpit for HR & Operations</p>
          </div>
          <UserNav />
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-12">
        <div className="mb-12">
          <h2 className="text-3xl font-bold text-gray-900 mb-4">Welcome to RHub</h2>
          <p className="text-lg text-gray-700 mb-6">
            Choose a dashboard below to see how RHub streamlines HR and strategic management:
          </p>
        </div>

        {/* Dashboard Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
          {/* Marina's Team Dashboard */}
          <div className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow overflow-hidden">
            <div className="h-48 bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center">
              <div className="text-6xl">👩‍💼</div>
            </div>
            <div className="p-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Team Dashboard</h3>
              <p className="text-gray-600 mb-4">
                <strong>For Marina (HR Manager)</strong>
              </p>
              <p className="text-gray-700 mb-6">
                Quick team health check, retention risk indicators, and fast workflows. See team status in &lt;3 seconds.
              </p>
              <div className="space-y-2 mb-6 text-sm text-gray-600">
                <p>✨ 3 key metrics at a glance</p>
                <p>✨ Proactive alerts & risks</p>
                <p>✨ Quick action shortcuts</p>
              </div>
              <Button variant="primary" onClick={() => setView('team')} className="w-full">
                View Dashboard →
              </Button>
            </div>
          </div>

          {/* Carlos's Executive Dashboard */}
          <div className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow overflow-hidden">
            <div className="h-48 bg-gradient-to-br from-purple-400 to-purple-600 flex items-center justify-center">
              <div className="text-6xl">👔</div>
            </div>
            <div className="p-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Executive Dashboard</h3>
              <p className="text-gray-600 mb-4">
                <strong>For Carlos (Director/VP)</strong>
              </p>
              <p className="text-gray-700 mb-6">
                Strategic metrics, trends, risks, and forecasting. Generate reports in 2 clicks for board meetings.
              </p>
              <div className="space-y-2 mb-6 text-sm text-gray-600">
                <p>✨ Org health & cost tracking</p>
                <p>✨ 12-month trends & forecasts</p>
                <p>✨ One-click reporting (QBR, Board Deck)</p>
              </div>
              <Button variant="primary" onClick={() => setView('executive')} className="w-full">
                View Dashboard →
              </Button>
            </div>
          </div>

          {/* Hiring Workflow */}
          <div className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow overflow-hidden">
            <div className="h-48 bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
              <div className="text-6xl">🎯</div>
            </div>
            <div className="p-6">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Hiring Workflow</h3>
              <p className="text-gray-600 mb-4">
                <strong>For Marina & João</strong>
              </p>
              <p className="text-gray-700 mb-6">
                4-step wizard for new requisitions, candidate pipeline tracking, and hiring decisions.
              </p>
              <div className="space-y-2 mb-6 text-sm text-gray-600">
                <p>✨ 4-step hiring wizard</p>
                <p>✨ Candidate pipeline tracking</p>
                <p>✨ Interview feedback collection</p>
              </div>
              <Button variant="primary" onClick={() => setView('hiring')} className="w-full">
                View Workflow →
              </Button>
            </div>
          </div>
        </div>

        {/* Key Metrics Section */}
        <div className="bg-white rounded-xl shadow-lg p-8">
          <h3 className="text-2xl font-bold text-gray-900 mb-6">Impact Metrics</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { label: 'Time Saved', value: '12 min/week', color: 'bg-blue-100 text-blue-700' },
              { label: 'Decision Speed', value: '40% faster', color: 'bg-green-100 text-green-700' },
              { label: 'Error Reduction', value: '90% fewer', color: 'bg-purple-100 text-purple-700' },
              { label: 'Compliance', value: '100% audit-ready', color: 'bg-orange-100 text-orange-700' },
            ].map((metric, idx) => (
              <div key={idx} className={`${metric.color} rounded-lg p-6 text-center`}>
                <p className="text-sm font-semibold mb-2">{metric.label}</p>
                <p className="text-2xl font-bold">{metric.value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Note */}
        <div className="mt-12 text-center">
          <p className="text-gray-600 text-lg">
            This is a <strong>React implementation</strong> of the RHub UX design.
          </p>
          <p className="text-gray-600 text-lg">
            All screens use <strong>mock data</strong> and are ready for backend integration.
          </p>
        </div>
      </main>
    </div>
      )}
    </ProtectedRoute>
  );
}
