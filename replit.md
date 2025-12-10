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