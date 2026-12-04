# Rista Coffee Pro (Monorepo)

This is the new rebuild workspace for Rista Coffee.

## Services
- `client`: React + Tailwind + Recharts + Socket.io client
- `server`: Node.js + Express + Socket.io + JWT + Google OAuth + MySQL
- `ai-service`: FastAPI + scikit-learn + XGBoost model serving

## Quick Start
1. Install Node workspaces dependencies:
   - `npm run install:all`
2. Start backend:
   - `npm run dev:server`
3. Start frontend:
   - `npm run dev:client`
4. Start AI service (separate terminal):
   - `cd ai-service`
   - `python -m venv .venv`
   - `.venv\\Scripts\\activate`
   - `pip install -r requirements.txt`
   - `uvicorn main:app --reload --port 8001`

## Logo
Place your logo at `client/public/images/RISTA.jpg`.
