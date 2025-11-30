# Trade-In Evaluation Platform

## Overview
This platform is a comprehensive smartphone trade-in evaluation system with **multi-tenant SaaS architecture**. It uses AI-powered image analysis to assess device condition and provides hierarchical user access (Commercial, Manager, Admin, Global Admin) with subscription-based access control. The core purpose is to facilitate accurate device evaluation, dynamic pricing management, and multi-shop operations, leveraging multiple AI services for enhanced accuracy.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **Build Tool**: Vite
- **State Management**: TanStack Query for server state
- **UI Library**: Radix UI components for accessibility

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ESM modules
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Session-based with PostgreSQL session store (connect-pg-simple)
- **File Handling**: Multer for image uploads with temporary storage

### AI Services Integration
- **Multi-Model Support**: OpenAI GPT-4 Vision, Google Gemini, and Google Cloud Vision API
- **A/B Testing**: Built-in service for comparing AI model performance

### Key Features & Design Decisions
- **Image Analysis**: Part-specific analysis (screen, back, sides, bottom) for damage detection (scratches, cracks, discoloration, oxidation) and material identification. Includes an A-D grading system with justification.
- **Authentication & Authorization**: Three-tier access (Client, Manager, Admin) with secure cookie-based session management and role-based routing.
- **File Management**: Temporary storage of uploaded images and analysis results, supporting JPEG and PNG formats.
- **Database Schema**: Designed for users, evaluations, dynamic pricing, and AI analysis results.
- **Data Flow**: Streamlined process from image upload to AI analysis, result processing, grade assignment, dynamic price calculation, and comprehensive report generation.
- **Pricing System**: Implements both coefficient-based and dynamic parameter-based pricing, with automatic price updates based on Market KPI recommendations and configurable dynamic discount rules. Includes advanced grade type system for screen and case evaluations.
- **Market KPI System**: Facilitates Excel upload for market data, automatic KPI calculations (Stock Pressure Ratio, Aging Penalty), and AI-driven price recommendations with approval/rejection workflow.
- **Estimation Validation Workflow**: Manual admin approval system where admins review and validate estimations before clients see final prices. Supports three states: pending (awaiting validation), validated (approved), and revision (requires client to resubmit). Includes Slack notifications with admin links and in-app status messages for clients.

## Recent Changes (November 30, 2025)

### Session Persistence Fix - CRITICAL (RESOLVED)
- **Problem**: Sessions were not persisting between requests (error 401 on every request after login)
- **Root Causes Identified & Fixed**:
  1. Original issue: MemoryStore doesn't persist session cookies
  2. Secondary issue: `req.session.save()` callback pattern was preventing express-session from sending Set-Cookie header automatically
- **Solution Applied**:
  - Migrated to PostgreSQL session store using `connect-pg-simple` with `conString: DATABASE_URL`
  - Removed `req.session.save()` callback in login route - let express-session handle cookie automatically
  - Configured cookies for cross-origin support: `sameSite: 'none'`, `secure: true`, `httpOnly: true`
  - Added `trust proxy: 1` for Replit's proxy environment
- **Changes Made**:
  - Added `sessions` table to `shared/schema.ts` with columns: `sid`, `sess`, `expire`
  - PostgreSQL session store in `server/storage.ts` with `createTableIfMissing: true`
  - Simplified login route to use automatic session management
- **Result**: Sessions now persist correctly, Set-Cookie header sent properly via HTTPS, authentication works end-to-end
- **Note**: `secure: true` requires HTTPS - test via replit.dev domain, not localhost HTTP

### Multi-Tenant Architecture Implementation
- **Shops Table**: Created with support for multiple tenants (name, address, phone, email, createdAt)
- **Subscriptions Table**: Subscription management with status tracking (active, suspended, cancelled, expired, trial), billing periods, and price fields
- **User Hierarchy**: Extended users table with shopId, managerId references for hierarchical organization
- **Role System**: Implemented four-tier role hierarchy (commercial → manager → admin → global_admin) replacing previous client/manager/admin system
- **Scope-Based RBAC**: Created comprehensive permission system in `server/utils/rbac.ts` with granular scopes:
  - `read:own` - View own data
  - `read:shop` - View shop-wide data
  - `write:shop` - Modify shop data
  - `admin:shop` - Full shop administration
  - `admin:*` - Global administration

### Authentication & Authorization Enhancements
- **requireAuth**: Base authentication middleware
- **requireRole**: Hierarchical role-based access control
- **requireActiveSubscription**: Subscription status validation middleware
- **Multi-tenant Isolation**: Automatic filtering by shop context in storage layer

### Backend Infrastructure
- **Storage Layer**: Extended DrizzleStorage with shops, subscriptions, and hierarchical user management
- **REST Endpoints**: Complete CRUD operations for:
  - `/api/shops` - Shop management (global admin)
  - `/api/shops/:shopId/subscriptions` - Subscription management
  - `/api/shops/:shopId/users` - Hierarchical user management
  - `/api/user/credits` - Get shop credit balance for authenticated user
  - `/api/shops/:shopId/credits` - Manually modify shop credits (global admin)
- **Seed Script**: Comprehensive demo data generator (`server/seeds/tenant-seed.ts`) creating 3 shops with hierarchical users

### Credit System
- **Atomic Credit Deduction**: DrizzleStorage implements atomic SQL UPDATE with WHERE clause to prevent race conditions and negative balances
- **Per-Estimation Deduction**: Each trade-in/estimation creation automatically deducts 1 credit from the shop
- **Dual Access Control**: Shops can access the platform with either:
  - Active subscription (any tier), OR
  - Shop credits > 0 (pay-as-you-go model)
- **Automatic Rollback**: If trade-in creation fails after credit deduction, the system automatically refunds the credit
- **Credit Management**: Global admins can manually add/remove credits via dashboard interface
- **Insufficient Credits**: Returns 403 error with user-friendly message when shop has no credits and no active subscription

### Technical Alignment
- **Role Consistency**: Aligned all role references across schema, RBAC, authentication, and seed scripts
- **Default Role**: New user registrations default to "commercial" role
- **Schema Migration**: Added missing shop columns (address, phone, email) for complete tenant profiles
- **Transaction Safety**: Credit operations use atomic SQL to prevent double-spend and orphaned deductions

## External Dependencies

### AI Services
- **OpenAI API**: GPT-4 Vision for primary vision analysis.
- **Google Gemini**: Alternative analysis engine.
- **Google Cloud Vision**: Fallback service.

### Third-Party Integrations
- **Apple Serial Service**: Device information lookup.
- **Stripe**: Payment processing (configured).
- **SendGrid**: Email notifications.
- **Slack**: Team notifications.

### Development Tools
- **Drizzle**: Database ORM and migrations.
- **Sharp**: Image processing and optimization.
- **Axios**: HTTP client for external APIs.
- **connect-pg-simple**: PostgreSQL session store for express-session.
