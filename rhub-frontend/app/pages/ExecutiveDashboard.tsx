'use client';

import React from 'react';
import { Button } from '@/components/atoms/Button';
import { useExecutiveDashboard } from '@/hooks/useDashboard';
import { mockExecutiveDashboardData } from '@/data/mockData';

export default function ExecutiveDashboard() {
  const { data, loading, error } = useExecutiveDashboard();

  // Fallback to mock data if API fails
  const displayData = data || mockExecutiveDashboardData;

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">RHub</h1>
            <p className="text-sm text-gray-500">Strategic Management Cockpit</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="secondary" size="sm">
              📥 Download Report
            </Button>
            <Button variant="secondary" size="sm">
              📤 Export
            </Button>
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
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-8">
          {/* Page Title */}
          <h2 className="text-2xl font-bold text-gray-900 mb-8">Executive Dashboard</h2>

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
              {/* Executive Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {/* Org Health Card */}
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">📊 Organization Health</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Headcount:</span>
                      <span className="font-semibold text-gray-900">{displayData.metrics.headcount} (+{displayData.metrics.headcountChange}%)</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Growth:</span>
                      <span className="font-semibold text-green-600">+{displayData.metrics.growth} this quarter</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Turnover:</span>
                      <span className="font-semibold text-gray-900">{displayData.metrics.turnover}% YTD</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Engagement:</span>
                      <span className="font-semibold text-green-600">{displayData.metrics.engagement}% ↑</span>
                    </div>
                  </div>
                </div>

                {/* Costs Card */}
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h3 className="text-lg font-bold text-gray-900 mb-4">💰 FTE Costs</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total:</span>
                      <span className="font-semibold text-gray-900">{displayData.costs.total}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Average:</span>
                      <span className="font-semibold text-gray-900">{displayData.costs.average}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Trend:</span>
                      <span className="font-semibold text-red-600">+{displayData.costs.trend}% YoY</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Forecast:</span>
                      <span className="font-semibold text-gray-900">{displayData.costs.forecast}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trend Chart (Simple ASCII) */}
              <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Trend: Headcount & Costs (Last 12 Months)</h3>
                <div className="bg-gray-50 p-4 rounded-lg font-mono text-xs overflow-x-auto">
                  <pre>{`     Headcount ─── Costs
250┤     ╱╲
   │    ╱  ╲    ╱
230┤   ╱    ╲  ╱
   │  ╱      ╲╱
210└──┴────────┴──────────
   Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar Apr May Jun`}</pre>
                </div>
              </div>

              {/* Strategic Items */}
              <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Strategic Risks & Opportunities</h3>
                <div className="space-y-3">
                  {displayData.strategicItems.map((item) => (
                    <div key={item.id} className="border-l-4 border-gray-300 pl-4 py-2">
                      <div className="font-semibold text-gray-900">
                        {item.type === 'risk' ? '🔴' : item.type === 'opportunity' ? '🟢' : '📈'} {item.title}
                      </div>
                      {item.description && <p className="text-sm text-gray-600 mt-1">{item.description}</p>}
                      {item.recommendation && <p className="text-sm text-blue-600 mt-2 font-semibold">{item.recommendation}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Forecasts & Planning */}
              <div className="bg-white rounded-lg shadow-md p-6 mb-8">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Forecasts & Planning</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {[
                    { label: 'FY2027 Headcount Plan', value: displayData.forecasts.headcountPlan },
                    { label: 'Hiring Budget', value: displayData.forecasts.hiringBudget },
                    { label: 'Retention Goal', value: displayData.forecasts.retentionGoal },
                    { label: 'Org Health Score', value: displayData.forecasts.healthScore },
                  ].map((item) => (
                <div key={item.label} className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 mb-1">{item.label}</p>
                  <p className="font-bold text-gray-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>

              {/* Export Reports */}
              <div className="bg-white rounded-lg shadow-md p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Generate Reports</h3>
                <div className="flex flex-wrap gap-3">
                  {['QBR Report', 'Board Deck', 'Compliance', 'Custom Report'].map((report) => (
                    <Button key={report} variant="primary" size="md" onClick={() => console.log(report)}>
                      {report}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
