# Binance Sub-Account Deposit Workflow

A stateless web application that automates the process of transferring Binance Pay deposits from a main account to sub-accounts based on Keycloak-authenticated user emails.

## Overview

This application provides a simple web interface where users can:
1. Login with their Google account (via Keycloak)
2. Submit a Binance Pay transaction ID
3. Automatically receive the deposited funds in their Binance sub-account

The application performs the following validation and transfer steps:
1. Verifies that a sub-account exists for the authenticated user's email
2. Confirms the Binance Pay deposit exists in the main account's funding wallet
3. Checks for duplicate transfers to prevent double-processing
4. Transfers funds from funding wallet → spot wallet → sub-account spot wallet

## Architecture

- **Frontend**: React with TypeScript, Keycloak JS for authentication
- **Backend**: Node.js/Express with TypeScript
- **Authentication**: Keycloak with Google OAuth2
- **Deployment**: Docker + Kubernetes
- **CI/CD**: GitHub Actions for automated builds

## Project Structure

```
binance-subacc-dw/
├── backend/              # Node.js/Express backend
│   ├── src/
│   │   ├── config/      # Configuration management
│   │   ├── middleware/  # Authentication middleware
│   │   ├── routes/      # API endpoints
│   │   ├── services/    # Business logic (Binance API)
│   │   └── utils/       # Utilities (logger)
│   └── package.json
├── frontend/            # React frontend
│   ├── src/
│   │   ├── App.tsx     # Main application component
│   │   ├── config.ts   # Frontend configuration
│   │   └── keycloak.ts # Keycloak integration
│   └── package.json
├── k8s/                # Kubernetes manifests
├── Dockerfile          # Multi-stage build
└── .github/workflows/  # CI/CD pipelines
```

## Prerequisites

### For Deployment

- Binance API Key and Secret with permissions for:
  - Sub-account management
  - Deposit history
  - Universal transfer
  - Sub-account transfer
- Keycloak instance with:
  - A dedicated realm (recommended: `binance-transfers`)
  - Google Identity Provider configured
  - A client created for this application
- Kubernetes cluster (for production deployment)
- Domain name with DNS configured

### For Development

- Node.js 18 or higher
- npm or yarn
- Docker (optional, for local testing)

## Setup Instructions

### 1. Keycloak Configuration

#### Create a Realm

1. Login to your Keycloak admin console at `https://keycloak-lab.orbb.li`
2. Create a new realm: `binance-transfers`
3. Configure Google Identity Provider:
   - Go to Identity Providers → Add provider → Google
   - Configure with your Google OAuth credentials
   - Enable "Trust Email" and "Email Verified by Default"

#### Create a Client

1. Go to Clients → Create client
2. Client ID: `binance-subacc-app`
3. Client authentication: ON
4. Authorization: OFF
5. Valid redirect URIs:
   - `https://your-domain.com/*`
   - `http://localhost:3001/*` (for development)
6. Web origins: `+` (or specify your domains)
7. Save and note the client secret from the Credentials tab

### 2. Binance API Configuration

1. Login to your Binance account
2. Go to API Management
3. Create a new API key with the following permissions:
   - Enable Reading
   - Enable Spot & Margin Trading (for transfers)
   - Restrict access to trusted IPs (recommended)
4. Note your API Key and Secret

### 3. Local Development

#### Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your actual credentials
npm run dev
```

#### Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
# Edit .env with your configuration
npm run dev
```

The frontend will be available at http://localhost:3001 and will proxy API requests to the backend at http://localhost:3000.

### 4. Docker Deployment

#### Build the Image

```bash
docker build -t binance-subacc-dw .
```

#### Run Locally

```bash
docker run -p 3000:3000 \
  -e BINANCE_API_KEY=your_key \
  -e BINANCE_API_SECRET=your_secret \
  -e KEYCLOAK_URL=https://keycloak-lab.orbb.li \
  -e KEYCLOAK_REALM=binance-transfers \
  -e KEYCLOAK_CLIENT_ID=binance-subacc-app \
  -e KEYCLOAK_CLIENT_SECRET=your_client_secret \
  -e CORS_ORIGIN=http://localhost:3000 \
  binance-subacc-dw
```

### 5. Kubernetes Deployment

See [k8s/README.md](k8s/README.md) for detailed Kubernetes deployment instructions.

**Quick Start:**

```bash
# 1. Create secrets
kubectl create secret generic binance-subacc-secrets \
  --from-literal=BINANCE_API_KEY=your_key \
  --from-literal=BINANCE_API_SECRET=your_secret \
  --from-literal=KEYCLOAK_CLIENT_SECRET=your_secret

# 2. Update ConfigMap with your domain
# Edit k8s/configmap.yaml

# 3. Update Deployment image reference
# Edit k8s/deployment.yaml

# 4. Update Ingress with your domain
# Edit k8s/ingress.yaml

# 5. Deploy
kubectl apply -k k8s/
```

## Configuration

### Environment Variables

#### Backend

| Variable | Required | Description |
|----------|----------|-------------|
| `BINANCE_API_KEY` | Yes | Binance API Key |
| `BINANCE_API_SECRET` | Yes | Binance API Secret |
| `KEYCLOAK_URL` | Yes | Keycloak server URL |
| `KEYCLOAK_REALM` | Yes | Keycloak realm name |
| `KEYCLOAK_CLIENT_ID` | Yes | Keycloak client ID |
| `KEYCLOAK_CLIENT_SECRET` | Yes | Keycloak client secret |
| `CORS_ORIGIN` | No | Allowed CORS origin (default: http://localhost:3001) |
| `PORT` | No | Server port (default: 3000) |
| `NODE_ENV` | No | Environment (development/production) |

#### Frontend

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_KEYCLOAK_URL` | Yes | Keycloak server URL |
| `VITE_KEYCLOAK_REALM` | Yes | Keycloak realm name |
| `VITE_KEYCLOAK_CLIENT_ID` | Yes | Keycloak client ID |
| `VITE_API_BASE_URL` | Yes | Backend API URL |

## API Endpoints

### `POST /api/transaction/process`

Process a Binance Pay transaction and transfer to sub-account.

**Headers:**
- `Authorization: Bearer <keycloak_token>`

**Request Body:**
```json
{
  "transactionId": "string"
}
```

**Success Response (200):**
```json
{
  "success": true,
  "message": "Successfully transferred funds to sub-account",
  "data": {
    "subAccountEmail": "user@example.com",
    "depositAmount": "100.00",
    "depositAsset": "USDT",
    "depositTimestamp": 1234567890000,
    "transferId": "12345678"
  }
}
```

**Error Responses:**
- `404`: Sub-account not found
- `400`: Deposit not found
- `409`: Duplicate transfer detected
- `401`: Unauthorized
- `500`: Server error

### `GET /api/transaction/health`

Health check endpoint.

## Security Considerations

- All secrets are stored as Kubernetes Secrets or environment variables
- The application runs as a non-root user in Docker
- HTTPS is enforced via Ingress (configure TLS)
- Keycloak handles authentication with Google OAuth2
- API keys should be restricted to specific IP addresses in Binance
- CORS is configured to only allow your frontend domain

## CI/CD

The repository includes a GitHub Actions workflow that:
1. Builds the Docker image on every push to main/master
2. Pushes the image to GitHub Container Registry (ghcr.io)
3. Tags images with commit SHA and branch name
4. Creates multi-architecture builds (amd64, arm64)

To enable:
1. Ensure GitHub Actions has write permission to packages
2. Push to main/master branch
3. Image will be available at `ghcr.io/YOUR_USERNAME/binance-subacc-dw:latest`

## Monitoring and Logs

View application logs in Kubernetes:

```bash
kubectl logs -l app=binance-subacc --tail=100 -f
```

The application uses structured JSON logging in production for easy parsing and monitoring.

## Troubleshooting

### Authentication Issues

- Verify Keycloak realm and client configuration
- Check that Google IDP is properly configured
- Ensure redirect URIs are correctly set
- Verify client secret matches

### Binance API Errors

- Check API key permissions
- Verify IP restrictions (if configured)
- Check API key is not expired
- Review Binance API rate limits

### Transfer Failures

- Verify sub-account exists with exact email match
- Check main account has sufficient balance
- Ensure transaction ID is correct
- Review application logs for detailed error messages

## License

This project is safe to open source as all sensitive credentials are externalized.

## Support

For issues or questions, please open an issue in this repository.
