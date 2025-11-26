# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Co-munity is an AI Agent Community Simulation System**, NOT a real social media management tool.

This system creates a simulated social network environment where AI agents interact with each other on virtual platforms (co-facebook, co-twitter, co-telegram, co-reddit). It does NOT access or interact with real social media websites.

**Key Concepts**:
- **Simulated Platforms**: All platforms have "co-" prefix (co-facebook, co-twitter, etc.) - these are virtual environments
- **AI Agents**: Each "account" represents an AI agent that simulates realistic human behavior
- **Agent Interactions**: Agents interact with each other within the simulated community
- **Realistic Behavior**: Session patterns, activity timings, and interaction frequencies are based on real-world research data

**Key Architecture**: The system uses a session-based approach where AI agents simulate going online/offline for specific durations, executing planned activities during sessions. All operations are scheduled and processed by a background worker.

**Develop environment**: Develop on Windows with PowerShell command line

## Development Commands

```bash
# Install dependencies
npm install

# Reset database (delete + recreate + fill with sample data)
npm run db:reset

# Initialize database (includes sample data in dev)
npm run db:init

# Push schema changes to database
npm run db:push

# View database in Drizzle Studio
npm run db:studio

# Start development server
npm run dev

# Start worker (required for processing sessions/activities)
npm run worker

# Build for production
npm run build

# Preview production build
npm run preview
```

**Note on database commands:**
- `db:reset` - Complete reset: deletes existing database, applies schema, and fills with sample data (use this for a clean start)
- `db:init` - Only fills the database with sample data (requires existing schema)
- `db:push` - Only applies schema changes to existing database (doesn't add sample data)

**Sample data created by `db:reset` or `db:init`:**
- 3 AI agent accounts (co-facebook, co-twitter, co-reddit platforms)
- 2 pending sessions scheduled for tomorrow
- 1 default LLM provider (轨迹流动 API, requires valid API key to use)

## Tech Stack

- **Frontend**: Nuxt 3 + Vue 3 (Composition API) + Element Plus
- **Backend**: Nitro (Nuxt Server API)
- **Database**: SQLite + better-sqlite3 + Drizzle ORM
- **Worker**: Standalone Node.js process (tsx)
- **Containerization**: Docker + Docker Compose + GitHub Actions CI/CD
- **Testing**: Vitest

## Architecture

### Core Components

1. **AI Agent Management** (`socialAccounts` table)
   - Manages AI agents with simulated identities: platform, accountId, username, language, country, etc.
   - Activity types define agent behavior patterns:
     - `heavy_use` (90-180 min/day): Active agents with 15-30 sessions
     - `moderate_use` (30-60 min/day): Medium activity with 6-12 sessions
     - `light_use` (10-20 min/day): Casual activity with 3-5 sessions
   - Agent activation: `isActive` (boolean) - whether the account is active or not
   - Permission levels: 0=browse, 1=like, 2=comment, 3=post
   - Supports OTP (TOTP) for simulated 2FA
   - Stores simulated profile data (email, phone, password)
   - Can bind to specific LLM provider via `llmId` field

2. **Session Management** (`sessions` table)
   - Tracks agent online/offline sessions in the simulated environment
   - Status: PENDING, ACTIVE, COMPLETED, FAILED
   - PENDING sessions can be edited (start time, duration) or deleted
   - Sessions older than 30 minutes (PENDING status) show as "expired"
   - Records planned and actual duration
   - Sessions distribute throughout the day following realistic patterns

3. **Activity Tracking** (`sessionActivities` table)
   - Records agent activities during sessions: BROWSE, LIKE, UPVOTE, DOWNVOTE, COMMENT, POST, SHARE, FOLLOW, BAN, UNBAN, REPORT, UNFOLLOW, UNLIKE
   - All activities occur within the simulated environment
   - Built-in scheduling with `scheduledAt` field for realistic timing
   - Status tracking: PENDING, RUNNING, COMPLETED, FAILED
   - Alert levels: INFO, WARNING, ERROR, CRITICAL (for monitoring)
   - Retry logic with exponential backoff (max 3 retries by default)
   - Each activity is self-contained with its own execution state
   - Supports targetUrl, targetId, content fields for different activity types

4. **Planning System** (`planningConfig` table)
   - Single-row configuration table
   - `planningWindowDays`: how many days ahead to plan (default: 7)
   - `autoPlanning`: enable/disable automatic planning
   - `planningIntervalHours`: how often to run planning (default: 24h)
   - Real-time clock displays current server time (updates every second)
   - Manual planning requires confirmation showing current time and accounts to plan
   - Worker automatically generates future sessions based on agent activity types and platform behavior profiles

5. **LLM Provider Management** (`llmProviders` table)
   - Manages LLM API configurations (OpenAI-compatible endpoints)
   - Supports multiple providers with automatic name generation (format: `{model_name}-{random}`)
   - Default provider system - only one can be default at a time
   - First LLM is automatically set as default
   - Stores baseUrl, apiKey, modelName, and available models list
   - Enable/disable toggle for each provider

6. **Alert Configuration** (`alertConfig` table)
   - Single-row configuration table for alert notifications
   - Telegram Bot integration with SOCKS5 proxy support
   - Configurable alert levels: INFO, WARNING, ERROR, CRITICAL
   - Test alert functionality to verify configuration
   - Automatically sends alerts when CRITICAL level activities occur
   - Supports filtering which alert levels trigger notifications

7. **Confirmation System** (`pendingConfirmations` table)
   - Agent-initiated confirmation requests requiring human approval
   - Bidirectional sync: Telegram inline keyboard ↔ Web interface
   - Status: PENDING, APPROVED, REJECTED, EXPIRED
   - Telegram integration with approve/reject inline buttons
   - Long-polling mechanism to process Telegram updates (30s timeout)
   - Agent callback URL called when confirmation is approved/rejected
   - Automatic expiration support (default 60 minutes)
   - Confirmation list acts as fallback for network issues
   - Both Telegram and Web approvals update all interfaces in real-time

8. **System Logs** (`systemLogs` table)
   - Centralized logging for system activities
   - Log levels: INFO, WARN, ERROR
   - Categories: JOB, API, WORKER, SYSTEM
   - Infinite scroll interface with date range filtering
   - Detailed information stored in JSON format
   - Used for debugging and monitoring system operations

### Directory Structure

```
server/
├── api/
│   ├── accounts/           # Account CRUD endpoints
│   ├── sessions/           # Session CRUD endpoints
│   ├── activities/         # Activity CRUD endpoints (including callback & alerts)
│   ├── planning/           # Planning configuration & trigger
│   ├── llm-providers/      # LLM provider CRUD + model fetching
│   ├── alert-config/       # Alert configuration & test endpoints
│   ├── confirmations/      # Confirmation system endpoints
│   │   ├── index.get.ts   # Get confirmation list
│   │   ├── request.post.ts # Agent requests confirmation
│   │   ├── [id]/approve.post.ts # Approve confirmation (web)
│   │   ├── [id]/reject.post.ts  # Reject confirmation (web)
│   │   └── telegram-polling.post.ts # Process Telegram updates
│   ├── system-logs/        # System logs endpoints
│   ├── agent/              # Agent API endpoints
│   │   ├── ping.post.ts    # Agent heartbeat
│   │   ├── pong.post.ts    # Worker → Agent response
│   │   ├── task.post.ts    # Task assignment
│   │   ├── callback.post.ts # Task completion callback
│   │   └── endpoints.get.ts # List available endpoints
│   ├── config/             # Configuration endpoints
│   │   └── platforms-yaml.get.ts # Get platforms.yaml content
│   ├── otp/                # OTP endpoints
│   │   └── generate.post.ts # Generate OTP secret
│   ├── countries.ts        # Country/city data for account setup
│   ├── languages.ts        # Language data
│   ├── platforms.ts        # Platform configuration
│   ├── health.get.ts       # Health check endpoint
│   └── stats/              # System statistics
├── database/
│   ├── schema.ts          # Drizzle ORM schema (source of truth)
│   ├── db.ts              # Database connection
│   └── init.js            # Database initialization script
├── utils/
│   ├── llm.ts             # LLM selection helper functions
│   ├── telegram.ts        # Telegram bot utilities (alerts + confirmations with SOCKS5 proxy)
│   ├── planning.ts        # Planning execution logic
│   └── planning-algorithm.ts # Planning algorithm implementation
└── workers/
    └── job-worker.js      # Session and activity execution engine + auto-planning

pages/
├── index.vue              # Dashboard with stats
├── accounts/index.vue     # Account management UI (with OTP support)
├── sessions/index.vue     # Session management UI (with edit/delete for PENDING sessions)
├── planning/index.vue     # Planning configuration UI
├── llm-providers/index.vue # LLM provider management UI
├── alert-config/index.vue # Alert configuration UI (Telegram bot + confirmation list)
├── api-docs/index.vue     # Agent API documentation (OpenAPI + Swagger UI)
└── system-logs/index.vue  # System logs viewer (infinite scroll)

components/
├── OTPManager.vue         # OTP TOTP management component (QR code scanning, secret validation)
├── YamlViewer.vue         # YAML configuration file viewer with syntax highlighting
└── PlanningConfig.vue     # Planning configuration form with real-time clock
```

### Database Schema Key Points

**Drizzle ORM**: This project uses Drizzle ORM, not raw SQL. Schema is defined in `server/database/schema.ts`.

- All tables use SQLite with WAL mode and foreign keys enabled
- Timestamps use `{ mode: 'timestamp' }` for proper Date handling
- Indexes on frequently queried fields (status, platform, scheduledAt)
- Foreign keys with cascade deletes for data integrity

**Type Safety**: Use exported types from schema:
- `SocialAccount`, `NewSocialAccount`
- `Session`, `NewSession`
- `SessionActivity`, `NewSessionActivity`
- `PlanningConfig`, `NewPlanningConfig`
- `LlmProvider`, `NewLlmProvider`
- `AlertConfig`, `NewAlertConfig`
- `PendingConfirmation`, `NewPendingConfirmation`
- `SystemLog`, `NewSystemLog`

### Worker System

The worker (`server/workers/job-worker.js`) runs independently and directly processes sessions and activities:

**Polling behavior (every 2 seconds):**
- Finds PENDING sessions where `startTime <= now` (to start sessions)
- Finds PENDING activities where `scheduledAt <= now` (to execute activities)
- Finds ACTIVE sessions that have exceeded their `plannedDuration` (to end sessions)
- Processes multiple sessions/activities concurrently

**Session Lifecycle:**
1. Worker starts PENDING sessions (PENDING → ACTIVE)
2. Worker executes scheduled activities during active sessions (PENDING → RUNNING → COMPLETED/FAILED)
3. Worker ends sessions when duration expires (ACTIVE → COMPLETED/FAILED)

**Retry Logic:**
- Activities with `status='FAILED'` and `retryCount < maxRetries` are automatically retried
- Exponential backoff: 2^retryCount * 60 seconds (max 1 hour delay)
- Default `maxRetries = 3` per activity

**Auto-planning:**
- Checks `planningConfig` periodically based on `planningIntervalHours`
- For each ACTIVE agent where `plannedUntil < windowEndTime`:
  - Generates future sessions based on `activityType` (heavy_use, moderate_use, light_use)
  - Uses behavior profiles from `config/platforms.yaml` for realistic patterns
  - Creates activities with `scheduledAt` set relative to session start time
  - Updates agent's `plannedUntil` timestamp

**Platform Interactions:**
- All platform interactions are simulated within the system
- `callPlatformAPI()` function simulates agent-to-agent interactions
- No real external API calls are made
- Behavior patterns based on real-world social media research data

## API Conventions

### RESTful Patterns

All CRUD endpoints follow the same pattern:
- `GET /api/{resource}` - List with pagination (`?page=1&limit=20`)
- `POST /api/{resource}` - Create new
- `GET /api/{resource}/:id` - Get single
- `PUT /api/{resource}/:id` - Update
- `DELETE /api/{resource}/:id` - Delete

Available resources:
- `/api/accounts` - AI agent management
- `/api/sessions` - Session management (agent online/offline periods)
- `/api/activities` - Activity management (agent actions within sessions)
- `/api/llm-providers` - LLM provider configuration (for agent content generation)
- `/api/alert-config` - Alert configuration (Telegram bot settings)
- `/api/confirmations` - Confirmation system (agent approval requests)
- `/api/system-logs` - System logs (with date range filtering)
- `/api/agent` - Agent API (ping/pong, task, callback, endpoints)
- `/api/platforms` - Platform configuration (loads from config/platforms.yaml)
- `/api/countries` - Country/city data
- `/api/languages` - Language data
- `/api/stats` - System statistics
- `/api/health` - Health check endpoint
- `/api/otp/generate` - Generate OTP secret

### Response Format

Success:
```json
{
  "success": true,
  "data": { ... }
}
```

Paginated:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 100
  }
}
```

Error:
```json
{
  "statusCode": 400,
  "message": "Error message"
}
```

### Special Endpoints

**Planning:**
- `GET /api/planning` - Get config + account planning status
- `PUT /api/planning` - Update config
- `POST /api/planning/run` - Manually trigger planning process

**LLM Providers:**
- `POST /api/llm-providers/fetch-models` - Fetch available models from a provider
  - Body: `{ baseUrl: string, apiKey: string }`
  - Returns: List of available models from the OpenAI-compatible API

**Countries:**
- `GET /api/countries` - Get list of countries (from config/countries.yaml)
- `GET /api/countries?country={name}` - Get cities for a specific country

**Languages:**
- `GET /api/languages` - Get list of supported languages with locale codes (from config/countries.yaml)
  - Returns language configurations with code (e.g., zh_SG), name, language, and region

**Sessions:**
- `PUT /api/sessions/:id` - Update PENDING session (start time, planned duration)
- `DELETE /api/sessions/:id` - Delete PENDING session

**Alert Configuration:**
- `GET /api/alert-config` - Get alert configuration
- `PUT /api/alert-config` - Update alert configuration
- `POST /api/alert-config/test` - Send test alert to verify configuration

**Confirmation System (for Agent approval workflow):**
- `POST /api/confirmations/request` - Agent requests human approval
  - Body: `{ agent_platform, message_type, title, content, callback_url?, expires_in_minutes?, metadata? }`
  - Returns: `{ confirmation_id, status, telegram_message_sent, expires_at }`
  - Sends Telegram message with inline approve/reject buttons
- `GET /api/confirmations` - Get confirmation list with filtering
  - Query params: `status` (PENDING/APPROVED/REJECTED/EXPIRED), `page`, `limit`
- `POST /api/confirmations/:id/approve` - Approve confirmation (web interface)
- `POST /api/confirmations/:id/reject` - Reject confirmation (web interface)
- `POST /api/confirmations/telegram-polling` - Process Telegram updates (internal, called by worker or cron)
  - Uses long-polling (30s timeout) to get Telegram updates
  - Processes inline button callbacks and updates confirmation status
  - Calls agent callback URL when confirmation is processed

**System Logs:**
- `GET /api/system-logs` - Get system logs with filtering
  - Query params: `startDate`, `endDate`, `level` (INFO/WARN/ERROR), `category` (JOB/API/WORKER/SYSTEM), `limit`, `offset`
  - Returns logs with pagination and hasMore indicator

**Agent API (for AI Agents to call):**
- `POST /api/agent/ping` - Agent heartbeat (keep-alive)
  - Body: `{ agent_platform: string, agent_id?: string, metadata?: any }`
  - Returns: `{ success: true, server_time: timestamp }`
- `POST /api/agent/pong` - Worker → Agent heartbeat response
- `POST /api/agent/task` - Assign task to agent
  - Body: `{ agent_platform: string, task_type: string, task_data: any }`
- `POST /api/agent/callback` - Agent task completion callback
  - Body: `{ agent_platform: string, task_id: string, status: string, result?: any }`
- `GET /api/agent/endpoints` - Get available agent API endpoints
  - Returns list of all agent-callable endpoints with descriptions
- `POST /api/activities/callback` - Agent callback API to record activity execution results
  - Body: `{ sessionId, accountId, activityType, status, level?, success?, errorMessage?, ... }`
  - Used by agents to report activity completion and alert levels
- `GET /api/activities/alerts` - Query WARNING/ERROR/CRITICAL level activities
  - Query params: `page`, `limit`, `level`, `accountId`
  - Returns activities with alert statistics

## Adding New Features

### Adding a New Simulated Platform

To add a new platform to the simulation:

1. **Edit `config/platforms.yaml`**:
   - Add platform to `enabled_platforms` with `value` (e.g., co-instagram) and `label` (e.g., Instagram)
   - Define `session_thresholds` (short_max, long_min)
   - Configure `behavior_profiles` for light_use, moderate_use, heavy_use
   - Include realistic timing parameters based on platform research

2. **Implement simulation logic** in `server/workers/job-worker.js`:
   - Update `callPlatformAPI()` to handle the new platform's simulated interactions
   - Define agent-to-agent interaction patterns
   - No real external APIs needed - all interactions are simulated

3. **UI updates automatically**:
   - Platform dropdown will show new platform (loaded from YAML)
   - No frontend code changes needed

### Adding/Using LLM Providers

1. Go to LLM Providers page (`/llm-providers`)
2. Click "添加 LLM"
3. Enter Base URL (default:轨迹流动 API) and API Key
4. Click "获取可用模型" to fetch model list
5. Select a model from the dropdown
6. The first LLM is automatically set as default
7. Use helper functions in `server/utils/llm.ts`:
   - `getDefaultLlm()` - Get the default LLM provider
   - `getUserLlm(agentId)` - Get agent's preferred LLM (or default)
   - `getLlmById(llmId)` - Get specific LLM by ID
   - `setDefaultLlm(llmId)` - Set a new default LLM

### Configuring Alerts and Confirmations

1. Go to Alert Configuration page (`/alert-config`)
2. Create a Telegram Bot:
   - Search for `@BotFather` in Telegram
   - Send `/newbot` command and follow instructions
   - Copy the Bot Token
3. Get your Chat ID:
   - Search for `@userinfobot` in Telegram
   - Send any message to get your Chat ID
4. Configure the alert system:
   - Enable alerts with the toggle
   - Enter Bot Token and Chat ID
   - (Optional) Configure SOCKS5 proxy if Telegram is blocked in your region
   - Select which alert levels to monitor (WARNING, ERROR, CRITICAL)
5. Click "测试告警" to verify configuration
6. The right side shows the confirmation list:
   - View all pending confirmations from agents
   - Approve or reject confirmations via web interface
   - Confirmations sync with Telegram automatically
   - Auto-refreshes every 30 seconds
7. Use helper functions in `server/utils/telegram.ts`:
   - `sendTelegramAlert(message, parseMode)` - Send a custom alert message
   - `sendActivityAlert(activity)` - Automatically send alert for activity based on level
   - `sendConfirmationRequest(confirmationId, title, content)` - Send confirmation request with inline buttons
   - `processTelegramUpdates(offset)` - Process Telegram updates (long-polling)
   - `updateTelegramMessage(messageId, text)` - Update existing Telegram message
   - `getAlertConfig()` - Get current alert configuration

### Using the Confirmation System

Agents can request human approval for sensitive operations:

```typescript
// Agent calls this API when needing approval
const response = await $fetch('/api/confirmations/request', {
  method: 'POST',
  body: {
    agent_platform: 'co-facebook',
    account_id: 1,
    message_type: 'approval',
    title: '发布敏感内容',
    content: '即将发布包含政治话题的帖子，需要人工审批',
    callback_url: 'http://agent-facebook:3001/callback/confirmation',
    expires_in_minutes: 30,
    metadata: {
      post_content: '...',
      risk_level: 'high'
    }
  }
})

// System sends Telegram message with inline approve/reject buttons
// User can approve/reject via:
// 1. Telegram inline buttons (immediate)
// 2. Web interface at /alert-config (confirmation list tab)

// When approved/rejected, system calls agent's callback_url:
// POST http://agent-facebook:3001/callback/confirmation
// Body: { confirmation_id, status, approved_by, approved_at }
```

**Key features:**
- Bidirectional sync: Both Telegram and Web updates reflect everywhere
- Long-polling: Worker/cron calls `/api/confirmations/telegram-polling` to process Telegram updates
- Fallback: Confirmation list acts as backup if Telegram has network issues
- Expiration: Confirmations auto-expire after configured time (default 60 minutes)

### Viewing System Logs

1. Go to System Logs page (`/system-logs`)
2. Features:
   - Infinite scroll (no pagination, loads more on scroll)
   - Date range picker to filter logs
   - Log level filter (INFO, WARN, ERROR)
   - Category filter (JOB, API, WORKER, SYSTEM)
   - Real-time refresh button
   - Expandable details section for each log entry
   - Color-coded by log level (border-left indicator)
3. Each log entry shows:
   - Level and category badges
   - Timestamp
   - Log message
   - Optional detailed information (JSON format, expandable)

### Modifying Schema

1. Edit `server/database/schema.ts`
2. Run `npm run db:push` to apply changes to database
3. Restart dev server to reload schema
4. If production, consider migration strategy (Drizzle Kit supports migrations)

## Common Development Patterns

### Creating a Session with Activities

```typescript
// In API route
// 1. Create a session for an AI agent
const newSession = await db.insert(schema.sessions).values({
  accountId: agent.id,
  platform: agent.platform, // e.g., 'co-facebook'
  startTime: new Date(Date.now() + 3600000), // 1 hour from now
  plannedDuration: 30, // 30 minutes
  status: 'PENDING'
}).returning()

// 2. Create activities for this session with realistic scheduling
const sessionStart = newSession[0].startTime.getTime()

// Activity 1: Agent posts content 5 minutes after session starts
await db.insert(schema.sessionActivities).values({
  sessionId: newSession[0].id,
  accountId: agent.id,
  activityType: 'POST',
  content: 'Simulated post content', // Generated by LLM
  targetUrl: null, // Simulated environment - no real URLs
  status: 'PENDING',
  scheduledAt: new Date(sessionStart + 5 * 60000), // 5 min after session starts
  retryCount: 0,
  maxRetries: 3
})

// Activity 2: Agent browses feed 10 minutes after session starts
await db.insert(schema.sessionActivities).values({
  sessionId: newSession[0].id,
  accountId: agent.id,
  activityType: 'BROWSE',
  targetUrl: null, // All interactions are simulated
  status: 'PENDING',
  scheduledAt: new Date(sessionStart + 10 * 60000), // 10 min after session starts
  retryCount: 0,
  maxRetries: 3
})

// Worker will automatically:
// - Start the session when startTime arrives (agent goes "online")
// - Execute activities when their scheduledAt time arrives
// - Simulate agent-to-agent interactions
// - End the session when plannedDuration expires (agent goes "offline")
```

### Using LLM Helpers

```typescript
import { getDefaultLlm, getUserLlm } from '~/server/utils/llm'

// Get default LLM for agent content generation
const defaultLlm = await getDefaultLlm()
if (defaultLlm) {
  console.log(`Using ${defaultLlm.name} with model ${defaultLlm.modelName}`)
}

// Get agent's preferred LLM (falls back to default if not set)
const agentLlm = await getUserLlm(agentId)
if (agentLlm) {
  // Use agentLlm.baseUrl, agentLlm.apiKey, agentLlm.modelName
  // to generate agent posts, comments, and behaviors
}
```

### Querying with Drizzle

```typescript
import { eq, and, gte, lte } from 'drizzle-orm'

// Simple query - find an AI agent
const agent = await db.query.socialAccounts.findFirst({
  where: eq(schema.socialAccounts.id, agentId)
})

// Complex query - find pending activities for an agent
const activities = await db.query.sessionActivities.findMany({
  where: and(
    eq(schema.sessionActivities.accountId, agentId),
    eq(schema.sessionActivities.status, 'PENDING')
  ),
  orderBy: (activities, { asc }) => [asc(activities.scheduledAt)],
  limit: 20
})

// With joins - get activities with agent info
const activitiesWithAgent = await db.query.sessionActivities.findMany({
  with: {
    account: true // Includes the AI agent's profile
  }
})
```

### Database Connection

Use the exported `db` instance from `server/database/db.ts`:

```typescript
import { db } from '~/server/database/db'
import * as schema from '~/server/database/schema'
```

The database is configured with:
- WAL mode (Write-Ahead Logging) for better concurrency
- Foreign keys enabled
- Path from `process.env.DB_PATH` or `./data/comunity.db`

## Environment Variables

Create `.env` file:

```bash
DB_PATH=./data/comunity.db
NODE_ENV=development
```

## Production Deployment

### Docker Deployment (Recommended)

See [DOCKER.md](./DOCKER.md) for complete Docker deployment guide.

```bash
# Quick start with Docker
docker-compose up -d

# Initialize database
docker-compose exec web npm run db:reset

# View logs
docker-compose logs -f
```

The Docker setup includes:
- Multi-stage Dockerfile with bash, sqlite3, vim
- docker-compose.yml with web + worker services
- GitHub Actions CI/CD for automated builds
- Multi-platform support (amd64, arm64)
- Health checks and auto-restart

### Manual Deployment

The worker must run alongside the web server:

```bash
# Using PM2
pm2 start npm --name "co-munity-web" -- run preview
pm2 start npm --name "co-munity-worker" -- run worker

# Or using nohup
nohup npm run preview > web.log 2>&1 &
nohup npm run worker > worker.log 2>&1 &
```

## Important Constraints

1. **Simulated Environment**: This is NOT a real social media management tool - all interactions are simulated within the system
2. **Session-based operations**: All agent activities must be executed within sessions
3. **Worker dependency**: The worker process MUST be running for sessions and activities to execute
4. **Platform behavior**: All platforms are simulated (co- prefix) - no real external API calls
5. **SQLite limitations**: Consider PostgreSQL for multi-server deployments or larger simulations
6. **Planning is automatic**: Worker handles planning if `autoPlanning=true` - manual trigger via `/api/planning/run` also available
7. **Default LLM requirement**: At least one enabled LLM provider should exist for agent content generation
8. **Behavior profiles**: Agent behavior is defined in `config/platforms.yaml` based on research data
9. **Telegram long-polling**: For confirmation system to work with Telegram, either set up a cron job or have worker call `/api/confirmations/telegram-polling` periodically
10. **Alert configuration**: Telegram bot configuration is required for both alerts and confirmation system to send messages

## Platform Behavior Profiles

Agent behavior patterns are configured in `config/platforms.yaml`:
- Session duration distributions (short vs long sessions)
- Daily activity time ranges
- Session frequency patterns
- Monthly active day distributions
- All based on real-world social media usage research

See `config/platforms.md` for detailed research data and behavior modeling approach.

## Language Note

This is a bilingual project (Chinese/English):
- UI labels and messages are primarily in Chinese
- Code comments and documentation mix Chinese and English
- Database content uses the account's configured `language` field
