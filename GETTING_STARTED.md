# Getting Started Guide

## ✅ What's Been Set Up

Your bus tracking application structure is complete with:

1. **Frontend** (React + TypeScript + Leaflet)
   - Interactive map component
   - Live vehicle tracking UI
   - TriMet agency support

2. **Backend** (Node.js + Express + TypeScript)
   - REST API for agencies, routes, stops
   - Live vehicle positions endpoint
   - Database and Redis connections

3. **Database** (PostgreSQL + PostGIS + Redis)
   - Schema with spatial support
   - Docker Compose configuration
   - Initialization script with TriMet data

## 🚀 Next Steps to Run the Application

### Step 1: Start Docker

You need to start Docker Desktop first:

1. Open Docker Desktop application
2. Wait for Docker to fully start (whale icon in menu bar should be steady)
3. Verify with: `docker ps`

### Step 2: Start Database Services

Once Docker is running:

```bash
# From the project root
docker-compose up -d

# Verify containers are running
docker ps

# You should see:
# - bus-map-db (PostgreSQL with PostGIS)
# - bus-map-redis (Redis)
```

### Step 3: Start the Backend

```bash
cd backend
npm run dev
```

Expected output:
```
🚀 Server running on port 3001
📍 Environment: development
🗄️  Database: localhost:5432/busmap
🔴 Redis: localhost:6379
```

Test the backend:
```bash
curl http://localhost:3001/health
```

### Step 4: Start the Frontend

Open a new terminal:

```bash
cd frontend
npm run dev
```

The app will open at `http://localhost:5173`

## 🧪 Testing the Setup

1. **Health Check**: Visit `http://localhost:3001/health`
   - Should return database and Redis connection status

2. **API Test**: Visit `http://localhost:3001/api/agencies`
   - Should return TriMet agency data

3. **Frontend**: Visit `http://localhost:5173`
   - Should see a map centered on Portland, Oregon
   - Map will be ready to display stops and buses (once GTFS data is imported)

## 📋 Current State

- ✅ Project structure created
- ✅ Dependencies installed
- ✅ Frontend map component ready
- ✅ Backend API server ready
- ✅ Database schema defined
- ⏳ Docker containers need to be started
- ⏳ GTFS data needs to be imported
- ⏳ Real-time tracking needs to be implemented

## 🔜 What's Next

### Phase 2: Import GTFS Static Data

We need to:
1. Download TriMet's GTFS feed
2. Parse the GTFS files (routes, stops, shapes)
3. Import data into PostgreSQL
4. Display routes and stops on the map

### Phase 3: Add Real-time Tracking

1. Create GTFS-RT polling service
2. Fetch live vehicle positions from TriMet API
3. Store positions in Redis
4. Stream updates to frontend via polling or WebSocket
5. Display moving buses on the map

## 🛠️ Troubleshooting

### Docker Won't Start

- Ensure Docker Desktop is installed
- Check system resources (Docker needs ~2GB RAM minimum)
- Try restarting Docker Desktop

### Port Conflicts

If ports are already in use, edit these files:

- `docker-compose.yml` - Change PostgreSQL (5432) or Redis (6379) ports
- `backend/.env` - Update `PORT`, `DB_PORT`, `REDIS_PORT`
- Frontend Vite uses 5173 automatically (will auto-increment if busy)

### Database Connection Fails

```bash
# Check container logs
docker-compose logs postgres

# Restart containers
docker-compose restart

# Full reset (removes all data)
docker-compose down -v
docker-compose up -d
```

## 📚 Resources

- See `PLANNING.md` for full architecture and implementation plan
- See `README.md` for detailed project documentation
- TriMet Developer Resources: https://developer.trimet.org/
- GTFS Specification: https://gtfs.org/

## 💡 Tips

- Keep Docker Desktop running while developing
- Backend auto-reloads on file changes (nodemon)
- Frontend auto-reloads on file changes (Vite HMR)
- Use browser DevTools Network tab to debug API calls
- Check backend console for database query logs
