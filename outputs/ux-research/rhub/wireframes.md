# RHub Wireframes & Interaction Flows

**Fidelity Level:** Low-to-Mid Fidelity (ASCII + Description)  
**Target Personas:** Marina, Carlos, João  
**Key Flows:** Team Dashboard, Executive Dashboard, Hiring Process  

---

## Wireframe 1: Marina's Team Health Dashboard 👩‍💼

**Purpose:** Quick team overview for tactical HR Manager  
**Use Case:** Weekly team health check (target: 3 min)  
**Key Elements:** Team metrics, risk indicators, quick actions

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub                                    [Notifications] [Profile] │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  👥 Team Dashboard                              [Switch Teams ▼]  │
│  ══════════════════════════════════════════════════════════════   │
│                                                                   │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐
│  │ 🟢 Headcount     │  │ 📋 Open Positions│  │ ⚠️ Retention Risk │
│  │ 24 active        │  │ 2 open           │  │ 1 high risk      │
│  │ +1 this month    │  │ 1 urgents        │  │ 3 watch list     │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘
│
│  ┌──────────────────────────────────────────────────────────────┐
│  │ Recent Activity & Alerts                                     │
│  ├──────────────────────────────────────────────────────────────┤
│  │ 🔴 NEW: Alice (Engineer) flagged retention risk          │
│  │         Performance score dropping; consider 1:1          │
│  │         [View Profile] [Start Retention Plan]             │
│  │                                                             │
│  │ 🟡 UPCOMING: Performance reviews due in 3 days (4)         │
│  │ 🟢 COMPLETED: New hire (Bob) onboarding - Day 3            │
│  │ 📅 REMINDER: Team building event - Jun 30                  │
│  │ ⚠️  POLICY: Training renewals due - 5 employees             │
│  └──────────────────────────────────────────────────────────────┘
│
│  Quick Actions:  [+ New Hire] [Schedule 1:1] [View Reports]
│                  [Org Chart] [Performance Review] [Training]
│
└──────────────────────────────────────────────────────────────────┘
│ Sidebar (Left)         │ © 2026 RHub | [Help] [Settings] [Logout]│
├────────────────────────┤
│ 🏠 Dashboard           │
│ 👥 Team               │
│ 📊 Reports            │
│ 🔧 Tools              │
│ ⚙️  Admin              │
│                        │
│ Search... [Search Box] │
└────────────────────────┘
```

### Design Notes: Marina Dashboard
- **Metric cards** (3-4 key metrics visible immediately)
- **Alert section** (5-7 most important items, prioritized)
- **Quick actions** (fastest tasks: new hire, 1:1, reports)
- **Color coding:** Red (urgent), Yellow (upcoming), Green (completed)
- **Time to insight:** <3 seconds to see team status

---

## Wireframe 2: Carlos's Executive Dashboard 👔

**Purpose:** Strategic overview for decision-makers  
**Use Case:** Board meeting prep, quarterly planning (target: 15 min setup)  
**Key Elements:** Org health, costs, risks, trends, forecasts

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub                                    [Notifications] [Profile] │
├──────────────────────────────────────────────────────────────────┤
│  Executive Dashboard                    [Download Report] [Export]│
│  ═════════════════════════════════════════════════════════════   │
│                                                                   │
│  ┌─────────────────────────────┐  ┌──────────────────────────┐   │
│  │ 📊 Organization Health      │  │ 💰 FTE Costs             │   │
│  │                             │  │                          │   │
│  │ Headcount: 245 (+5%)        │  │ Total: $7.2M             │   │
│  │ Growth: +12 this quarter    │  │ Average: $58K/FTE        │   │
│  │ Turnover: 8% YTD (target:10%)  │ Trend: +3% YoY          │   │
│  │ Engagement: 72% (↑)         │  │ Forecast: $7.4M Q4       │   │
│  └─────────────────────────────┘  └──────────────────────────┘   │
│
│  ┌──────────────────────────────────────────────────────────────┐
│  │ Trend Chart: Headcount & Costs (Last 12 Months)            │
│  │ ─────────────────────────────────────────────────────────── │
│  │     Headcount ─────  Costs ─────                             │
│  │     250┤     ╱╲      │                                        │
│  │        │    ╱  ╲    ╱                                         │
│  │     230┤   ╱    ╲  ╱                                          │
│  │        │  ╱      ╲╱                                           │
│  │     210└──┴────────┴──────────────────────────────────────    │
│  │        Jun Jul Aug Sep Oct Nov Dec Jan Feb Mar Apr May Jun    │
│  └──────────────────────────────────────────────────────────────┘
│
│  ┌──────────────────────────────────────────────────────────────┐
│  │ Strategic Risks & Opportunities                              │
│  ├──────────────────────────────────────────────────────────────┤
│  │ 🔴 RISK: Engineering retention below target (6% turnover)    │
│  │          Recommend: Retention initiative, compensation review │
│  │ 🟡 RISK: Hiring pipeline for Q3 1 month behind              │
│  │ 🟢 OPP:  Sales team overperforming; opportunity to grow?     │
│  │ 📈 TREND: Remote work adoption 78% (was 45% in 2024)        │
│  └──────────────────────────────────────────────────────────────┘
│
│  Forecasts & Planning:
│  ├─ FY2027 Headcount Plan: 260 (+6%)
│  ├─ Hiring Budget: $340K (15 open positions)
│  ├─ Retention Goal: 92% (currently 92%)
│  └─ Org Health Score: 7.8/10 (↑ from 7.2 last quarter)
│
└──────────────────────────────────────────────────────────────────┘
│ Reports:  [QBR Report] [Board Deck] [Compliance] [Custom Report]│
└──────────────────────────────────────────────────────────────────┘
```

### Design Notes: Carlos Dashboard
- **Executive summary** (health score, key metrics)
- **Trend visualization** (simple line charts, 12-month history)
- **Strategic alerts** (top 3-5 risks/opportunities)
- **Forecasting** (Q4 projections, FY planning)
- **Export-ready** (reports pre-built, one-click export)
- **Time to insight:** <5 seconds to see org status; 2 clicks to get full report

---

## Wireframe 3: Hiring Workflow — New Requisition 🎯

**Purpose:** Streamlined hiring process  
**Use Case:** Open a position, track candidates, make hire decision (target: 1-2 weeks)  
**Key Elements:** Wizard flow, pipeline view, feedback collection

### Step 1: New Requisition (Wizard)

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub › Hiring › New Requisition                       [Save Draft]│
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  New Position — Step 1 of 4: Basic Info                         │
│  ════════════════════════════════════════════════════════════════│
│                                                                   │
│  Job Title *               [________________________] (e.g., Engineer)
│  Department *              [__________▼] (Engineering)
│  Level *                   [__________▼] (Senior)
│  Headcount Reason *        [__________▼] (New Hire / Replacement)
│                                                                   │
│  Hiring Manager *          [________________________]             │
│                            (Auto-populated from context)         │
│                                                                   │
│  Position Description *    [Paste from template ▼]               │
│  ┌──────────────────────────────────────────────────────────────┐
│  │ [Textarea for job description]                               │
│  │ OR                                                             │
│  │ [Use Existing Template]                                      │
│  └──────────────────────────────────────────────────────────────┘
│                                                                   │
│  Urgency *                 ⭕ Low   ⭕ Medium   🔴 High   ⭕ Critical
│
│  [← Back] [Next: Approval Flow →]
│
└──────────────────────────────────────────────────────────────────┘
```

### Step 2: Approval Routing (Automatic)

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub › Hiring › New Requisition                                  │
├──────────────────────────────────────────────────────────────────┤
│  New Position — Step 2 of 4: Approval Routing                   │
│  ════════════════════════════════════════════════════════════════│
│                                                                   │
│  Approval Chain (Auto-determined by budget + level):            │
│                                                                   │
│  ✅ 1. Engineering Manager (Sarah)  — Approved                  │
│  ⏳ 2. Finance Director (Michael)   — Pending review (1h)       │
│  ⏳ 3. CFO (Jennifer)                — Pending Finance review    │
│  ⏸️  4. CEO                         — (will review after CFO)   │
│                                                                   │
│  Estimated Approval Time: 1-2 days                              │
│                                                                   │
│  ℹ️  Tip: High urgency positions get priority in approval queue │
│
│  [← Back] [Send for Approval →]
│
└──────────────────────────────────────────────────────────────────┘
```

### Step 3: Candidate Pipeline View (After Approved)

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub › Hiring › Senior Engineer — Active Pipeline               │
├──────────────────────────────────────────────────────────────────┤
│  Position: Senior Engineer                    Status: APPROVED   │
│  Manager: Alice | Posted: Jun 28 | Target Close: Jul 28        │
│  ════════════════════════════════════════════════════════════════│
│
│  Candidate Pipeline:                [Add Candidate] [Job Post ↗]
│  ─────────────────────────────────────────────────────────────── │
│
│  📌 STAGE: Screening (2 candidates)
│  ├─ [👤] John Smith
│  │  └─ Email: john@example.com | Phone: ✓ | Score: 8.5/10
│  │      [Schedule Interview] [View Profile] [Feedback]
│  │
│  └─ [👤] Jane Doe
│     └─ Email: jane@example.com | Interview: Scheduled (Jul 5)
│        [Zoom Link: ✓] [Send Reminder] [View Profile]
│
│  📌 STAGE: First Interview (1 candidate)
│  ├─ [👤] Bob Johnson
│     └─ Interview: Completed (Jul 3)
│        Feedback: [View All (3)] ← [Alice: 9/10] [Mark: 8/10] [Sue: 7/10]
│        [Schedule 2nd Round] [View Profile] [Feedback]
│
│  📌 STAGE: Offer (0 candidates)
│  └─ [+ Add Candidate]
│
│  Quick Actions: [Send Bulk Email] [Interview Schedule] [Feedback Summary]
│
└──────────────────────────────────────────────────────────────────┘
```

### Step 4: Make Hire Decision

```
┌──────────────────────────────────────────────────────────────────┐
│ RHub › Hiring › Senior Engineer — Decision Summary              │
├──────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Hire Recommendation Summary                                     │
│  ════════════════════════════════════════════════════════════════│
│                                                                   │
│  Recommended Candidate: Bob Johnson                              │
│  Score: 8.0/10 (Average of 3 interviewers)                      │
│
│  Interview Feedback Summary:
│  ├─ Alice (Hiring Manager):  9/10  "Strong technical skills"   │
│  ├─ Mark (Team Lead):         8/10  "Good cultural fit"        │
│  └─ Sue (Engineering Peer):   7/10  "Needs mentoring, capable" │
│
│  Recommendation: ✅ STRONG HIRE                                 │
│  Confidence: 85% (3/3 recommended)                              │
│
│  ┌──────────────────────────────────────────────────────────────┐
│  │ Next Steps:                                                  │
│  │ 1. [Generate & Review Offer Letter]                          │
│  │ 2. [Send Offer]                                              │
│  │ 3. [Set Onboarding Date]                                    │
│  │ 4. [Send Rejection to Other Candidates]                     │
│  └──────────────────────────────────────────────────────────────┘
│
│  [← Back] [Approve & Generate Offer ✓]
│
└──────────────────────────────────────────────────────────────────┘
```

---

## Interaction Flows

### Flow 1: Team Health Check (Marina) — 3 minutes

```
[Dashboard]  → [Sees 3 metrics + alerts immediately]
      ↓
[Click "Retention Risk"]
      ↓
[View retention risk profile + suggestions]
      ↓
[Click "Start Retention Plan"]
      ↓
[Workflow wizard opens]
      ↓
[Complete in 2-3 steps]
      ↓
[End: Plan saved, calendar reminder set]
```

### Flow 2: Executive Report (Carlos) — 15 minutes

```
[Executive Dashboard]  → [View org metrics + trends]
      ↓
[Click "Download Report"]
      ↓
[Select Template (QBR, Board Deck, etc.)]
      ↓
[Report auto-populated with current data]
      ↓
[Review + customize (if needed)]
      ↓
[Export (PDF/Excel/Slides)]
      ↓
[End: Report ready for presentation]
```

### Flow 3: Hiring Workflow (Marina) — 1-2 weeks

```
[Hiring] → [New Requisition]
      ↓
[Fill 4-step wizard (basic info, approval, posting, tracking)]
      ↓
[Auto-route for approval]
      ↓
[Once approved, pipeline view opens]
      ↓
[Add candidates, schedule interviews, collect feedback]
      ↓
[View auto-summarized feedback]
      ↓
[Make hire decision]
      ↓
[Generate offer, set onboarding]
      ↓
[End: Hire complete, handoff to onboarding]
```

---

## Key Wireframe Features Summary

| Feature | Purpose | Personas |
|---------|---------|----------|
| **Team Dashboard** | Quick tactical overview | Marina |
| **Executive Dashboard** | Strategic decision-making | Carlos |
| **Metric Cards** | Instant KPI visibility | Marina, Carlos |
| **Alert Section** | Proactive notification | Marina, Carlos, João |
| **Hiring Wizard** | Streamlined 4-step flow | Marina |
| **Candidate Pipeline** | Visual tracking | Marina |
| **Feedback Collection** | Structured input | Marina, interviewers |
| **Auto-Reports** | One-click exports | Carlos, João |
| **Quick Actions** | Fast access to common tasks | All |

---

## Accessibility & Design Principles

### Atomic Design Breakdown

**Atoms (Reusable Elements):**
- Buttons (Primary, Secondary, Tertiary)
- Input fields (Text, Select, Checkbox, Radio)
- Labels
- Icons
- Badges (Status, Priority)
- Metrics cards

**Molecules:**
- Form field (Label + Input + Helper text)
- Metric card (Number + Label + Trend)
- Alert box (Icon + Title + Description + Action)
- Navigation item

**Organisms:**
- Header (Logo + Nav + Profile)
- Sidebar (Menu + Search)
- Dashboard grid (Cards + Layout)
- Form wizard
- Table / Pipeline view

### Accessibility Checklist
- [ ] Color contrast (WCAG AA minimum 4.5:1)
- [ ] Keyboard navigation (Tab, Enter, Escape)
- [ ] Screen reader support (ARIA labels)
- [ ] Mobile responsive (tablet, mobile views)
- [ ] Touch-friendly (48x48px minimum touch targets)

---

## Next Steps

1. **Validation:** Get feedback from Marina, Carlos, João personas
2. **Refinement:** Adjust based on feedback
3. **Generate UI Prompt:** Create detailed prompts for AI code generation (v0, Lovable)
4. **Frontend Spec:** Document component specs, states, interactions
5. **Build:** Implement using design tokens and component library

**Status:** ✅ Wireframes complete; ready for spec & implementation
