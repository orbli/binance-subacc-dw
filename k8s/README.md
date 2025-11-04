# Kubernetes Deployment

This directory contains Kubernetes manifests for deploying the Binance Sub-Account Deposit Workflow application.

## Prerequisites

- A running Kubernetes cluster
- `kubectl` configured to access your cluster
- An Ingress controller installed (e.g., nginx-ingress)
- (Optional) cert-manager for automatic TLS certificates

## Configuration Steps

### 1. Update ConfigMap

Edit `configmap.yaml` and update:
- `CORS_ORIGIN`: Your application's public URL
- Other configuration values as needed

### 2. Create Secrets

**Option A: Using kubectl (recommended)**
```bash
kubectl create secret generic binance-subacc-secrets \
  --from-literal=BINANCE_API_KEY=your_actual_api_key \
  --from-literal=BINANCE_API_SECRET=your_actual_api_secret \
  --from-literal=KEYCLOAK_CLIENT_SECRET=your_actual_client_secret
```

**Option B: Using the secret.yaml file**
1. Make a copy: `cp secret.yaml secret-actual.yaml`
2. Edit `secret-actual.yaml` and replace all placeholders
3. Apply: `kubectl apply -f secret-actual.yaml`
4. **Important:** Do NOT commit `secret-actual.yaml` to version control!

### 3. Update Deployment Image

Edit `deployment.yaml` and replace:
```yaml
image: ghcr.io/YOUR_GITHUB_USERNAME/binance-subacc-dw:latest
```

With your actual GitHub username or organization name.

### 4. Update Ingress

Edit `ingress.yaml` and:
- Replace `binance-subacc.yourdomain.com` with your actual domain
- Adjust `ingressClassName` if you're not using nginx
- Uncomment TLS configuration if using HTTPS

## Deployment

### Deploy All Resources

Using kubectl:
```bash
kubectl apply -f .
```

Or using kustomize:
```bash
kubectl apply -k .
```

### Verify Deployment

```bash
# Check if pods are running
kubectl get pods -l app=binance-subacc

# Check service
kubectl get svc binance-subacc-service

# Check ingress
kubectl get ingress binance-subacc-ingress

# View logs
kubectl logs -l app=binance-subacc --tail=100 -f
```

### Access the Application

Once deployed, access the application at the domain configured in your Ingress.

## Updating the Application

When a new Docker image is pushed:

```bash
# Restart deployment to pull latest image
kubectl rollout restart deployment/binance-subacc-app

# Watch rollout status
kubectl rollout status deployment/binance-subacc-app
```

## Scaling

```bash
# Scale to 3 replicas
kubectl scale deployment/binance-subacc-app --replicas=3

# Enable autoscaling (requires metrics-server)
kubectl autoscale deployment/binance-subacc-app --min=2 --max=10 --cpu-percent=80
```

## Troubleshooting

### Check Pod Status
```bash
kubectl describe pod -l app=binance-subacc
```

### View Logs
```bash
kubectl logs -l app=binance-subacc --tail=100
```

### Check Events
```bash
kubectl get events --sort-by='.lastTimestamp'
```

### Test Health Endpoint
```bash
kubectl port-forward svc/binance-subacc-service 8080:80
curl http://localhost:8080/api/transaction/health
```

## Cleanup

To remove all resources:
```bash
kubectl delete -k .
# or
kubectl delete -f .
```
