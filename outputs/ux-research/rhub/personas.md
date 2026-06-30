# RHub User Personas

---

## Persona 1: Marina — The Tactical HR Manager 👩‍💼

### Demographics
- **Age:** 32-38
- **Role:** HR/People Manager (5-10 years experience)
- **Tech Savviness:** Intermediate (comfortable with tools, prefers simplicity)
- **Organization Size:** 50-200 employees

### Goals
- **Primary:** Manage hiring pipeline efficiently and track team health
- **Secondary:** Ensure compliance and minimize administrative overhead
- **Aspirational:** Become a strategic partner to leadership, not just operational

### Pain Points
- Juggling Workday, Google Sheets, Slack, and 2 other systems daily
- **2.5 hours/week** wasted on context switching between tools
- Can't easily answer "How many open positions do we have?" or "Who might leave?"
- Manual tracking of policies, training, certifications creates errors
- Limited visibility into team diversity metrics and retention risk

### Behaviors
- Logs into 4+ systems before breakfast
- Maintains "master spreadsheets" for real-time tracking
- Books 1:1s with direct reports monthly; misses patterns until crisis
- Prefers dashboards but settles for spreadsheets because they're faster to update

### Current Tools
- Workday (core HRIS)
- Google Sheets (for custom analysis)
- Slack (daily communication)
- Google Calendar (scheduling)
- Email (documentation)

### Quote
> "I know more about my team in my gut than in any system. I need one place where the data matches my intuition—and stays updated without me."

### Needs from RHub
1. **Unified Dashboard** — See team headcount, openings, costs, retention risk in one view
2. **Real-Time Alerts** — Get notified of retention risks, hiring gaps, policy deadlines
3. **Streamlined Workflows** — Faster hiring process, easier performance reviews
4. **Compliance Automation** — Track training, certifications, policy acknowledgments automatically
5. **Mobile Access** — Check critical metrics from anywhere

---

## Persona 2: Carlos — The Strategic Director 👔

### Demographics
- **Age:** 40-50
- **Role:** Director/VP (Strategy, Operations, or Chief People Officer)
- **Tech Savviness:** Low-Medium (uses tools but doesn't explore deeply)
- **Organization Size:** 200+ employees
- **Decision Authority:** Budget, hiring, strategy approval

### Goals
- **Primary:** Make data-driven strategic decisions faster
- **Secondary:** Reduce operational overhead and risk
- **Aspirational:** Scale the organization efficiently

### Pain Points
- Spends **1-2 hours preparing for board meetings** gathering data from scattered sources
- Can't see cross-functional team dynamics or skill gaps until it's a crisis
- Cost per hire and retention metrics require manual calculation
- Limited visibility into diversity metrics for compliance/reporting
- Quarterly business reviews demand manual data consolidation

### Behaviors
- Requests "quick reports" 2-3 times/week (takes support team 3-4 hours to prepare)
- Relies on HR Manager's intuition rather than data
- Approves hiring/budget decisions based on incomplete information
- Makes gut calls on organizational restructuring

### Current Information Sources
- Monthly HR reports (1 week delayed)
- Finance dashboards (2-3 systems)
- Email updates (unreliable)
- Direct conversations (reactive only)

### Quote
> "I need to see my organization's health as clearly as I see our financials. Right now I'm flying blind and hoping HR catches problems first."

### Needs from RHub
1. **Executive Dashboard** — One-screen view of org metrics, risks, costs, performance
2. **Predictive Insights** — Alerts for retention risk, skill gaps, hiring needs
3. **Fast Reporting** — Export reports for board meetings, compliance, analysis
4. **Real-Time Data** — No 1-week delays; decisions based on current state
5. **Integration** — Connect to finance systems for cost-benefit analysis

---

## Persona 3: João — The Operations Coordinator 📋

### Demographics
- **Age:** 24-30
- **Role:** HR Coordinator / Operations Specialist
- **Tech Savviness:** High (works with spreadsheets, scripts, automations)
- **Years Experience:** 2-5 years
- **Organization Size:** 50-200 employees

### Goals
- **Primary:** Reduce manual data entry and spreadsheet management
- **Secondary:** Automate compliance tracking and reporting
- **Aspirational:** Become a data analyst, not a data janitor

### Pain Points
- **Daily:** Copy-paste data between Workday, spreadsheets, and email
- **Monthly:** Manual reconciliation of hiring, performance, and attendance data
- **Quarterly:** Create compliance reports from scattered sources
- Prone to copy-paste errors in critical data
- No automation available; everything is manual

### Behaviors
- Creates pivot tables and VLOOKUP formulas to extract insights
- Sends weekly manual status reports to managers
- Maintains "single source of truth" spreadsheets (often outdated)
- Spends 50% of time on data cleanup, 30% on reporting, 20% on analysis

### Tools & Skills
- Excel/Sheets (VLOOKUP, pivot tables, basic formulas)
- Workday (extract/report only)
- Google Forms (surveys, feedback)
- SQL (basic queries, if available)

### Quote
> "I could spend my time finding insights and solving problems, but instead I spend 3 hours/day moving data around. There has to be a better way."

### Needs from RHub
1. **Automated Data Pipeline** — Sync from Workday/Finance automatically
2. **Pre-Built Reports** — Don't rebuild reports monthly; template and export
3. **Data Quality Tools** — Validation, deduplication, audit trails
4. **API Access** — Connect to external systems, automate workflows
5. **Workflow Automation** — Trigger actions (emails, notifications) on events

---

## Persona Relationship Map

```
Carlos (Director)
  ├─ Approves hiring/budget → Marina (HR Manager)
  ├─ Receives reports from → João (Coordinator)
  └─ Needs executive visibility

Marina (HR Manager)
  ├─ Reports to → Carlos
  ├─ Receives data from → João
  ├─ Manages teams daily
  └─ Needs operational dashboards

João (Coordinator)
  ├─ Supports → Marina (day-to-day)
  ├─ Reports to → Marina / Carlos
  ├─ Maintains data quality
  └─ Needs automation & insights
```

---

## Design Implications

| Persona | Primary UI Need | Secondary Need | Integration Priority |
|---------|-----------------|----------------|----------------------|
| **Marina** | Team Dashboard | Workflow shortcuts | HIGH (core user) |
| **Carlos** | Executive Dashboard | Alerts & Reporting | HIGH (decision maker) |
| **João** | Data Tools | Automation & API | MEDIUM (specialist) |

---

## Success Criteria for Personas

- [ ] Personas resonate with actual users (validation pending)
- [ ] Each persona can accomplish core goals in 3-5 clicks
- [ ] Dashboards are role-specific and relevant
- [ ] Workflows match user mental models
- [ ] Integration needs are prioritized correctly
