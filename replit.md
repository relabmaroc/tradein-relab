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
- **Contract Generation**: Dynamic PDF generation with customer and buyer information, device details, pricing, and signatures.

## Recent Changes (December 1, 2025)

### Contract Generation & Customer Info Fixes - CRITICAL
- **Problem**: Customer info not saving/displaying in contract summary, PDF generation errors ("unexpected token %"), hardcoded company name
- **Root Causes & Solutions**:
  
#### 1. ID Number Validation Too Restrictive
  - **File**: `client/src/lib/ocr.ts` (line 262)
  - **Before**: Regex restricted to specific French formats (2 letters + 7 digits, or 12 digits, or 8-9 chars)
  - **After**: Accepts any alphanumeric format 3-20 characters: `/^[A-Z0-9\s\-]{3,20}$/i`
  - **Impact**: Users can now enter flexible ID formats instead of being blocked with "The string did not match the expected pattern"

#### 2. Customer Info Route Validation Missing
  - **File**: `server/routes.ts` (line 840)
  - **Before**: PATCH endpoint ignored customerInfo object, only looked for individual fields (customerName, customerEmail, customerPhone)
  - **After**: Validates full customerInfo object with `customerInfoInsertSchema.parse(req.body)`
  - **Impact**: Customer information now properly persisted to database and retrievable

#### 3. PDF Blob Parsing Error
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 127-180)
  - **Before**: Frontend tried to parse PDF binary as JSON with `response.json()`
  - **After**: Correctly handles binary blob: `response.blob()` → `URL.createObjectURL(blob)`
  - **Impact**: PDF generation no longer throws "unexpected token %" errors

#### 4. Trade-in Data Not Reloading in Contract Summary
  - **File**: `client/src/components/evaluation/contract-generation-step.tsx` (lines 64-76)
  - **Before**: Query was disabled for demo IDs (tradeInId === 99999), didn't force refetch on mount
  - **After**: Added `refetchOnMount: true` and `useEffect` to force fresh data load
  - **Impact**: Customer info now correctly displays in contract summary (not empty/mock data)

#### 5. Hardcoded Company Name in PDF
  - **File**: `server/pdf-generator.ts` (line 446)
  - **Before**: "Refurb Tech décline toute responsabilité..." was hardcoded
  - **After**: Uses dynamic `buyerProfile?.companyName` instead of hardcoded text
  - **Impact**: PDF now shows actual company name from user's buyer profile configuration

### Technical Details
- **Zod Validation**: Both frontend and backend now use `customerInfoInsertSchema` for validation
- **Data Persistence**: customerInfo properly stored in PostgreSQL JSONB column
- **Query Optimization**: Added `refetchOnMount: true` to ensure fresh data on component mount
- **Null Safety**: Added checks for missing customerInfo with user-friendly messages

### Workflow Impact
- **Step 5 (Customer Info)**: Now accepts flexible ID formats and saves all data correctly
- **Step 7 (Contract Summary)**: Displays real customer data (not mocks) from database
- **PDF Generation**: Works without errors, includes correct company name in terms section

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
- **PDFKit**: PDF document generation with QR codes.
