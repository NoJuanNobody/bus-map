# 🚌 Live Bus Tracker

Real-time bus tracking application for the United States. Currently supports TriMet (Portland, Oregon) with more agencies coming soon.

## Tech Stack

- **Frontend:** React + TypeScript + Vite + Leaflet
- **Backend:** Node.js + Express + TypeScript
- **Database:** PostgreSQL 15 + PostGIS
- **Cache:** Redis
- **Maps:** Leaflet with OpenStreetMap tiles

## Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- Git

## Quick Start

### 1. Start the Database

```bash
# Start PostgreSQL and Redis with Docker Compose
docker-compose up -d

# Verify containers are running
docker ps
```

The database will be initialized with the schema and TriMet agency data.

### 2. Start the Backend

```bash
cd backend
npm install
npm run dev
```

The API server will start on `http://localhost:3001`

### 3. Start the Frontend

```bash
cd frontend
npm install
npm run dev
```

The app will open at `http://localhost:5173`

### 4. Verify the Setup

Visit `http://localhost:3001/health` to check backend health status.

## Project Structure

```
bus-map/
├── frontend/              # React frontend
│   ├── src/
│   │   ├── components/   # React components
│   │   │   └── Map.tsx   # Main map component
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── package.json
├── backend/              # Node.js API server
│   ├── src/
│   │   └── index.ts      # Express server
│   ├── .env              # Environment variables
│   └── package.json
├── database/
│   └── init.sql          # Database schema
├── docker-compose.yml    # Docker services
└── PLANNING.md          # Detailed planning document
```

## API Endpoints

- `GET /health` - Health check
- `GET /api/agencies` - List all transit agencies
- `GET /api/agencies/:id/routes` - Get routes for an agency
- `GET /api/agencies/:id/stops` - Get stops for an agency
- `GET /api/vehicles/live` - Get live vehicle positions

## Next Steps

1. **Import GTFS Data:** Implement the GTFS static data importer
2. **Add Real-time Tracking:** Set up GTFS-RT polling service
3. **Enhance UI:** Add route filtering and search
4. **Add More Agencies:** Expand beyond TriMet

See `PLANNING.md` for detailed implementation plan.

## Development

### Backend Development

```bash
cd backend
npm run dev          # Start with hot reload
npm run build        # Build for production
npm start            # Run production build
```

### Frontend Development

```bash
cd frontend
npm run dev          # Start dev server
npm run build        # Build for production
npm run preview      # Preview production build
```

### Database Management

```bash
# Stop containers
docker-compose down

# Stop and remove volumes (deletes all data)
docker-compose down -v

# View logs
docker-compose logs -f postgres
docker-compose logs -f redis
```

## Environment Variables

Backend environment variables are in `backend/.env`:

- `PORT` - API server port (default: 3001)
- `DB_HOST` - PostgreSQL host
- `DB_PORT` - PostgreSQL port
- `DB_NAME` - Database name
- `DB_USER` - Database user
- `DB_PASSWORD` - Database password
- `REDIS_HOST` - Redis host
- `REDIS_PORT` - Redis port
- `CORS_ORIGIN` - Allowed CORS origin

## Troubleshooting

### Database Connection Issues

```bash
# Check if containers are running
docker ps

# Restart containers
docker-compose restart

# View database logs
docker-compose logs postgres
```

### Port Already in Use

If ports 5432, 6379, 3001, or 5173 are already in use, update the port mappings in `docker-compose.yml` or `backend/.env`.

## License

MIT
