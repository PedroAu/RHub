// User & Auth Types
export interface User {
  id: string;
  name: string;
  email: string;
  role: 'hr_manager' | 'director' | 'coordinator' | 'admin';
  avatar?: string;
}

// Team Dashboard Types
export interface MetricCardData {
  title: string;
  value: number | string;
  label?: string;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    percentage: number;
  };
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

export interface Alert {
  id: string;
  type: 'danger' | 'warning' | 'info' | 'success';
  title: string;
  description: string;
  timestamp: Date;
  actions?: Array<{
    label: string;
    onClick: () => void;
  }>;
}

export interface TeamDashboardData {
  teamId: string;
  teamName: string;
  metrics: {
    headcount: MetricCardData;
    openPositions: MetricCardData;
    retentionRisk: MetricCardData;
  };
  alerts: Alert[];
}

// Executive Dashboard Types
export interface OrgMetrics {
  headcount: number;
  headcountChange: number;
  growth: number;
  turnover: number;
  engagement: number;
}

export interface CostMetrics {
  total: string;
  average: string;
  trend: number;
  forecast: string;
}

export interface ChartDataPoint {
  month: string;
  headcount: number;
  costs: number;
}

export interface StrategicItem {
  id: string;
  type: 'risk' | 'opportunity' | 'trend';
  title: string;
  description: string;
  recommendation?: string;
}

export interface ExecutiveDashboardData {
  metrics: OrgMetrics;
  costs: CostMetrics;
  chartData: ChartDataPoint[];
  strategicItems: StrategicItem[];
  forecasts: {
    headcountPlan: string;
    hiringBudget: string;
    retentionGoal: string;
    healthScore: string;
  };
}

// Hiring Types
export interface Candidate {
  id: string;
  name: string;
  email: string;
  phone?: string;
  score?: number;
  stage: 'screening' | 'interview' | 'offer' | 'hired' | 'rejected';
  interviewDate?: Date;
  feedbacks?: Feedback[];
}

export interface Feedback {
  id: string;
  reviewer: string;
  score: number;
  comment: string;
  date: Date;
}

export interface Requisition {
  id: string;
  title: string;
  department: string;
  level: string;
  status: 'draft' | 'pending' | 'approved' | 'active' | 'closed';
  candidates: Candidate[];
  urgency: 'low' | 'medium' | 'high' | 'critical';
  postedDate?: Date;
  targetCloseDate?: Date;
}

// Common Component Props
export interface ButtonProps {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'tertiary' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}

export interface InputProps {
  type?: string;
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  disabled?: boolean;
  error?: string;
  label?: string;
  className?: string;
}

export interface BadgeProps {
  children: React.ReactNode;
  variant?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md' | 'lg';
}
