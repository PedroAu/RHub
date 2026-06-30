import { TeamDashboardData, ExecutiveDashboardData, Requisition } from '@/types';

export const mockTeamDashboardData: TeamDashboardData = {
  teamId: 'team-001',
  teamName: 'Engineering',
  metrics: {
    headcount: {
      title: '👥 Headcount',
      value: 24,
      label: '+1 this month',
      trend: { direction: 'up', percentage: 4 },
      color: 'success',
    },
    openPositions: {
      title: '📋 Open Positions',
      value: 2,
      label: '1 urgent',
      trend: { direction: 'up', percentage: 50 },
      color: 'warning',
    },
    retentionRisk: {
      title: '⚠️ Retention Risk',
      value: 1,
      label: '3 watch list',
      trend: { direction: 'down', percentage: 10 },
      color: 'danger',
    },
  },
  alerts: [
    {
      id: '1',
      type: 'danger',
      title: '🔴 NEW: Alice (Engineer) flagged retention risk',
      description: 'Performance score dropping; consider 1:1',
      timestamp: new Date(),
      actions: [
        { label: 'View Profile', onClick: () => {} },
        { label: 'Start Retention Plan', onClick: () => {} },
      ],
    },
    {
      id: '2',
      type: 'warning',
      title: '🟡 UPCOMING: Performance reviews due in 3 days (4)',
      description: '',
      timestamp: new Date(),
    },
    {
      id: '3',
      type: 'success',
      title: '🟢 COMPLETED: New hire (Bob) onboarding - Day 3',
      description: '',
      timestamp: new Date(),
    },
    {
      id: '4',
      type: 'info',
      title: '📅 REMINDER: Team building event - Jun 30',
      description: '',
      timestamp: new Date(),
    },
    {
      id: '5',
      type: 'warning',
      title: '⚠️ POLICY: Training renewals due - 5 employees',
      description: '',
      timestamp: new Date(),
    },
  ],
};

export const mockExecutiveDashboardData: ExecutiveDashboardData = {
  metrics: {
    headcount: 245,
    headcountChange: 5,
    growth: 12,
    turnover: 8,
    engagement: 72,
  },
  costs: {
    total: '$7.2M',
    average: '$58K/FTE',
    trend: 3,
    forecast: '$7.4M Q4',
  },
  chartData: [
    { month: 'Jun', headcount: 234, costs: 6800000 },
    { month: 'Jul', headcount: 237, costs: 6900000 },
    { month: 'Aug', headcount: 240, costs: 7000000 },
    { month: 'Sep', headcount: 242, costs: 7050000 },
    { month: 'Oct', headcount: 245, costs: 7100000 },
    { month: 'Nov', headcount: 245, costs: 7150000 },
    { month: 'Dec', headcount: 246, costs: 7200000 },
  ],
  strategicItems: [
    {
      id: '1',
      type: 'risk',
      title: 'Engineering retention below target (6% turnover)',
      description: 'Recommend: Retention initiative, compensation review',
      recommendation: 'Budget $200K for retention bonuses Q3',
    },
    {
      id: '2',
      type: 'risk',
      title: 'Hiring pipeline for Q3 1 month behind',
      description: '',
    },
    {
      id: '3',
      type: 'opportunity',
      title: 'Sales team overperforming; opportunity to grow?',
      description: '',
    },
    {
      id: '4',
      type: 'trend',
      title: 'Remote work adoption 78% (was 45% in 2024)',
      description: '',
    },
  ],
  forecasts: {
    headcountPlan: '260 (+6%)',
    hiringBudget: '$340K (15 open positions)',
    retentionGoal: '92% (currently 92%)',
    healthScore: '7.8/10 (↑ from 7.2 last quarter)',
  },
};

export const mockRequisition: Requisition = {
  id: 'req-001',
  title: 'Senior Engineer',
  department: 'Engineering',
  level: 'Senior',
  status: 'active',
  urgency: 'high',
  postedDate: new Date('2026-06-28'),
  targetCloseDate: new Date('2026-07-28'),
  candidates: [
    {
      id: 'cand-001',
      name: 'John Smith',
      email: 'john@example.com',
      phone: '✓',
      score: 8.5,
      stage: 'screening',
      interviewDate: undefined,
      feedbacks: [],
    },
    {
      id: 'cand-002',
      name: 'Jane Doe',
      email: 'jane@example.com',
      phone: '✓',
      score: undefined,
      stage: 'screening',
      interviewDate: new Date('2026-07-05'),
      feedbacks: [],
    },
    {
      id: 'cand-003',
      name: 'Bob Johnson',
      email: 'bob@example.com',
      phone: '✓',
      score: 8.0,
      stage: 'interview',
      interviewDate: new Date('2026-07-03'),
      feedbacks: [
        { id: 'f1', reviewer: 'Alice', score: 9, comment: 'Strong technical skills', date: new Date('2026-07-03') },
        { id: 'f2', reviewer: 'Mark', score: 8, comment: 'Good cultural fit', date: new Date('2026-07-03') },
        { id: 'f3', reviewer: 'Sue', score: 7, comment: 'Needs mentoring, capable', date: new Date('2026-07-03') },
      ],
    },
  ],
};
