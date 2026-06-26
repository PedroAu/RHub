# Epic 5: Social Sharing & Distribution

---

## Frontmatter Metadata

```yaml
epic_id: "5"
epic_title: "Social Sharing & Distribution"
phase: "Phase 2 (Roadmap)"
status: "Draft"
created_at: "2026-06-24"
created_by: "@po (Pax)"
prd_reference: "FR14, FR15"
```

---

## Epic Vision

Empower students to share their course completions and achievements on LinkedIn, extending the Hub's reach through social proof and professional credibility. This epic delivers a shareable validation experience that drives traffic back to the Hub while maintaining data privacy and brand consistency.

---

## Acceptance Criteria

1. Students can share course completion achievements on LinkedIn with pre-populated messaging
2. Public validation page displays completion evidence without exposing sensitive student data
3. OpenGraph preview displays properly in LinkedIn feeds with course branding
4. Share actions are logged for analytics and future funnel attribution
5. Public validation page includes call-to-action directing viewers back to Hub course catalog

---

## Stories in This Epic

- **Story 5.1:** LinkedIn Share on Course Completion
- **Story 5.2** [Future]: Share Analytics & Attribution (Phase 2 Wave 2)
- **Story 5.3** [Future]: Social Proof Widgets (Phase 2 Wave 3)

---

## Technical Assumptions

- LinkedIn OAuth 2.0 integration via Supabase Auth or next-auth
- Public validation tokens use opaque token scheme for privacy
- Share action logging leverages existing `course_shares` database table
- Public pages follow Hub design system and mobile-first responsive design

---

## Dependencies

**Blocking:**
- Epic 1: Fundação, Autenticação & Onboarding (auth infrastructure required)
- Epic 2: LMS Core: Projetos Guiados (course completion workflow)
- Epic 3: Biblioteca de Templates Acionáveis (template infrastructure)

**Related:**
- Epic 4: Dashboard de Analytics (future extension for share metrics)

---

## Success Metrics

- ✅ Share button click-through rate (% of completions that share)
- ✅ LinkedIn click-back rate (% of LinkedIn viewers who visit Hub)
- ✅ Public page load time (< 2.5s LCP per NFR4)
- ✅ Zero LGPD violations in share logs

---

## Change Log

| Date       | Version | Description                    | Author     |
|------------|---------|--------------------------------|------------|
| 2026-06-24 | 0.1     | Initial epic created from validation review | @po (Pax) |
