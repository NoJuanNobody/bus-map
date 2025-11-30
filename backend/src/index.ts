import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { GTFSImporter } from './services/gtfs-importer';
import { gtfsRealtimeService } from './services/gtfs-realtime';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Database connection pool
export const db = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

// Redis connection
export const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: parseInt(process.env.REDIS_PORT || '6379'),
});

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Health check endpoint
app.get('/health', async (req: Request, res: Response) => {
  try {
    await db.query('SELECT 1');
    await redis.ping();
    res.json({
      status: 'healthy',
      database: 'connected',
      redis: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// API routes
app.get('/api/agencies', async (req: Request, res: Response) => {
  try {
    const result = await db.query(
      'SELECT id, agency_id, name, timezone, active FROM agencies WHERE active = true'
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching agencies:', error);
    res.status(500).json({ error: 'Failed to fetch agencies' });
  }
});

app.get('/api/agencies/:id/routes', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      'SELECT * FROM routes WHERE agency_id = $1 ORDER BY short_name',
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching routes:', error);
    res.status(500).json({ error: 'Failed to fetch routes' });
  }
});

app.get('/api/agencies/:agencyId/routes/:routeId/shapes', async (req: Request, res: Response) => {
  try {
    const { agencyId, routeId } = req.params;
    const result = await db.query(
      `SELECT DISTINCT s.shape_id,
              ARRAY_AGG(
                ARRAY[ST_Y(s.location::geometry), ST_X(s.location::geometry)]
                ORDER BY s.shape_pt_sequence
              ) as coordinates
       FROM routes r
       JOIN trips t ON r.id = t.route_id
       JOIN shapes s ON s.agency_id = r.agency_id AND s.shape_id = t.shape_id
       WHERE r.agency_id = $1 AND r.route_id = $2
       GROUP BY s.shape_id`,
      [agencyId, routeId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching route shapes:', error);
    res.status(500).json({ error: 'Failed to fetch route shapes' });
  }
});

// Alternative endpoint: Get all shapes for an agency (for when trips data is not available)
app.get('/api/agencies/:agencyId/shapes', async (req: Request, res: Response) => {
  try {
    const { agencyId } = req.params;
    const result = await db.query(
      `SELECT s.shape_id,
              ARRAY_AGG(
                ARRAY[ST_Y(s.location::geometry), ST_X(s.location::geometry)]
                ORDER BY s.shape_pt_sequence
              ) as coordinates
       FROM shapes s
       WHERE s.agency_id = $1
       GROUP BY s.shape_id`,
      [agencyId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching shapes:', error);
    res.status(500).json({ error: 'Failed to fetch shapes' });
  }
});

app.get('/api/agencies/:id/stops', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await db.query(
      `SELECT
        id, stop_id, name, description,
        ST_Y(location::geometry) as lat,
        ST_X(location::geometry) as lon,
        wheelchair_accessible
      FROM stops
      WHERE agency_id = $1`,
      [id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching stops:', error);
    res.status(500).json({ error: 'Failed to fetch stops' });
  }
});

// Get stops within map bounds (viewport-based filtering)
app.get('/api/agencies/:id/stops/bounds', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { north, south, east, west, limit = '500' } = req.query;

    // Validate bounds parameters
    if (!north || !south || !east || !west) {
      return res.status(400).json({
        error: 'Missing required bounds parameters: north, south, east, west'
      });
    }

    // Parse and validate numeric values
    const bounds = {
      north: parseFloat(north as string),
      south: parseFloat(south as string),
      east: parseFloat(east as string),
      west: parseFloat(west as string)
    };

    if (Object.values(bounds).some(v => isNaN(v))) {
      return res.status(400).json({ error: 'Invalid bounds values' });
    }

    const result = await db.query(
      `SELECT
        id, stop_id, name, description,
        ST_Y(location::geometry) as lat,
        ST_X(location::geometry) as lon,
        wheelchair_accessible
      FROM stops
      WHERE agency_id = $1
        AND location && ST_MakeEnvelope($2, $3, $4, $5, 4326)::geography
      ORDER BY id
      LIMIT $6`,
      [id, bounds.west, bounds.south, bounds.east, bounds.north, parseInt(limit as string)]
    );

    res.json(result.rows);
  } catch (error) {
    console.error('Error fetching stops in bounds:', error);
    res.status(500).json({ error: 'Failed to fetch stops in bounds' });
  }
});

// Get live vehicle positions from Redis
app.get('/api/vehicles/live', async (req: Request, res: Response) => {
  try {
    const { agency } = req.query;
    const vehicles = await gtfsRealtimeService.getAllVehicles(agency as string);
    res.json(vehicles);
  } catch (error) {
    console.error('Error fetching live vehicles:', error);
    res.status(500).json({ error: 'Failed to fetch live vehicles' });
  }
});

// Import GTFS data for an agency
app.post('/api/agencies/:id/import', async (req: Request, res: Response) => {
  try {
    const agencyId = parseInt(req.params.id);
    const importer = new GTFSImporter();

    // Start import in background
    importer.importAgencyData(agencyId).catch(err => {
      console.error(`GTFS import failed for agency ${agencyId}:`, err);
    });

    res.json({ message: 'GTFS import started', agency_id: agencyId });
  } catch (error) {
    console.error('Error starting GTFS import:', error);
    res.status(500).json({ error: 'Failed to start GTFS import' });
  }
});

// Start real-time polling for an agency
app.post('/api/agencies/:id/start-realtime', async (req: Request, res: Response) => {
  try {
    const agencyId = parseInt(req.params.id);
    await gtfsRealtimeService.startPolling(agencyId);
    res.json({ message: 'Real-time polling started', agency_id: agencyId });
  } catch (error) {
    console.error('Error starting real-time polling:', error);
    res.status(500).json({ error: 'Failed to start real-time polling' });
  }
});

// Stop real-time polling for an agency
app.post('/api/agencies/:id/stop-realtime', async (req: Request, res: Response) => {
  try {
    const agencyId = parseInt(req.params.id);
    gtfsRealtimeService.stopPolling(agencyId);
    res.json({ message: 'Real-time polling stopped', agency_id: agencyId });
  } catch (error) {
    console.error('Error stopping real-time polling:', error);
    res.status(500).json({ error: 'Failed to stop real-time polling' });
  }
});

// Error handling middleware
app.use((err: Error, req: Request, res: Response, next: any) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 Environment: ${process.env.NODE_ENV}`);
  console.log(`🗄️  Database: ${process.env.DB_HOST}:${process.env.DB_PORT}/${process.env.DB_NAME}`);
  console.log(`🔴 Redis: ${process.env.REDIS_HOST}:${process.env.REDIS_PORT}`);

  // Auto-start real-time polling for all active agencies
  try {
    const result = await db.query('SELECT id FROM agencies WHERE active = true');
    for (const row of result.rows) {
      await gtfsRealtimeService.startPolling(row.id);
    }
  } catch (error) {
    console.error('Error starting real-time polling:', error);
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, closing connections...');
  gtfsRealtimeService.stopAllPolling();
  await db.end();
  redis.disconnect();
  process.exit(0);
});
