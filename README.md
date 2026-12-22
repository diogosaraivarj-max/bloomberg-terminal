# Bloomberg Terminal Clone

Clone of the Bloomberg Terminal built with Next.js 15, React 19, and TypeScript. This project demonstrates real-time financial data visualization with a professional interface inspired by the Bloomberg Terminal. Structured as an SPA because for a terminal with constantly mutating financial data, URL structure and browser history have limited utility compared to a traditional SPA approach.

![Preview](README.png)

## Features

- **Market Data**: Quotes for 18 world indices from Yahoo Finance, refreshed every 5 minutes, or every 30 seconds in LIVE mode
- **Multiple Views**: Market data, news, market movers, and volatility analysis
- **Interactive UI**: Terminal-like interface with keyboard shortcuts
- **Watchlist**: Create and manage lists of financial instruments
- **Dark/Light Mode**: Toggle between color schemes
- **Responsive Design**: Works on desktop and tablet devices

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **UI Library**: React 19 with shadcn/ui components
- **Styling**: Tailwind CSS
- **State Management**: Jotai for local state, React Query for server state
- **Data Sources**: Yahoo Finance (quotes, history, news), Alpha Vantage (news, optional)
- **Cache**: In memory, or Upstash Redis (optional)
- **Animation**: Motion (formerly Framer Motion)
- **Linting/Formatting**: Biome.js

## Getting Started

### Prerequisites

- Node LTS
- pnpm

### Running

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. No key is needed for quotes.

### Environment Variables

All are optional. Copy `.env.local.example` to `.env.local` and fill in what you want:

| Variable | Enables | Without it |
| --- | --- | --- |
| `ALPHA_VANTAGE_API_KEY` | News with summaries | News headlines from Yahoo Finance |
| `OPENAI_API_KEY` | AI market analysis | The AI panels say it is not configured |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Cache and AI rate limit shared between server instances | Both are kept in memory |
| `ALLOWED_ORIGINS` | Restricts which sites may call the AI endpoint | Set it in production |

### About the data

- Yahoo Finance's endpoints are unofficial. They can change without notice, and some exchanges are delayed. Use this for personal tracking, not for trading or a commercial product.
- Nothing is simulated. A figure the source does not provide is shown as `N/A`. If the source fails, the last quote may be shown for up to 15 minutes, marked with `*`.
- **Δ AVAT** compares the session's volume with the average of the previous four sessions at the same time of day.
- **%YtdCur** is the year-to-date return converted to USD or CAD.
- **Implied volatility** exists only for the S&P 500 (VIX) and the Dow Jones (VXD).
- The Ratios and Futures filters select fixed groups of indices; they do not use ratio or futures data.

## Project Structure

The project is structured as follows:

- `/app`: Next.js App Router pages and API routes
- `/components/bloomberg`: Terminal-specific components
  - `/api`: API client functions for market data, history and news
  - `/atoms`: Jotai atoms for local state management
  - `/core`: Core Bloomberg Terminal components
    - Reusable UI elements specific to the terminal (buttons, modals, etc.)
    - User interaction components (keyboard shortcuts, watchlist, etc.)
  - `/hooks`: Custom React hooks for data fetching and UI state
  - `/layout`: Layout components that define the terminal structure
    - Terminal container, header, footer, and navigation elements
  - `/lib`: Terminal-specific utility functions and configuration
  - `/providers`: Context providers for React Query and other global state
  - `/ui`: Terminal-specific UI components
    - Data visualization components (tables, sparklines, etc.)
    - Terminal-specific UI elements that aren't part of the core
  - `/views`: Main view components for different terminal screens
    - Market view, news view, volatility view, etc.
- `/components/ui`: shadcn/ui base components (design system)
- `/lib`: Server-side data clients, market calculations and cache
- `/public`: Static assets and images

### Component Organization Philosophy

Components are organized based on:

- **Core Components**: Foundational UI elements specific to the Bloomberg Terminal interface
- **Layout Components**: Define the overall structure and layout of the application
- **UI Components**: Specialized components for data visualization and user interaction
- **View Components**: Complete screens or major sections of the application

## Performance Optimizations

- React Query for efficient data fetching and caching
- Optimized update cycles to reduce API calls
- Memoization of expensive calculations
- Conditional rendering for performance-critical components

## Security Features

- **Origin Restriction**: API endpoints are restricted to specific domains configured via the `ALLOWED_ORIGINS` environment variable
- **Rate Limiting**: Prevents abuse by limiting requests per IP address
- **Input Validation**: All API inputs are validated and sanitized using Zod schemas
- **Response Limiting**: AI responses are limited in token count to prevent excessive usage
- **Environment Variables**: Sensitive keys are stored in environment variables and not exposed to the client

## License

MIT
