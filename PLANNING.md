# Live Bus Tracking Application - Planning Document

## Project Overview

A real-time bus tracking application that displays live positions of buses across the United States on an interactive map. The application will leverage public transit data feeds to provide accurate, up-to-date information about bus locations, routes, and estimated arrival times.

## Core Features

### MVP (Minimum Viable Product)
- Interactive map interface showing bus locations in real-time
- Select transit agencies/cities to display
- View bus routes and stops
- Click on buses to see route information and next stops
- Basic filtering by route number or agency
- Auto-refresh mechanism for live updates

### Future Enhancements
- Estimated time of arrival (ETA) for buses at stops
- Search functionality for routes and stops
- User location tracking to find nearby buses
- Save favorite routes
- Push notifications for bus arrivals
- Historical data and analytics
- Crowdsourced bus occupancy data
- Multi-modal transit support (trains, ferries, etc.)

## Data Sources

### GTFS (General Transit Feed Specification)
**Static transit data containing:**
- Routes (route_id, name, type, color)
- Stops (stop_id, name, lat/lon coordinates)
- Trips (trip_id, route_id, direction)
- Stop times (schedules)
- Shapes (route paths for map display)

**Major US Transit Agencies:**
- MTA (New York)
- SFMTA (San Francisco)
- CTA (Chicago)
- MBTA (Boston)
- LA Metro (Los Angeles)
- WMATA (Washington DC)
- King County Metro (Seattle)
- TriMet (Portland)
- And hundreds more via [Mobility Database](https://database.mobilitydata.org/)

### GTFS-Realtime
**Live data streams containing:**
- Vehicle Positions (lat/lon, bearing, speed, timestamp)
- Trip Updates (delays, schedule deviations)
- Service Alerts (route changes, delays, disruptions)

**Protocol:** Protocol Buffers (protobuf)
**Update Frequency:** Typically 10-30 seconds

## Technical Architecture

### High-Level Architecture

```
┌─────────────────┐
│   Web Client    │  (React/Next.js + Mapbox/Leaflet)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   API Gateway   │  (REST/GraphQL API)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Application     │  (Node.js/Python Backend)
│ Server          │
└────────┬────────┘
         │
    ┌────┴────┬──────────┐
    ▼         ▼          ▼
┌────────┐ ┌─────┐  ┌──────────┐
│Database│ │Cache│  │WebSocket │
│(Postgres)│ │(Redis)│  │Server    │
└────────┘ └─────┘  └──────────┘
         │
         ▼
┌─────────────────┐
│ GTFS Data       │
│ Ingestion       │
│ Service         │
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ Transit Agency  │
│ APIs (GTFS-RT)  │
└─────────────────┘
```

### Components

#### Frontend
- **Framework:** React with Next.js or Vite
- **Mapping Library:**
  - Mapbox GL JS (commercial, better performance)
  - Leaflet (open-source, more flexible)
  - Google Maps (familiar UX, costs scale with usage)
- **State Management:** Redux Toolkit or Zustand
- **Real-time Updates:** WebSocket or Server-Sent Events (SSE)
- **UI Components:** Tailwind CSS + shadcn/ui or Material-UI

#### Backend
- **Option 1: Node.js**
  - Express.js or Fastify for API
  - gtfs-realtime-bindings for parsing feeds
  - node-gtfs for static GTFS processing

- **Option 2: Python**
  - FastAPI or Flask
  - gtfs-realtime-bindings (official library)
  - Excellent data processing capabilities

#### Database
- **Primary:** PostgreSQL with PostGIS extension
  - Spatial queries for location-based features
  - Store GTFS static data
  - User data and preferences

- **Cache:** Redis
  - Cache real-time vehicle positions (expires in 60s)
  - Reduce database load
  - Session management

#### Data Processing
- **GTFS Static Import:**
  - Periodic updates (daily/weekly)
  - Parse ZIP files and import to database
  - Generate route shapes for map rendering

- **GTFS-RT Ingestion:**
  - Poll transit APIs every 10-30 seconds
  - Parse protobuf messages
  - Update Redis cache
  - Broadcast to connected clients via WebSocket

## Technology Stack Recommendation

### Option A: Modern JavaScript Stack
```
Frontend:  Next.js 14 + TypeScript + Mapbox GL JS
Backend:   Node.js + Express + TypeScript
Database:  PostgreSQL 15 + PostGIS
Cache:     Redis 7
Real-time: Socket.io
Hosting:   Vercel (frontend) + Railway/Render (backend)
```

### Option B: Python Backend Stack
```
Frontend:  React + Vite + TypeScript + Leaflet
Backend:   Python + FastAPI
Database:  PostgreSQL 15 + PostGIS
Cache:     Redis 7
Real-time: FastAPI WebSocket support
Hosting:   Netlify (frontend) + Railway/DigitalOcean (backend)
```

## Database Schema

### Core Tables

```sql
-- Transit Agencies
agencies (
  id, name, url, timezone,
  gtfs_url, gtfs_rt_url,
  last_updated, active
)

-- Routes
routes (
  id, agency_id, route_id,
  short_name, long_name,
  type, color, text_color
)

-- Stops
stops (
  id, agency_id, stop_id,
  name, description,
  location (GEOGRAPHY),
  wheelchair_accessible
)

-- Shapes (route paths)
shapes (
  id, route_id,
  shape_id, sequence,
  location (GEOGRAPHY)
)

-- Real-time vehicle positions (optional persistence)
vehicle_positions (
  id, agency_id, vehicle_id,
  route_id, trip_id,
  location (GEOGRAPHY),
  bearing, speed,
  timestamp, created_at
)

-- User favorites (future)
user_favorites (
  id, user_id, route_id,
  created_at
)
```

## Implementation Phases

### Phase 1: Foundation (Weeks 1-2)
- [ ] Set up project structure and repository
- [ ] Configure development environment
- [ ] Set up PostgreSQL with PostGIS
- [ ] Create basic Next.js/React app
- [ ] Integrate map library (Mapbox/Leaflet)
- [ ] Display static map

### Phase 2: GTFS Static Data (Weeks 2-3)
- [ ] Build GTFS import service
- [ ] Download and parse GTFS feeds from 2-3 agencies
- [ ] Import routes, stops, and shapes to database
- [ ] Create API endpoints for routes and stops
- [ ] Display routes and stops on map
- [ ] Add agency selector UI

### Phase 3: Real-time Tracking (Weeks 3-4)
- [ ] Build GTFS-RT polling service
- [ ] Parse vehicle position feeds
- [ ] Set up Redis caching
- [ ] Create WebSocket/SSE server
- [ ] Display live bus positions on map
- [ ] Implement auto-refresh mechanism
- [ ] Add bus markers with proper icons and colors

### Phase 4: Interactivity (Week 5)
- [ ] Click bus marker to show details
- [ ] Display route information panel
- [ ] Show upcoming stops for selected bus
- [ ] Filter buses by route
- [ ] Search functionality
- [ ] Improve UX/UI

### Phase 5: Scaling (Week 6+)
- [ ] Add more transit agencies
- [ ] Optimize performance for hundreds of buses
- [ ] Implement map clustering for dense areas
- [ ] Add ETA calculations
- [ ] Set up monitoring and logging
- [ ] Deploy to production

### Phase 6: Advanced Features
- [ ] User authentication
- [ ] Saved favorites
- [ ] Push notifications
- [ ] Mobile app (React Native)
- [ ] Historical data and analytics

## Key Challenges and Solutions

### Challenge 1: Data Freshness
**Problem:** GTFS-RT feeds update every 10-30 seconds across multiple agencies
**Solution:**
- Implement efficient polling with concurrent workers
- Use Redis for caching to avoid database bottlenecks
- Only send updates to clients when positions change significantly

### Challenge 2: Multiple Data Sources
**Problem:** Each transit agency has different GTFS feed structures and update frequencies
**Solution:**
- Create adapter pattern for different agencies
- Normalize data into consistent format
- Handle missing/optional fields gracefully
- Monitor feed health and alert on failures

### Challenge 3: Real-time Performance
**Problem:** Broadcasting positions to many concurrent users
**Solution:**
- Use WebSocket rooms/channels per geographic area
- Implement map viewport-based filtering
- Throttle updates on client side (max 1 update per second)
- Use efficient data structures (only send changed data)

### Challenge 4: Map Performance
**Problem:** Rendering thousands of buses smoothly
**Solution:**
- Implement marker clustering for zoomed-out views
- Use canvas-based rendering instead of DOM markers
- Lazy load buses only in viewport
- Optimize with requestAnimationFrame for smooth updates

### Challenge 5: Data Storage
**Problem:** GTFS static data can be large (100+ MB per agency)
**Solution:**
- Selective import (only needed fields)
- Proper database indexing
- Compress route shapes
- Periodic cleanup of old data

## API Endpoints Design

### REST API

```
GET  /api/agencies
     → List all available transit agencies

GET  /api/agencies/:id/routes
     → Get routes for specific agency

GET  /api/agencies/:id/stops
     → Get stops for specific agency

GET  /api/routes/:id
     → Get route details with shape

GET  /api/vehicles/live
     ?agency=mta&routes=M15,M20
     → Get current vehicle positions (HTTP polling fallback)

GET  /api/stops/:id/arrivals
     → Get predicted arrivals for a stop
```

### WebSocket Events

```
// Client → Server
subscribe: { agency: 'mta', routes: ['M15'] }
unsubscribe: { agency: 'mta', routes: ['M15'] }

// Server → Client
vehicle_positions: [{
  vehicle_id, route_id, trip_id,
  lat, lon, bearing, speed, timestamp
}]

vehicle_update: {
  vehicle_id, lat, lon, bearing, timestamp
}
```

## Required APIs and Services

### Essential
- Transit agency GTFS and GTFS-RT feeds (free, public)
- Mapping tiles service (Mapbox free tier: 50k loads/month)

### Optional
- Geocoding service (for search): Mapbox, Google, or Nominatim
- Analytics: Google Analytics or Plausible
- Error tracking: Sentry
- Email service: SendGrid (for notifications)

## Cost Estimates

### MVP Hosting (up to 1000 users)
- **Hosting:** Railway/Render (~$20/month)
- **Database:** Included or ~$10/month
- **Maps:** Mapbox free tier (50k loads) or ~$25/month
- **Domain:** ~$12/year
- **Total:** ~$30-60/month

### Scaled (10k+ users)
- **Hosting:** ~$100-200/month
- **Database:** ~$50/month
- **Maps:** ~$100-200/month
- **CDN:** ~$20/month
- **Total:** ~$270-470/month

## Development Timeline

- **MVP (Basic functionality, 2-3 cities):** 4-6 weeks
- **Beta (10+ cities, improved UX):** 8-10 weeks
- **Production Ready (scaling, monitoring):** 12-14 weeks

## Next Steps

1. **Choose your tech stack** based on your familiarity
2. **Select 2-3 initial transit agencies** to start with
3. **Set up development environment** with database and tools
4. **Start with Phase 1** and iterate quickly
5. **Test with real GTFS-RT data early** to identify integration issues

## Useful Resources

- [GTFS Specification](https://gtfs.org/)
- [GTFS-Realtime Reference](https://gtfs.org/realtime/)
- [Mobility Database](https://database.mobilitydata.org/) - Directory of transit feeds
- [TransitFeeds](https://transitfeeds.com/) - GTFS feed archive
- [OneBusAway](https://onebusaway.org/) - Open-source transit app
- [Transitland](https://www.transit.land/) - Transit data aggregator
- [Mapbox GL JS Docs](https://docs.mapbox.com/mapbox-gl-js/)
- [Leaflet Documentation](https://leafletjs.com/)

## Success Metrics

- **Technical:** < 2 second load time, < 500ms API response, 99.5% uptime
- **User Engagement:** Daily active users, avg session duration > 2 minutes
- **Data Quality:** < 5% stale vehicle positions, < 1 minute data lag
- **Coverage:** Support for top 50 US transit agencies
