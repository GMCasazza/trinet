# Trinet Application Containerization Guide

This guide covers the complete containerization setup for the Trinet Active Directory integration application, including Docker builds, CI/CD pipeline, and AWS ECR deployment.

## 🚀 Quick Start

### Prerequisites
- Docker installed and running
- AWS CLI configured
- Node.js 22+ (for local development)
- GitHub repository with secrets configured

### Local Build and Test
```bash
# Install dependencies
npm install

# Run full test suite
npm run test:full

# Build Docker image
npm run build

# Run container locally
npm run docker:run
```

## 📁 Project Structure

```
trinet/
├── .github/workflows/
│   └── ci-cd.yml              # GitHub Actions CI/CD pipeline
├── scripts/
│   ├── setup-ecr.sh          # ECR repository setup
│   ├── build.sh              # Docker build script
│   └── test.sh               # Test execution script
├── Dockerfile.optimized       # Multi-stage production Dockerfile
├── .dockerignore             # Docker build exclusions
└── CONTAINERIZATION.md       # This guide
```

## 🐳 Docker Configuration

### Dockerfile Features
- **Multi-stage build** for optimized production images
- **Security hardening** with non-root user
- **Alpine-based** images for minimal attack surface
- **Build argument injection** for environment variables
- **Health checks** for container monitoring
- **Signal handling** with dumb-init

### Build Arguments
- `BUILDTIME`: Build timestamp
- `VERSION`: Application version/tag
- `REVISION`: Git commit hash

## 🔧 Environment Configuration


### Required GitHub Secrets
```yaml
AWS_ACCESS_KEY_ID: your-aws-access-key
AWS_SECRET_ACCESS_KEY: your-aws-secret-key
TRINET_ENV: |
  NODE_ENV=production
  TRINET_API_URL=https://api.trinet.com
  AZURE_CLIENT_ID=your-client-id
  AZURE_CLIENT_SECRET=your-client-secret
  # ... other environment variables
```

## 🏗️ CI/CD Pipeline

### Workflow Triggers
- **Push to main**: Full pipeline with production deployment
- **Push to develop**: Full pipeline with staging deployment  
- **Pull requests**: Test and build only

### Pipeline Stages

#### 1. Test Stage
- Dependency installation
- ESLint linting
- TypeScript compilation check
- Unit tests execution
- Test results upload

#### 2. Build and Push Stage
- Multi-platform Docker build
- Secret injection (`TRINET_ENV`)
- ECR authentication and push
- Image tagging with metadata
- Build cache optimization

#### 3. Security Scanning
- Trivy vulnerability scanning
- SARIF report upload to GitHub Security

#### 4. Deployment
- **Staging**: Automatic deployment from `develop` branch
- **Production**: Automatic deployment from `main` branch
- Environment protection rules

## 🏪 AWS ECR Setup

### Automatic Setup
```bash
npm run setup:ecr
```

### Manual Setup
```bash
# Create repository
AWS_REGION=us-east-1 REPOSITORY_NAME=trinet-ad ./scripts/setup-ecr.sh
```

### Repository Configuration
- **Image scanning** enabled on push
- **Lifecycle policies** for automatic cleanup:
  - Keep last 10 production images
  - Keep last 5 development images  
  - Delete untagged images after 1 day
- **Encryption** with AES-256

## 🔒 Security Features

### Container Security
- Non-root user execution (UID 1001)
- Minimal base image (Alpine Linux)
- No sensitive data in image layers
- Read-only root filesystem where possible
- Capability dropping

### CI/CD Security
- Environment secrets injection
- Vulnerability scanning with Trivy
- SARIF security reporting
- AWS IAM role-based access
- Branch protection rules

## 📝 Available Scripts

### npm Scripts
```bash
npm run build         # Build Docker image with scripts
npm run build:docker  # Simple Docker build
npm run test:full     # Run comprehensive test suite
npm run setup:ecr     # Setup AWS ECR repository
npm run docker:run    # Run container with environment
npm run docker:shell  # Interactive container shell
```

### Direct Script Execution
```bash
./scripts/build.sh              # Build with options
./scripts/test.sh               # Full test suite
./scripts/setup-ecr.sh          # ECR setup
```

## 🌍 Environment Variables

### Build-time Variables
```bash
IMAGE_NAME=trinet-ad           # Docker image name
IMAGE_TAG=latest               # Docker image tag
DOCKERFILE=Dockerfile.optimized # Dockerfile to use
AWS_REGION=us-east-1           # AWS region
ECR_REPOSITORY=trinet-ad       # ECR repository name
PUSH_TO_ECR=true              # Auto-push to ECR
```

### Runtime Variables (in TRINET_ENV)
```bash
NODE_ENV=production
TRINET_API_URL=https://api.trinet.com
AZURE_CLIENT_ID=your-client-id
AZURE_CLIENT_SECRET=your-client-secret
AZURE_TENANT_ID=your-tenant-id
BLOB_STORAGE_CONNECTION_STRING=your-connection-string
# ... additional environment variables
```

## 🚀 Deployment

### Local Deployment
```bash
# Build and run locally
npm run build
npm run docker:run

# With custom environment
TRINET_ENV="$(cat .env.production)" npm run build
docker run --rm --env-file .env.production trinet-ad
```

### GitHub Actions Deployment
1. **Push to develop branch**: Triggers staging deployment
2. **Push to main branch**: Triggers production deployment
3. **Create pull request**: Runs tests and builds

### Manual ECR Deployment
```bash
# Login to ECR
aws ecr get-login-password --region us-east-1 | \
    docker login --username AWS --password-stdin \
    123456789012.dkr.ecr.us-east-1.amazonaws.com

# Build and push
PUSH_TO_ECR=true ./scripts/build.sh
```

## 🔍 Monitoring and Troubleshooting

### Container Health
```bash
# Check container health
docker ps
docker logs <container-id>

# Interactive debugging
npm run docker:shell
```

### CI/CD Debugging
- Check GitHub Actions logs
- Verify AWS credentials and permissions
- Confirm ECR repository exists
- Validate environment secrets

### Common Issues

#### Build Failures
- **Node modules not found**: Check `.dockerignore`
- **TypeScript errors**: Run `npm run lint` locally
- **Secret injection failed**: Verify `TRINET_ENV` secret format

#### Deployment Failures  
- **ECR authentication**: Check AWS credentials
- **Image not found**: Verify build and push succeeded
- **Environment issues**: Validate runtime environment setup

## 📊 Image Optimization

### Size Optimization
- Multi-stage builds reduce final image size
- Alpine Linux base (vs standard Node.js image)
- Production-only dependencies in final stage
- Efficient layer caching

### Performance Optimization
- Build cache utilization in CI/CD
- Parallel build processes
- Dependency caching between builds
- Registry layer compression

## 🤝 Contributing

### Development Workflow
1. Create feature branch
2. Make changes and test locally
3. Run `npm run test:full`
4. Create pull request
5. CI/CD runs tests and builds
6. Merge triggers deployment

### Testing Changes
```bash
# Test locally before pushing
npm run test:full

# Test Docker build
npm run build:docker

# Test with actual environment
TRINET_ENV="$(cat example.env)" npm run build
```

## 📚 Additional Resources

- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
- [AWS ECR Documentation](https://docs.aws.amazon.com/ecr/)
- [GitHub Actions Documentation](https://docs.github.com/en/actions)
- [Node.js Docker Guidelines](https://nodejs.org/en/docs/guides/nodejs-docker-webapp/)