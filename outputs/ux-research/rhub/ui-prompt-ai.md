# RHub UI Generation Prompt — For AI Code Tools (v0, Lovable)

**Target:** Generate production-ready React components + pages  
**Tools:** v0.dev or Lovable  
**Framework:** React + TypeScript + Tailwind CSS + shadcn/ui  
**Design System:** Will be built with atomic design + tokens  

---

## Master Prompt for AI Code Generation

### Project Context

```
You are building RHub, a strategic management cockpit for HR and operations.

GOAL: Build a role-based dashboard system where:
- Marina (HR Manager) sees team health, risks, quick actions
- Carlos (Director) sees org metrics, forecasts, strategic risks
- João (Coordinator) has data tools, automation, audit trails

TARGET: 3 screens + interactive hiring workflow
TIMELINE: Rapid prototyping phase (code-first)
CONSTRAINTS: Responsive (desktop + tablet), accessible (WCAG AA), no hardcoded values (design tokens)
```

---

## Screen-by-Screen Prompts

### Screen 1: Marina's Team Dashboard

```
Create a React component "TeamDashboard" that shows:

LAYOUT:
- Top bar: Logo + Nav + Notifications + Profile
- Left sidebar: Navigation menu + Search
- Main content: Dashboard grid

CONTENT ZONES:
1. Page title + team selector dropdown
2. Three metric cards in a row:
   - Card 1: Headcount (24 active, +1 this month)
   - Card 2: Open Positions (2 open, 1 urgent)
   - Card 3: Retention Risk (1 high, 3 watch list)

3. Alert section (full width):
   - Title: "Recent Activity & Alerts"
   - 5 alert items with different types:
     - 🔴 HIGH: Alice flagged for retention risk
     - 🟡 UPCOMING: 4 performance reviews due
     - 🟢 COMPLETED: New hire onboarding day 3
     - 📅 REMINDER: Team event on Jun 30
     - ⚠️  POLICY: 5 training renewals due
   - Each alert has [View] and [Action] buttons

4. Quick action buttons (below alerts):
   - [+ New Hire] [Schedule 1:1] [View Reports] [Org Chart] [Performance] [Training]

STYLING:
- Metric cards: Large numbers, trend indicators, subtle background
- Alerts: Color-coded left border, icon, title, description, action buttons
- Buttons: Primary (CTA) vs Secondary style
- Color palette: Use Tailwind defaults (blue for primary, red for urgent)

INTERACTIVITY:
- Click metric card → Open detailed view
- Click alert → Open relevant workflow
- Click action button → Open workflow wizard

RESPONSIVE:
- Desktop: 3 columns for metrics
- Tablet: 2 columns for metrics
- Mobile: 1 column (stack)

ACCESSIBILITY:
- ARIA labels for all interactive elements
- Color not only indicator (text labels: HIGH, UPCOMING, etc.)
- Keyboard navigation (Tab, Enter)
- Focus indicators visible
```

### Screen 2: Carlos's Executive Dashboard

```
Create a React component "ExecutiveDashboard" that shows:

LAYOUT:
- Top bar: Logo + Nav + [Download Report] [Export] buttons
- Left sidebar: Navigation menu
- Main content: Executive metrics + charts + strategic risks

CONTENT ZONES:
1. Page title: "Executive Dashboard"

2. Two summary cards (side by side):
   - Card 1: Org Health
     - Headcount: 245 (+5%)
     - Growth: +12 this quarter
     - Turnover: 8% YTD (goal: 10%)
     - Engagement: 72% (↑ trend)
   
   - Card 2: FTE Costs
     - Total: $7.2M
     - Average: $58K/FTE
     - Trend: +3% YoY
     - Forecast: $7.4M Q4

3. Chart section: Line chart showing Headcount + Costs over 12 months
   - X-axis: Months (Jun 2025 - Jun 2026)
   - Y-axis: Headcount (left) + Cost (right)
   - Two lines: one for each metric
   - Legend showing both metrics

4. Strategic Risks & Opportunities section:
   - 4 items with different severity:
     - 🔴 RISK: Engineering retention below target
     - 🟡 RISK: Q3 hiring 1 month behind
     - 🟢 OPP: Sales team overperforming
     - 📈 TREND: Remote work adoption up to 78%
   - Each item: icon, title, description, suggested action link

5. Forecast section (collapsible):
   - FY2027 Headcount Plan: 260 (+6%)
   - Hiring Budget: $340K (15 open)
   - Retention Goal: 92%
   - Org Health Score: 7.8/10

6. Action buttons (bottom):
   - [QBR Report] [Board Deck] [Compliance Report] [Custom Report]

STYLING:
- Metric cards: Large typography, colored badges (green/red/blue)
- Chart: Smooth lines, legend, grid lines subtle
- Risk items: Left border accent color (red/yellow/green)
- Buttons: Primary style for exports

INTERACTIVITY:
- Hover chart → Show tooltip with exact values
- Click "OPP" item → Open growth opportunity detail
- Click "[QBR Report]" → Generate and download pre-built report
- Click chart area → Drill into month detail

RESPONSIVE:
- Desktop: 2-column cards, full-width chart
- Tablet: Stack to 1 column
- Mobile: Stack all, chart may need horizontal scroll

ACCESSIBILITY:
- Chart has text alternative (table view option)
- Color + text indicators for severity
- Aria-label for chart elements
```

### Screen 3: Hiring Workflow — Step 1 (New Requisition)

```
Create a React component "HiringWizard" - Step 1: Basic Info

LAYOUT:
- Top: Breadcrumb: Hiring > New Requisition > Step 1 of 4
- Main form area
- Bottom: Navigation buttons

FORM FIELDS:
1. Job Title (text input, required)
   - Placeholder: "e.g., Senior Engineer"
   - Validation: required, min 3 chars

2. Department (select dropdown, required)
   - Options: Engineering, Sales, Operations, Product, etc.
   - Default: empty

3. Level (select dropdown, required)
   - Options: Junior, Mid-level, Senior, Lead, Manager, Director
   - Default: empty

4. Headcount Reason (select dropdown, required)
   - Options: New Hire, Replacement, Promotion
   - Default: empty

5. Hiring Manager (text input + autocomplete, required)
   - Pre-populated from user context (auto-filled)
   - But user can change
   - Shows name as user types

6. Position Description (textarea, required)
   - Placeholder: "Job description here..."
   - Option to "Use Existing Template" (dropdown)
   - Character count: 0/2000
   - Validation: required, max 2000 chars

7. Urgency (radio buttons, required)
   - Options: Low (default), Medium, High, Critical
   - Visual styling: Low=gray, Medium=yellow, High=orange, Critical=red

BUTTONS:
- Left: [← Back] (disabled on step 1)
- Right: [Next: Approval Flow →]
- Top right: [Save Draft] (saves as draft, allows return later)

STYLING:
- Form labels: bold, required fields marked with *
- Inputs: Tailwind form styling (border on focus, clear feedback)
- Textarea: Resizable
- Urgency: Visual radio button styling (color-coded)
- Required fields: Show red * and validation messages

INTERACTIVITY:
- As user fills fields, [Next] button becomes enabled
- Validation happens on blur (immediate feedback)
- Template dropdown auto-fills description (with edit)
- Urgency selection shows subtle color change

RESPONSIVE:
- Desktop: Single column, form width ~600px
- Tablet: Single column, wider margins
- Mobile: Full width, stacked

ACCESSIBILITY:
- Form labels properly associated (htmlFor)
- Error messages aria-live
- Required fields marked clearly
- Keyboard navigation (Tab through fields)
- Radio buttons accessible (Arrow keys)
```

### Screen 4: Hiring Workflow — Pipeline View

```
Create a React component "CandidatePipeline" that shows:

LAYOUT:
- Top: Position title + metadata + [Add Candidate] [Job Post ↗] buttons
- Pipeline view: Vertical stages (Screening → Interview → Offer)
- Each stage shows cards for candidates

PIPELINE STRUCTURE:
Stage 1: SCREENING (2 candidates)
├─ Candidate Card 1 (John Smith)
│  ├─ Avatar / Icon
│  ├─ Name + Score (8.5/10)
│  ├─ Email + Phone status (✓)
│  └─ Actions: [Schedule Interview] [View Profile] [Feedback]
│
└─ Candidate Card 2 (Jane Doe)
   ├─ Avatar / Icon
   ├─ Name + Score (pending)
   ├─ Email + Interview scheduled (Jul 5)
   └─ Actions: [Zoom Link ✓] [Send Reminder] [View Profile]

Stage 2: FIRST INTERVIEW (1 candidate)
├─ Candidate Card (Bob Johnson)
│  ├─ Avatar / Icon
│  ├─ Name + Average score (8.0/10)
│  ├─ Interview status: Completed (Jul 3)
│  ├─ Feedback summary: [View All (3 feedbacks)]
│  │  - Alice: 9/10 (Team Lead)
│  │  - Mark: 8/10 (Manager)
│  │  - Sue: 7/10 (Peer)
│  └─ Actions: [Schedule 2nd Round] [View Profile] [Full Feedback]

Stage 3: OFFER (0 candidates)
└─ Empty state + [+ Add Candidate]

STYLING:
- Stages: Horizontal cards or kanban-style
- Candidate cards: Clean white cards with shadow
- Scores: Large, color-coded (8-10: green, 6-7: yellow, <6: red)
- Feedback summary: Compact, shows initials + score
- Action buttons: Secondary style, grouped

INTERACTIVITY:
- Drag candidate between stages (optional kanban)
- Click [View Feedback] → Shows all reviewer comments
- Click [Schedule Interview] → Opens calendar
- Click candidate card → Opens full profile/detail view
- Hover feedback → Shows full comment

RESPONSIVE:
- Desktop: Stages horizontal (Flexbox)
- Tablet: Stages with slight compression
- Mobile: Stages stack vertically

ACCESSIBILITY:
- Card headers (stage names) are semantic headings
- Scores have text labels, not just color
- Action buttons have clear labels
- Drag accessible via keyboard (Arrow keys if enabled)
```

---

## Design Token Requirements

Create/use these tokens (will be replaced with actual design system):

### Colors
```
primary-400: #60a5fa (blue)
primary-600: #2563eb (darker blue)
primary-700: #1d4ed8 (darkest)

success-500: #22c55e (green)
warning-500: #eab308 (yellow)
danger-500: #ef4444 (red)
info-500: #0ea5e9 (cyan)

text-primary: #1f2937 (dark gray)
text-secondary: #6b7280 (medium gray)
text-muted: #9ca3af (light gray)

bg-primary: #ffffff (white)
bg-secondary: #f9fafb (light gray)
bg-tertiary: #f3f4f6 (lighter gray)

border: #e5e7eb (light border)
```

### Typography
```
heading-1: 32px / 1.2 (bold)
heading-2: 24px / 1.3 (bold)
heading-3: 20px / 1.3 (bold)
body: 16px / 1.5 (regular)
small: 14px / 1.5 (regular)
```

### Spacing
```
xs: 4px
sm: 8px
md: 16px
lg: 24px
xl: 32px
```

---

## Component Reusability (Atomic Design)

### Atoms (Minimal)
- Button.tsx (Primary, Secondary, Tertiary variants)
- Input.tsx (Text, Select, Textarea variants)
- Badge.tsx (Status badges: success, warning, danger, info)
- Icon.tsx (SVG icons)

### Molecules
- FormField.tsx (Label + Input + Helper text + Validation)
- MetricCard.tsx (Number + Label + Trend indicator)
- AlertBox.tsx (Icon + Title + Description + Action)
- FeatureBadge.tsx (Icon + Label)

### Organisms
- Dashboard.tsx (Metric cards grid + alerts section)
- ExecutiveChart.tsx (Line chart + legend)
- CandidateCard.tsx (Full candidate summary card)
- FormWizard.tsx (Multi-step form wrapper)

---

## Implementation Priority

**Phase 1 (MVP):** Marina + Carlos dashboards
**Phase 2:** Hiring workflow wizard
**Phase 3:** Interactive features (click actions, filters, search)

---

## Testing Notes

- [ ] Form validation works (required fields, format)
- [ ] Responsive breakpoints tested (mobile, tablet, desktop)
- [ ] Charts render correctly (no errors, tooltips work)
- [ ] Buttons are clickable and have hover states
- [ ] Accessibility: Tab navigation, screen reader friendly
- [ ] Color contrast meets WCAG AA (4.5:1 minimum)

---

**Status:** Ready for v0 or Lovable code generation
