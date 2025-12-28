# Trade-In Evaluation Platform

## Overview
This platform is a comprehensive smartphone trade-in evaluation system with a **multi-tenant SaaS architecture**. It utilizes AI-powered image analysis for device condition assessment and offers hierarchical user access (Commercial, Manager, Admin, Global Admin) with subscription-based access control. Its primary purpose is to facilitate accurate device evaluation, dynamic pricing management, and multi-shop operations, leveraging multiple AI services for enhanced accuracy. The platform aims to provide accurate device valuations, dynamic pricing, and efficient multi-shop management.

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
- **Image Analysis**: Part-specific analysis for damage detection (scratches, cracks, discoloration, oxidation) and material identification, including an A-D grading system.
- **Authentication & Authorization**: Three-tier access (Client, Manager, Admin) with secure cookie-based session management and role-based routing.
- **File Management**: Temporary storage of uploaded images and analysis results, supporting JPEG and PNG formats.
- **Database Schema**: Designed for users, evaluations, dynamic pricing, and AI analysis results.
- **Pricing System**: Implements both coefficient-based and dynamic parameter-based pricing, with automatic updates and configurable discount rules. Includes advanced grade type system for screen and case evaluations.
- **Market KPI System**: Facilitates Excel upload for market data, automatic KPI calculations (Stock Pressure Ratio, Aging Penalty), and AI-driven price recommendations with approval workflow.
- **Estimation Validation Workflow**: Manual admin approval for estimations before clients see final prices, with pending, validated, and revision states, including Slack notifications.
- **Contract Generation & Signing**: Dynamic PDF generation with customer/buyer info, device details, pricing, and signatures, supporting a complete signing workflow with manual finalization.
- **Test Configuration Persistence**: Device evaluation test configurations (completed, skipped, results) are saved per user and restored on subsequent sessions.
- **Conditional Pricing and Contract Blocking**: Implemented logic to mark prices as "conditional" and block contract generation if crucial cosmetic or functional tests are skipped, guiding users to complete necessary steps.
- **Multi-Step Registration with Currency Selection**: Introduced a two-step registration process allowing users to select an immutable currency at account creation, which is then used across the application.
- **Multi-Currency Uniformization**: Centralized currency configuration per shop, allowing for consistent currency display (e.g., EUR, DHS, USD, GBP) across the dashboard, pricing, and contracts, managed via an Admin settings page.

## Recent Changes (December 28, 2025)

### ID Document OCR Enhancement with Gemini Vision AI

#### Feature: AI-Powered OCR for ID Document Scanning
- **Problem**: Client-side Tesseract.js OCR had low accuracy for extracting data from ID documents (names, addresses, ID numbers)
- **Solution**: Integrated server-side Gemini Vision AI for enhanced OCR accuracy
  - **New API Endpoint**: `POST /api/trade-ins/:id/ocr-id-document` - Accepts ID document photo, analyzes with Gemini AI, stores photo and returns extracted data
  - **Schema Update**: Added `idDocumentUrl` field to trade_ins table to persist ID document photos with evaluations
  - **Provider Support**: Extended customer info schema to support 'tesseract', 'server', and 'gemini' OCR providers
  - **Client Integration**: Modified `handleIdDocumentCapture` in evaluation.tsx to use server-side API when trade-in exists, with client-side fallback
  - **Files Modified**: 
    - `shared/schema.ts` - Added idDocumentUrl field and gemini provider type
    - `server/routes.ts` - New OCR endpoint with Gemini analysis
    - `client/src/pages/evaluation.tsx` - Updated OCR capture flow

---

## Changes (December 10, 2025)

### Critical Bug Fixes - Test Workflow Stability

#### 1. Test Configuration Auto-Skip Bug (RESOLVED)
- **Problem**: Tests in Step 3 (functional tests) were being auto-marked as "skipped" without user action on new evaluations
- **Root Cause**: Component was loading saved test configs at mount time for all evaluations, restoring old skipped/completed states
- **Solution**:
  - Modified `SequentialFeatureTest` to only load saved test configs when in revalidation mode (`testsToRetake` has values)
  - In normal mode (new evaluation), component starts with completely fresh state
  - Added `isInitialLoadRef` flag to prevent race condition on initial mount
  - **File**: `client/src/components/evaluation/sequential-feature-test.tsx`

#### 2. Report Analysis Results Persistence (RESOLVED)
- **Problem**: Report analysis results disappeared when navigating back to Step 1 (image and results not shown in "Résultats d'analyse")
- **Root Cause**: Component initialized with props but didn't synchronize when props changed during navigation
- **Solution**:
  - Added `initialReportData` and `initialImageUrl` props to `ReportAnalysis` component
  - Added `useEffect` hook to sync state with props when they change (handles navigation back scenario)
  - Added `lastUploadedReportImage` to `TradeInData` interface for image URL persistence
  - Fixed simulated data callback to pass `imageUrl` parameter (quota exceeded case)
  - **Files**: `client/src/components/evaluation/report-analysis.tsx`, `client/src/pages/evaluation.tsx`
  - **Key Implementation**: useEffect dependency on [initialReportData, initialImageUrl] restores data when returning to Step 1

#### 3. GuidedPhotoCapture Navigation Error (RESOLVED)
- **Problem**: "Erreur de configuration - Impossible de charger l'étape actuelle" error when activeSteps array changed
- **Root Cause**: currentStep index exceeded bounds of activeSteps array during navigation
- **Solution**:
  - Added normalization via modulo to ensure currentStep always stays within bounds
  - Added useEffect to reset currentStep to 0 when activeSteps.length changes
  - **File**: `client/src/components/evaluation/guided-photo-capture.tsx`

### Testing Status
✅ All bugs verified as resolved:
- New evaluations start with fresh test state (no auto-skip)
- Report analysis results preserved when navigating back
- Navigation errors eliminated
- Application running smoothly on all workflow transitions

---

## External Dependencies

### AI Services
- **OpenAI API**: GPT-4 Vision
- **Google Gemini**
- **Google Cloud Vision**

### Third-Party Integrations
- **Apple Serial Service**: Device information lookup.
- **Stripe**: Payment processing.
- **SendGrid**: Email notifications.
- **Slack**: Team notifications.

### Development Tools
- **Drizzle**: Database ORM.
- **Sharp**: Image processing.
- **Axios**: HTTP client.
- **connect-pg-simple**: PostgreSQL session store.
- **PDFKit**: PDF document generation.
