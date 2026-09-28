# GYMCORE — Gym Customer Relationship Management Platform

GYMCORE is a comprehensive, production-oriented web platform built specifically for conventional gyms focused on **cardio machines and workout machines**.

## System Architecture

GYMCORE is designed as a **modular monolith** with a persistent PostgreSQL database, Redis caching/messaging, Celery background scheduling, a FastAPI backend, and a modern React + TypeScript single-page application.

```
                      ┌───────────────────────────────────────┐
                      │    React + TypeScript SPA (Vite)      │
                      │  Tailwind CSS · Lucide · TanStack Q   │
                      └──────────────────┬────────────────────┘
                                         │ REST JSON (/api/v1)
                                         ▼
                      ┌───────────────────────────────────────┐
                      │             FastAPI API               │
                      │       Pydantic · JWT Auth · RBAC      │
                      └───┬───────────────────────────────┬───┘
                          │                               │
                          ▼                               ▼
                 ┌────────────────┐              ┌────────────────┐
                 │   PostgreSQL   │              │     Redis      │
                 │ SQLAlchemy 2.0 │              │ Celery Tasks   │
                 └────────────────┘              └────────────────┘
```

## User Roles & Capabilities

| Role | Access Scope | Key Features |
| :--- | :--- | :--- |
| **Gym Owner / Admin** | Complete System | Analytics, financials, staff, plans, settings, audits |
| **Receptionist / Staff** | Front Desk & Billing | Member registration, subscriptions, payment receipts |
| **Trainer** | Client Fitness | Machine exercise assignments, workout logs, progress review |
| **Member** | Self-Service Portal | Workout schedule, payment history, membership status |

> **Strict Scope Exclusions:** GYMCORE strictly adheres to conventional cardio and machine fitness center requirements. Features such as attendance/QR check-in, group classes (Yoga/Zumba), equipment inventory tracking, machine maintenance/repair, and equipment depreciation are explicitly omitted.

## Quick Start with Docker

Ensure Docker and Docker Compose are installed, then run:

```bash
# 1. Copy the environment configuration
cp .env.example .env

# 2. Spin up all services (PostgreSQL, Redis, Backend, Celery, Frontend)
docker compose up -d --build

# 3. Apply database migrations and seed initial data
docker compose exec backend alembic upgrade head
docker compose exec backend python seed.py
```

### Access URLs
- **Web Application**: [http://localhost:5173](http://localhost:5173)
- **Interactive API Docs (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

### Development Demo Accounts

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@gymcore.local` | `Admin@12345` |
| **Receptionist** | `reception@gymcore.local` | `Staff@12345` |
| **Trainer** | `trainer@gymcore.local` | `Trainer@12345` |
| **Member** | `member@gymcore.local` | `Member@12345` |

## Project Structure

```
GYMCORE/
├── backend/
│   ├── alembic/              # Database migration scripts
│   ├── app/
│   │   ├── api/v1/           # REST endpoints by domain
│   │   ├── core/             # Security, DB session, config
│   │   ├── models/           # SQLAlchemy database entities
│   │   ├── schemas/          # Pydantic validation schemas
│   │   ├── services/         # Business logic layer
│   │   └── tasks/            # Celery background workers
│   ├── tests/                # Automated pytest suite
│   ├── Dockerfile
│   ├── requirements.txt
│   └── seed.py               # Database seeder
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable UI cards, tables, badges
│   │   ├── context/          # React AuthContext
│   │   ├── pages/            # Admin & member portal views
│   │   ├── services/         # Typed API client
│   │   ├── types/            # TypeScript definitions
│   │   └── utils/            # Currency (paise to INR) & date helpers
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml
├── .env.example
└── README.md
```
