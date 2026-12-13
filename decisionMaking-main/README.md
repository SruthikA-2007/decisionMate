# DecideMate

**Tagline:** *Think clearly. Choose confidently.*

DecideMate is a full-stack MERN decision-making SaaS platform that helps users compare competing options, weight criteria, analyze trade-offs, and reach informed decisions using **100% deterministic Multi-Criteria Decision Analysis (MCDA) algorithms**—with zero AI or LLM integration.

## Architecture

- **Frontend (`frontend/`)**: React 19, React Router, Recharts, Lucide icons, and custom Sunset Theme CSS (`#F8E8D5`, `#D58B70`, `#9D6B53`, `#59443B`, `#EBC4A5`).
- **Backend (`backend/`)**: Node.js, Express, MongoDB + Mongoose, JWT authentication, and `bcrypt` password hashing.
- **Mathematical Decision Engine**:
  - **TOPSIS** (Technique for Order of Preference by Similarity to Ideal Solution)
  - **WSM** (Weighted Sum Model / Simple Additive Weighting)
  - **WPM** (Weighted Product Model)
  - **Pareto Dominance Analysis** (identifies Pareto-optimal vs. dominated options)
  - **Pairwise Head-to-Head Trade-off Matrix** & **Weight Sensitivity Sweep**

## Getting Started

1. Configure backend environment variables:
   ```bash
   cp backend/.env.example backend/.env
   ```
   Set `MONGODB_URI` to your MongoDB instance (or set `DEV_IN_MEMORY_DB=true` for zero-config local testing).

2. Install dependencies:
   ```bash
   npm run install:all
   ```

3. Run backend and frontend in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

4. Run backend tests and frontend production build:
   ```bash
   npm run test:backend
   npm run build:frontend
   ```
