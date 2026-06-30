# Deployment Guide

## Overview

RHub Frontend can be deployed to:
1. **Vercel** (recommended for Next.js) — Easiest, free tier available
2. **Docker** (Kubernetes-ready) — Full control, any cloud provider
3. **AWS/Azure/GCP** — Via Docker or managed services

---

## 1. Deploy to Vercel (Recommended)

### Prerequisites
- GitHub account with repo access
- Vercel account (free)
- `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_AUTH_URL` ready

### Setup

#### Option A: Via Vercel Dashboard
1. Go to https://vercel.com/new
2. Import GitHub repository
3. Select `rhub-frontend` folder as root
4. Add environment variables:
   ```
   NEXT_PUBLIC_API_URL=https://api.rhub.local/api
   NEXT_PUBLIC_AUTH_URL=https://api.rhub.local/auth
   NEXT_PUBLIC_APP_URL=https://rhub.local
   ```
5. Click "Deploy"

#### Option B: Via CLI
```bash
npm install -g vercel

# Login
vercel login

# Deploy (interactive)
vercel

# Or deploy to production
vercel --prod
```

### Post-Deployment
- URL: `https://rhub-frontend.vercel.app` (auto)
- Custom domain: Add in Vercel Dashboard
- Auto-deploys on `main` branch push
- Preview URLs on PR merges

---

## 2. Deploy to Docker

### Build Locally

```bash
# Build image
docker build -t rhub-frontend:latest .

# Run container
docker run -p 3000:3000 \
  -e NEXT_PUBLIC_API_URL=http://localhost:3001/api \
  rhub-frontend:latest

# View at http://localhost:3000
```

### Using Docker Compose

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f frontend

# Stop services
docker-compose down
```

### Push to Container Registry

```bash
# Tag image
docker tag rhub-frontend:latest ghcr.io/USERNAME/rhub-frontend:latest

# Login
docker login ghcr.io

# Push
docker push ghcr.io/USERNAME/rhub-frontend:latest
```

---

## 3. Deploy to Kubernetes

### Create Deployment Manifest

```yaml
# k8s/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: rhub-frontend
spec:
  replicas: 2
  selector:
    matchLabels:
      app: rhub-frontend
  template:
    metadata:
      labels:
        app: rhub-frontend
    spec:
      containers:
      - name: frontend
        image: ghcr.io/USERNAME/rhub-frontend:latest
        ports:
        - containerPort: 3000
        env:
        - name: NEXT_PUBLIC_API_URL
          value: "https://api.rhub.local/api"
        - name: NEXT_PUBLIC_AUTH_URL
          value: "https://api.rhub.local/auth"
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /
            port: 3000
          initialDelaySeconds: 5
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: rhub-frontend-svc
spec:
  type: LoadBalancer
  ports:
  - port: 80
    targetPort: 3000
  selector:
    app: rhub-frontend
```

### Deploy

```bash
kubectl apply -f k8s/deployment.yaml

# Check status
kubectl get pods -l app=rhub-frontend
kubectl get svc rhub-frontend-svc
```

---

## 4. CI/CD Pipeline (GitHub Actions)

### Workflow File
Already configured at `.github/workflows/deploy.yml`

### Jobs
1. **Quality** — Lint, typecheck, tests
2. **Build** — Next.js build check
3. **Docker** — Build & push image (main branch)
4. **Deploy Vercel** — Auto-deploy (main branch)
5. **Security** — Trivy vulnerability scan

### Setup Secrets

In GitHub Settings → Secrets:
```
VERCEL_TOKEN=<your-vercel-token>
VERCEL_ORG_ID=<your-vercel-org-id>
VERCEL_PROJECT_ID=<your-vercel-project-id>
```

### On Push to Main
- ✅ Lint + Tests run
- ✅ Build created
- ✅ Docker image pushed
- ✅ Auto-deployed to Vercel
- ✅ Security scan executed

---

## 5. Environment Configuration

### Environment Variables

**Production** (`.env.production`)
```
NEXT_PUBLIC_API_URL=https://api.rhub.local/api
NEXT_PUBLIC_AUTH_URL=https://api.rhub.local/auth
NEXT_PUBLIC_APP_URL=https://rhub.local
```

**Staging** (`.env.staging`)
```
NEXT_PUBLIC_API_URL=https://api-staging.rhub.local/api
NEXT_PUBLIC_AUTH_URL=https://api-staging.rhub.local/auth
NEXT_PUBLIC_APP_URL=https://staging.rhub.local
```

**Development** (`.env.local`)
```
NEXT_PUBLIC_API_URL=http://localhost:3001/api
NEXT_PUBLIC_AUTH_URL=http://localhost:3001/auth
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Setting Variables in Deployment Platforms

**Vercel Dashboard:**
- Settings → Environment Variables
- Add for each environment (Production, Preview, Development)

**Docker:**
```bash
docker run -e NEXT_PUBLIC_API_URL=... rhub-frontend:latest
```

**Kubernetes:**
```yaml
env:
- name: NEXT_PUBLIC_API_URL
  value: "https://api.rhub.local/api"
```

**GitHub Actions:**
```yaml
env:
  NEXT_PUBLIC_API_URL: ${{ secrets.API_URL }}
```

---

## 6. Performance Optimization

### Next.js Built-in
- ✅ Code splitting (automatic)
- ✅ Image optimization (next/image)
- ✅ CSS minification
- ✅ JavaScript minification
- ✅ Font optimization

### Monitoring

```bash
# Analyze bundle size
npm run build
# Check .next/server/ and .next/static/

# Lighthouse score
# Available in Vercel Dashboard
```

### Caching Strategy
- Static assets: 1 year
- API responses: 5 minutes (in-memory)
- User sessions: localStorage

---

## 7. Monitoring & Logging

### Vercel Monitoring
- Dashboard: https://vercel.com/dashboard
- Logs: Real-time deployment logs
- Analytics: Built-in Web Analytics

### Docker Logs
```bash
docker logs rhub-frontend
docker logs -f rhub-frontend  # Follow
```

### Kubernetes Logs
```bash
kubectl logs -l app=rhub-frontend
kubectl logs -f POD_NAME
```

---

## 8. Troubleshooting

### Build Fails
```bash
# Check Node version
node --version  # Should be 18+

# Clear cache
rm -rf .next node_modules
npm install
npm run build
```

### Environment Variables Not Working
- ✅ Prefix with `NEXT_PUBLIC_` for client-side
- ✅ Restart dev server after changing `.env.local`
- ✅ Check correct environment (prod/staging/dev)

### Docker Image Too Large
- Use multi-stage build (already done)
- Check `.dockerignore`
- Verify Node alpine image

### Port Already in Use
```bash
# Kill process on port 3000
lsof -ti :3000 | xargs kill -9

# Or use different port
docker run -p 3001:3000 rhub-frontend:latest
```

---

## 9. Health Checks

### Vercel
```bash
curl https://rhub-frontend.vercel.app/
# Expected: 200 OK
```

### Docker
```bash
docker logs rhub-frontend | grep "ready"
# Expected: "ready - started server on 0.0.0.0:3000"
```

### Kubernetes
```bash
kubectl get pods
# Expected: STATUS = Running, READY = 1/1
```

---

## 10. Rollback

### Vercel
- Dashboard → Deployments → Select previous version → Promote to Production

### Docker
```bash
# Pull previous version
docker pull ghcr.io/USERNAME/rhub-frontend:previous-tag

# Run previous version
docker run -p 3000:3000 ghcr.io/USERNAME/rhub-frontend:previous-tag
```

### Kubernetes
```bash
# Rollback to previous deployment
kubectl rollout undo deployment/rhub-frontend

# Or specify revision
kubectl rollout history deployment/rhub-frontend
kubectl rollout undo deployment/rhub-frontend --to-revision=3
```

---

## 11. Security Checklist

- [ ] Environment variables don't contain secrets
- [ ] API keys in `.env` (local only, never committed)
- [ ] HTTPS enforced in production
- [ ] CORS headers configured correctly
- [ ] Security headers set (X-Frame-Options, etc.)
- [ ] Docker image scanned for vulnerabilities
- [ ] GitHub branch protection enabled
- [ ] Vercel preview deployments restricted

---

## 12. Cost Estimation

### Vercel
- **Free tier:** 100 GB bandwidth/month
- **Pro:** $20/month for team collaboration
- **Enterprise:** Custom pricing

### Docker/Self-hosted
- **AWS EC2:** ~$10/month (t3.micro)
- **DigitalOcean:** ~$5/month (droplet)
- **Railway:** ~$7/month (usage-based)
- **Render:** ~$10/month (starter plan)

### Kubernetes (AWS EKS)
- Cluster: ~$0.10/hour
- Nodes: Depends on instance size
- Total: ~$100+/month minimum

---

## Quick Start

### Fastest Deployment (Vercel)
```bash
# 1. Push to GitHub
git push origin main

# 2. Go to https://vercel.com/new
# 3. Import repo
# 4. Add env vars
# 5. Click Deploy

# Done! App live in ~2 minutes
```

### Docker Deployment
```bash
# 1. Build
docker build -t rhub-frontend:latest .

# 2. Push
docker push ghcr.io/USERNAME/rhub-frontend:latest

# 3. Deploy (Kubernetes/Docker Swarm)
kubectl apply -f k8s/deployment.yaml

# Done!
```
