import type { IntegrationRequirement } from '../types/perfume'

export const INTEGRATION_REQUIREMENTS: IntegrationRequirement[] = [
  {
    id: 'fastapi-backend',
    name: 'Python FastAPI Backend',
    category: 'Core Backend',
    description:
      'REST API layer responsible for authentication, store URL storage, AI image routing, catalogue normalization, and scheduled price checks.',
    requiredAccess: 'Run local Stage 2 FastAPI server (or deploy to HTTPS host) matching VITE_API_BASE_URL.',
    envVariables: ['VITE_API_BASE_URL', 'CORS_ORIGINS'],
    state: 'planned-stage-2',
    stage: 'Stage 2',
    documentationHint: 'Placeholder scaffolded in backend/README.md. Will be built after Stage 1 passes review.',
  },
  {
    id: 'vision-ai',
    name: 'Vision AI Perfume Recognition',
    category: 'AI Vision',
    description:
      'Identifies perfume brand, fragrance line, concentration (EDP/EDT/Parfum), and visible bottle size from an uploaded image.',
    requiredAccess: 'API key from Google Gemini Vision API or OpenAI Vision API (paid/free tier quota).',
    envVariables: ['VISION_AI_PROVIDER', 'GEMINI_API_KEY', 'OPENAI_API_KEY'],
    state: 'requires-api-key',
    stage: 'Stage 2',
    documentationHint: 'Image uploads are processed server-side so secret API keys never reach the browser.',
  },
  {
    id: 'retailer-feeds',
    name: 'Shopping Website Price Sources (3 URLs)',
    category: 'Retailer Data',
    description:
      'Fetches verified live price, currency, stock availability, and product URLs across each of your three configured shopping websites.',
    requiredAccess:
      'Official Retailer API keys, approved affiliate product feeds (e.g., Impact, CJ, Rakuten), or explicit written permission for automated access.',
    envVariables: ['RETAILER_1_API_KEY', 'RETAILER_2_API_KEY', 'RETAILER_3_API_KEY'],
    state: 'requires-authorization',
    stage: 'Stage 2',
    documentationHint:
      'PerfumeLens does not fabricate live prices or bypass retailer bot protections / CAPTCHAs.',
  },
  {
    id: 'database',
    name: 'Relational Database',
    category: 'Database',
    description:
      'Persists user accounts, configured store slots, normalized perfume catalogue entries, historical price snapshots, alerts, and notifications.',
    requiredAccess: 'SQLite file for local development, or PostgreSQL connection URI for production deployment.',
    envVariables: ['DATABASE_URL'],
    state: 'planned-stage-2',
    stage: 'Stage 2',
    documentationHint: 'SQLAlchemy 2.0 + Alembic migrations planned in Stage 2.',
  },
  {
    id: 'email-provider',
    name: 'Email Notification Delivery',
    category: 'Notifications',
    description:
      'Sends price-drop alert emails when a tracked perfume falls below your target price or percentage threshold.',
    requiredAccess: 'SMTP credentials (app password / relay) or API key for Resend, SendGrid, Postmark, or AWS SES.',
    envVariables: ['EMAIL_PROVIDER', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USERNAME', 'SMTP_PASSWORD', 'EMAIL_FROM'],
    state: 'requires-api-key',
    stage: 'Stage 2',
    documentationHint: 'In-app website notifications will run in parallel via the FastAPI database.',
  },
  {
    id: 'auth-security',
    name: 'Authentication & Session Security',
    category: 'Security',
    description:
      'Handles user registration, Argon2/bcrypt password hashing, and signed JWT access tokens for protected user data.',
    requiredAccess: 'A cryptographically random SECRET_KEY configured inside backend/.env.',
    envVariables: ['SECRET_KEY'],
    state: 'planned-stage-2',
    stage: 'Stage 2',
    documentationHint: 'Never commit SECRET_KEY or real API credentials to Git.',
  },
]
