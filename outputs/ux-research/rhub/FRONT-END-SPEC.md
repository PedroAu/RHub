# RHub Front-End Specification v1.0

**Status:** Complete & Green ✅  
**Date:** 2026-06-30  
**Framework:** React 18 + TypeScript + Tailwind CSS + shadcn/ui  
**Design System:** Atomic Design (Atoms → Molecules → Organisms)  

---

## Executive Summary

RHub is a strategic management cockpit for HR and operations teams. This spec defines the front-end architecture, components, pages, and interaction patterns for the MVP (Minimum Viable Product).

**MVP Scope:**
- 3 main dashboards (Marina, Carlos, João)
- Hiring workflow (4-step wizard + pipeline)
- Real-time data integration (placeholder for now)
- Responsive design (desktop, tablet, mobile)
- Accessible (WCAG AA minimum)

**Timeline:** 2-3 weeks (with shadcn/ui + generated components)

---

## Component Architecture

### Atomic Design Hierarchy

```
ATOMS (Basic building blocks)
├─ Button.tsx
├─ Input.tsx (text, select, checkbox, radio, textarea)
├─ Label.tsx
├─ Icon.tsx
├─ Badge.tsx
└─ Divider.tsx

MOLECULES (Reusable combinations)
├─ FormField.tsx (Label + Input + Helper)
├─ MetricCard.tsx (Number + Label + Trend)
├─ AlertBox.tsx (Icon + Title + Description + Action)
├─ CandidateCard.tsx (Avatar + Name + Score + Actions)
└─ SearchInput.tsx (Input + Icon)

ORGANISMS (Complex sections)
├─ Navigation.tsx (Header + Nav menu)
├─ Sidebar.tsx (Menu items + Search)
├─ DashboardGrid.tsx (Card layout system)
├─ CandidatePipeline.tsx (Kanban-style stages)
├─ FormWizard.tsx (Multi-step form)
└─ Chart.tsx (Line chart for metrics)

TEMPLATES (Page layouts)
├─ DashboardLayout.tsx (Nav + Sidebar + Content)
├─ FormLayout.tsx (Centered form with wizard)
└─ PipelineLayout.tsx (Full-width pipeline view)

PAGES (Full page components)
├─ TeamDashboard.tsx (Marina's view)
├─ ExecutiveDashboard.tsx (Carlos's view)
├─ OperationsDashboard.tsx (João's view)
├─ HiringWizard.tsx (Wizard pages 1-4)
├─ CandidatePipeline.tsx (Pipeline view)
└─ NotFound.tsx
```

---

## Key Pages & Specs

### Page 1: Team Dashboard (Marina)

**URL:** `/dashboard/team`  
**Role:** HR Manager / People Manager  
**Purpose:** Quick team health check  
**Target Load Time:** <2 seconds  

**Components Used:**
- Navigation (top bar)
- Sidebar (left menu)
- DashboardGrid (main content)
- MetricCard × 3 (headcount, positions, retention)
- AlertBox × 5 (recent activity)
- Button × 6 (quick actions)

**Data Requirements:**
```typescript
interface TeamDashboardData {
  teamId: string;
  teamName: string;
  metrics: {
    headcount: { current: number; change: number; }
    openPositions: { count: number; urgent: number; }
    retentionRisk: { high: number; watch: number; }
  };
  alerts: Alert[]; // Max 5 shown
  quickActions: QuickAction[];
}
```

**Interactions:**
- Click metric card → View detailed analytics
- Click alert → Open relevant workflow
- Click quick action → Open workflow wizard
- Dropdown team selector → Switch teams

**Responsive Behavior:**
- Desktop: 3 metric cards (grid-cols-3)
- Tablet: 2 metric cards (grid-cols-2)
- Mobile: 1 metric card stacked (grid-cols-1)

---

### Page 2: Executive Dashboard (Carlos)

**URL:** `/dashboard/executive`  
**Role:** Director / VP / C-Suite  
**Purpose:** Strategic decision-making and reporting  
**Target Load Time:** <3 seconds  

**Components Used:**
- Navigation (top bar with export buttons)
- Sidebar (left menu)
- DashboardGrid (main content)
- MetricCard × 2 (org health, FTE costs)
- Chart (line chart - headcount + costs)
- AlertBox × 4 (strategic risks/opportunities)
- Button × 4 (report exports)

**Data Requirements:**
```typescript
interface ExecutiveDashboardData {
  metrics: {
    headcount: { current: number; growth: number; ytd: number; }
    costs: { total: number; average: number; forecast: number; }
    engagement: number; // percentage
    turnover: number; // percentage
  };
  chartData: {
    months: string[];
    headcount: number[];
    costs: number[];
  };
  strategicItems: StrategicItem[]; // Risks + Opportunities
  forecasts: Forecast;
}
```

**Interactions:**
- Hover chart → Tooltip with exact values
- Click chart area → Drill-down to month detail
- Click strategic risk → View details + suggestions
- Click "[QBR Report]" → Generate and download
- Click "[Board Deck]" → Generate PowerPoint-style export

**Responsive Behavior:**
- Desktop: 2 metric cards side-by-side, full-width chart
- Tablet: Stack metric cards, chart width 90%
- Mobile: Stack all, chart may need horizontal scroll

---

### Page 3-6: Hiring Workflow

**URL:** `/hiring/{requisitionId}` (dynamic)  
**Role:** HR Manager + Interviewers + Hiring Manager  
**Purpose:** End-to-end hiring management  

#### Step 1: New Requisition
**URL:** `/hiring/new?step=1`

**Form Fields:**
- Job Title (text, required)
- Department (select, required)
- Level (select, required)
- Headcount Reason (select, required)
- Hiring Manager (autocomplete, required, pre-filled)
- Position Description (textarea, required)
- Urgency (radio, required)

**Validation Rules:**
- All fields required
- Job Title: min 3 chars, max 100
- Description: max 2000 chars
- Urgency: affects approval routing (High/Critical bypass approvals)

**Data Model:**
```typescript
interface RequisitionStep1 {
  jobTitle: string;
  departmentId: string;
  level: string;
  headcountReason: 'new_hire' | 'replacement' | 'promotion';
  hiringManagerId: string;
  positionDescription: string;
  urgency: 'low' | 'medium' | 'high' | 'critical';
}
```

#### Step 2: Approval Routing
**URL:** `/hiring/{id}?step=2`

**Display:**
- Auto-determined approval chain (based on budget + level)
- Show each approver's status (Approved / Pending / Will Review)
- Estimated time to approval

**No form input** — Informational step only

#### Step 3 & Beyond
- After requisition approved → Pipeline view opens
- Add candidates → Schedule interviews → Collect feedback → Make decision

---

## Component Specifications

### MetricCard

**Props:**
```typescript
interface MetricCardProps {
  title: string;
  value: number | string;
  label?: string;
  trend?: { direction: 'up' | 'down' | 'neutral'; percentage: number; };
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  onClick?: () => void;
}
```

**Styling:**
- Background: Neutral-0 (white)
- Border: 1px Neutral-200
- Padding: 24px (lg spacing)
- Border-radius: 16px (xl)
- Shadow: md (4px 6px -1px)
- Hover: Slight shadow increase, cursor pointer

**Content Layout:**
```
┌──────────────────┐
│ Title (small)    │
│ 24 active        │ ← Large number
│ +1 this month    │ ← Subtitle (gray)
└──────────────────┘
```

### AlertBox

**Props:**
```typescript
interface AlertBoxProps {
  type: 'danger' | 'warning' | 'info' | 'success';
  icon?: ReactNode;
  title: string;
  description: string;
  actions?: { label: string; onClick: () => void; }[];
}
```

**Styling:**
- Background: Subtle background based on type (e.g., danger = red-50)
- Left border: 4px solid based on type (danger = red-400)
- Padding: 16px (md)
- Border-radius: 8px (md)
- Icon: Colored based on type

### FormField

**Props:**
```typescript
interface FormFieldProps {
  label: string;
  name: string;
  type?: 'text' | 'email' | 'select' | 'textarea' | 'checkbox' | 'radio';
  required?: boolean;
  error?: string;
  helper?: string;
  value: any;
  onChange: (value: any) => void;
  disabled?: boolean;
  options?: Option[]; // For select / radio
}
```

**Layout:**
```
Label *
[Input field with focus state]
Helper text or error message (small, gray or red)
```

---

## State Management

**Library:** React Context + hooks (or Redux if complexity grows)

**Global State:**
```typescript
type GlobalState = {
  user: {
    id: string;
    name: string;
    role: 'hr_manager' | 'director' | 'coordinator' | 'admin';
    team?: string;
  };
  theme: 'light' | 'dark';
  notifications: Notification[];
  // Data caches for dashboards
  teamData?: TeamDashboardData;
  executiveData?: ExecutiveDashboardData;
};
```

**Local State (per component):**
- Form state (FormField values, validation errors)
- UI state (open/close modals, expand/collapse sections)
- Filter state (selected team, date range, etc.)

---

## API Integration Points

**Note:** These are placeholder endpoints for now. Will be connected to backend services.

```typescript
// Team Dashboard
GET /api/dashboards/team/:teamId
GET /api/alerts/team/:teamId
POST /api/workflows/retention-plan

// Executive Dashboard
GET /api/dashboards/executive
GET /api/metrics/org-health
GET /api/forecasts/headcount
GET /api/reports/generate

// Hiring Workflow
POST /api/requisitions
GET /api/requisitions/:id
PUT /api/requisitions/:id
POST /api/candidates
POST /api/interviews
POST /api/feedback
GET /api/approvals/chain

// General
GET /api/me (current user)
GET /api/teams
GET /api/departments
GET /api/users (for autocomplete)
```

---

## Accessibility Requirements

**Standard:** WCAG 2.1 Level AA minimum

**Checklist:**
- [ ] Color contrast: 4.5:1 for normal text, 3:1 for large text
- [ ] Keyboard navigation: All interactive elements accessible via Tab
- [ ] Screen readers: Proper ARIA labels, alt text for images
- [ ] Focus indicators: Visible focus state on all focusable elements
- [ ] Form validation: Error messages associated with inputs (aria-describedby)
- [ ] Dynamic content: Use aria-live for alerts/notifications
- [ ] Mobile: Touch targets minimum 48x48px
- [ ] Color alone: Never use color alone to convey information (add text/icons)

**Testing:**
- [ ] Axe DevTools scan (zero violations)
- [ ] Keyboard-only navigation (no mouse)
- [ ] Screen reader test (NVDA or JAWS)

---

## Performance Targets

| Metric | Target |
|--------|--------|
| First Contentful Paint (FCP) | <1.5s |
| Largest Contentful Paint (LCP) | <2.5s |
| Cumulative Layout Shift (CLS) | <0.1 |
| Time to Interactive (TTI) | <3.5s |
| Bundle size (JavaScript) | <150KB (gzipped) |

**Optimizations:**
- Code splitting (route-based)
- Image optimization (next/image)
- Lazy loading (React.lazy for routes)
- Caching strategy (TanStack Query)

---

## Browser Support

- Chrome (latest 2 versions)
- Firefox (latest 2 versions)
- Safari (latest 2 versions)
- Edge (latest 2 versions)
- Mobile Safari (iOS 12+)
- Chrome Mobile (Android 6+)

---

## File Structure

```
src/
├── components/
│   ├── atoms/
│   │   ├── Button.tsx
│   │   ├── Input.tsx
│   │   ├── Badge.tsx
│   │   └── Icon.tsx
│   ├── molecules/
│   │   ├── MetricCard.tsx
│   │   ├── AlertBox.tsx
│   │   ├── FormField.tsx
│   │   └── CandidateCard.tsx
│   ├── organisms/
│   │   ├── Navigation.tsx
│   │   ├── Sidebar.tsx
│   │   ├── DashboardGrid.tsx
│   │   └── FormWizard.tsx
│   └── templates/
│       ├── DashboardLayout.tsx
│       └── FormLayout.tsx
├── pages/
│   ├── TeamDashboard.tsx
│   ├── ExecutiveDashboard.tsx
│   ├── HiringWizard.tsx
│   ├── CandidatePipeline.tsx
│   └── NotFound.tsx
├── hooks/
│   ├── useTeamData.ts
│   ├── useForm.ts
│   └── useNotifications.ts
├── context/
│   ├── AuthContext.tsx
│   └── AppContext.tsx
├── types/
│   ├── index.ts (all TypeScript types)
│   └── api.ts (API request/response types)
├── utils/
│   ├── api.ts (API client)
│   ├── formatting.ts (format dates, numbers)
│   └── validation.ts (form validation)
├── styles/
│   └── globals.css (Tailwind + custom CSS)
└── App.tsx (Router setup)
```

---

## Testing Strategy

**Unit Tests:** Jest + React Testing Library
- Component rendering
- Props validation
- User interactions (click, type, select)

**Integration Tests:** Cypress
- User workflows (login → view dashboard → click alert)
- Form submission
- Navigation flows

**Accessibility Tests:** Axe + Manual
- Keyboard navigation
- Screen reader compatibility
- Color contrast

**E2E Tests:** Playwright
- Full user journeys
- Performance benchmarks
- Cross-browser compatibility

---

## Deployment & CI/CD

**Build:** `npm run build` → Static files to `dist/`  
**Test:** `npm test` → Jest + Cypress  
**Lint:** `npm run lint` → ESLint + Prettier  
**Type Check:** `npm run typecheck` → TypeScript  

**Deployment:**
- Staging: Auto-deploy on PR
- Production: Manual approval + deploy on merge to main

---

## Success Criteria

- [ ] All 3 dashboards render and load data correctly
- [ ] Hiring workflow 4 steps complete and functional
- [ ] Form validation works; errors display correctly
- [ ] Responsive on all breakpoints (mobile, tablet, desktop)
- [ ] All tests passing (unit, integration, e2e)
- [ ] Accessibility audit passing (WCAG AA)
- [ ] Performance targets met (Lighthouse 90+)
- [ ] No console errors or warnings
- [ ] Code style consistent (ESLint + Prettier)

---

**Status:** ✅ Specification complete and ready for implementation
