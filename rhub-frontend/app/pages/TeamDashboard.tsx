'use client';

import React, { useState } from 'react';
import { MetricCard } from '@/components/molecules/MetricCard';
import { AlertBox } from '@/components/molecules/AlertBox';
import { Button } from '@/components/atoms/Button';
import { useTeamDashboard } from '@/hooks/useDashboard';
import { mockTeamDashboardData } from '@/data/mockData';

export default function TeamDashboard() {
  const [selectedTeam, setSelectedTeam] = useState('team-001');
  const { data, loading, error } = useTeamDashboard(selectedTeam);

  // Fallback to mock data if API fails
  const displayData = data || mockTeamDashboardData;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">RHub</h1>
            <p className="text-sm text-gray-500">Strategic Management Cockpit</p>
          </div>
          <div className="flex items-center gap-4">
            <button className="text-gray-600 hover:text-gray-900">🔔</button>
            <button className="text-gray-600 hover:text-gray-900">👤</button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className="w-48 bg-white border-r border-gray-200 p-6">
          <nav className="space-y-3">
            {['Dashboard', 'Team', 'Reports', 'Tools', 'Admin'].map((item) => (
              <a
                key={item}
                href="#"
                className={`block px-4 py-2 rounded-lg transition-colors ${
                  item === 'Dashboard' ? 'bg-blue-100 text-blue-700 font-semibold' : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                {item}
              </a>
            ))}
          </nav>
          <div className="mt-8 pt-6 border-t border-gray-200">
            <input type="text" placeholder="Search..." className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm" />
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8">
          {/* Page Title */}
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-2">👥 Team Dashboard</h2>
            <div className="flex justify-between items-center">
              <p className="text-gray-600">
                {loading ? 'Loading...' : displayData.teamName} Team Overview
              </p>
              <select
                className="px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-700"
                onChange={(e) => setSelectedTeam(e.target.value)}
              >
                <option value="team-001">Engineering</option>
                <option value="team-002">Sales</option>
                <option value="team-003">Operations</option>
              </select>
            </div>
          </div>

          {/* Error State */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-8">
              <p className="text-red-700 font-semibold">Error loading dashboard</p>
              <p className="text-red-600 text-sm">{error.message}</p>
            </div>
          )}

          {/* Loading State */}
          {loading && !data && (
            <div className="flex justify-center items-center min-h-96">
              <div className="text-center">
                <div className="inline-block animate-spin">
                  <div className="h-8 w-8 border-4 border-blue-500 border-t-transparent rounded-full"></div>
                </div>
                <p className="mt-4 text-gray-600">Loading dashboard data...</p>
              </div>
            </div>
          )}

          {/* Content */}
          {data || !loading ? (
            <>
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <MetricCard {...displayData.metrics.headcount} onClick={() => console.log('Headcount clicked')} />
                <MetricCard {...displayData.metrics.openPositions} onClick={() => console.log('Positions clicked')} />
                <MetricCard {...displayData.metrics.retentionRisk} onClick={() => console.log('Risk clicked')} />
              </div>

              {/* Alerts Section */}
              <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Recent Activity & Alerts</h3>
                <div className="space-y-3">
                  {displayData.alerts.map((alert) => (
                    <AlertBox key={alert.id} {...alert} />
                  ))}
                </div>
              </div>
            </>
          ) : null}

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-bold text-gray-900 mb-4">Quick Actions</h3>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              {['+ New Hire', 'Schedule 1:1', 'View Reports', 'Org Chart', 'Performance', 'Training'].map((action) => (
                <Button key={action} variant="secondary" size="sm" onClick={() => console.log(action)}>
                  {action}
                </Button>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
