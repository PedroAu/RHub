# Pre-Deployment Checklist

## Code Quality
- [ ] `npm run lint` passes (zero errors)
- [ ] `npm run typecheck` passes
- [ ] `npm test` passes with good coverage (80%+)
- [ ] No `console.log()` or debug code left
- [ ] No `TODO` or `FIXME` comments blocking deployment

## Environment Configuration
- [ ] `.env.production` configured with correct API URLs
- [ ] `NEXT_PUBLIC_API_URL` set correctly
- [ ] `NEXT_PUBLIC_AUTH_URL` set correctly
- [ ] `NEXT_PUBLIC_APP_URL` set correctly
- [ ] No hardcoded localhost URLs
- [ ] All secrets in `.env` (never in code)

## Build & Performance
- [ ] `npm run build` completes successfully
- [ ] No build warnings or errors
- [ ] Bundle size reasonable (check `.next/static`)
- [ ] Images optimized (check next/image usage)
- [ ] CSS/JS minified properly
- [ ] No large dependencies accidentally added

## Security
- [ ] No secrets in `.env.example`
- [ ] No API keys in source code
- [ ] Auth headers being sent correctly
- [ ] HTTPS enforced in production config
- [ ] CORS headers configured
- [ ] Security headers set (vercel.json)
- [ ] Vulnerable dependencies checked (`npm audit`)

## Features & Functionality
- [ ] API client correctly configured
- [ ] Authentication flow working
- [ ] Login page functional
- [ ] Protected routes blocking access properly
- [ ] Logout clearing sessions correctly
- [ ] Error handling in place
- [ ] Loading states implemented
- [ ] No console errors in browser

## Deployment Platform
- [ ] Vercel project created (if using Vercel)
- [ ] Environment variables added to Vercel Dashboard
- [ ] GitHub repo connected to Vercel
- [ ] Docker image builds successfully (if using Docker)
- [ ] Kubernetes manifests validated (if using K8s)
- [ ] CI/CD workflow configured (.github/workflows/)

## Database/API Integration
- [ ] Backend API running and accessible
- [ ] Auth endpoints working (/auth/login, /auth/me)
- [ ] Dashboard endpoints responding
- [ ] Token refresh working
- [ ] Error responses handled correctly
- [ ] CORS allowing frontend domain

## Monitoring & Logging
- [ ] Error tracking configured (if using Sentry, etc.)
- [ ] Logging set up for production
- [ ] Health check endpoint working
- [ ] Performance monitoring enabled (Vercel Analytics)
- [ ] Alerts configured for errors

## Testing
- [ ] Unit tests passing
- [ ] Component tests passing
- [ ] E2E tests passing (if available)
- [ ] Manual testing in browser
- [ ] Test on multiple devices (mobile, tablet, desktop)
- [ ] Test in multiple browsers (Chrome, Firefox, Safari, Edge)

## Documentation
- [ ] README.md up to date
- [ ] DEPLOYMENT.md matches current setup
- [ ] Environment variables documented
- [ ] API integration documented
- [ ] Secrets management documented

## Final Checks
- [ ] Git branch up to date with main
- [ ] All commits meaningful and descriptive
- [ ] PR reviewed and approved (if applicable)
- [ ] No merge conflicts
- [ ] No uncommitted changes
- [ ] Tag created for release (e.g., v1.0.0)

## Deployment Steps
- [ ] Run `npm run build` locally to verify
- [ ] Run `docker build` locally (if using Docker)
- [ ] Push to GitHub (main branch)
- [ ] Verify CI/CD pipeline passes
- [ ] Check deployment status in Vercel/Docker Registry
- [ ] Test deployed application in browser
- [ ] Check error logs for any issues
- [ ] Monitor for 1-2 hours after deployment

## Post-Deployment
- [ ] Test login with demo credentials
- [ ] Verify API integration working
- [ ] Check performance with Lighthouse
- [ ] Monitor error tracking for issues
- [ ] Notify team of deployment
- [ ] Document any deployment notes
- [ ] Plan rollback strategy if needed

---

## Quick Pre-Deploy Run

```bash
#!/bin/bash

echo "Running pre-deployment checks..."

# Code quality
npm run lint && echo "✅ Lint passed"
npm run typecheck && echo "✅ Type check passed"
npm test && echo "✅ Tests passed"

# Build
npm run build && echo "✅ Build successful"

# Security
npm audit && echo "✅ Security audit clean"

# Docker (if applicable)
docker build -t rhub-frontend:test . && echo "✅ Docker build successful"

echo ""
echo "🎉 All pre-deployment checks passed!"
echo "Ready to deploy!"
```

Save as `scripts/pre-deploy.sh` and run with `bash scripts/pre-deploy.sh`
