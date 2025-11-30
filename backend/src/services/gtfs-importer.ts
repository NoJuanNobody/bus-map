import axios from 'axios';
import AdmZip from 'adm-zip';
import csvParser from 'csv-parser';
import { Readable } from 'stream';
import { db } from '../index';
import * as fs from 'fs';
import * as path from 'path';

interface Agency {
  id: number;
  gtfs_url: string;
}

interface GTFSRoute {
  route_id: string;
  route_short_name: string;
  route_long_name: string;
  route_type: string;
  route_color?: string;
  route_text_color?: string;
}

interface GTFSStop {
  stop_id: string;
  stop_name: string;
  stop_desc?: string;
  stop_lat: string;
  stop_lon: string;
  wheelchair_boarding?: string;
}

interface GTFSShape {
  shape_id: string;
  shape_pt_lat: string;
  shape_pt_lon: string;
  shape_pt_sequence: string;
}

interface GTFSTrip {
  trip_id: string;
  route_id: string;
  shape_id?: string;
  direction_id?: string;
  trip_headsign?: string;
}

export class GTFSImporter {
  private dataDir: string;

  constructor() {
    this.dataDir = path.join(__dirname, '../../gtfs-data');
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  async importAgencyData(agencyId: number): Promise<void> {
    console.log(`Starting GTFS import for agency ${agencyId}...`);

    // Get agency info
    const agencyResult = await db.query(
      'SELECT id, gtfs_url FROM agencies WHERE id = $1',
      [agencyId]
    );

    if (agencyResult.rows.length === 0) {
      throw new Error(`Agency ${agencyId} not found`);
    }

    const agency = agencyResult.rows[0] as Agency;
    const gtfsUrl = agency.gtfs_url;

    if (!gtfsUrl) {
      throw new Error(`Agency ${agencyId} does not have a GTFS URL`);
    }

    // Download GTFS feed
    console.log(`Downloading GTFS feed from ${gtfsUrl}...`);
    const zipPath = await this.downloadGTFS(gtfsUrl, agencyId);

    // Extract ZIP file
    console.log('Extracting GTFS files...');
    const extractPath = await this.extractGTFS(zipPath, agencyId);

    // Import data in order (routes first, then stops, shapes, and trips)
    console.log('Importing routes...');
    await this.importRoutes(extractPath, agencyId);

    console.log('Importing stops...');
    await this.importStops(extractPath, agencyId);

    console.log('Importing shapes...');
    await this.importShapes(extractPath, agencyId);

    console.log('Importing trips...');
    await this.importTrips(extractPath, agencyId);

    // Update last_updated timestamp
    await db.query(
      'UPDATE agencies SET last_updated = NOW() WHERE id = $1',
      [agencyId]
    );

    console.log(`✅ GTFS import completed for agency ${agencyId}`);
  }

  private async downloadGTFS(url: string, agencyId: number): Promise<string> {
    const zipPath = path.join(this.dataDir, `agency-${agencyId}.zip`);

    const response = await axios({
      method: 'GET',
      url: url,
      responseType: 'stream',
    });

    const writer = fs.createWriteStream(zipPath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve(zipPath));
      writer.on('error', reject);
    });
  }

  private async extractGTFS(zipPath: string, agencyId: number): Promise<string> {
    const extractPath = path.join(this.dataDir, `agency-${agencyId}`);

    if (!fs.existsSync(extractPath)) {
      fs.mkdirSync(extractPath, { recursive: true });
    }

    const zip = new AdmZip(zipPath);
    zip.extractAllTo(extractPath, true);

    return extractPath;
  }

  private async importRoutes(extractPath: string, agencyId: number): Promise<void> {
    const routesFile = path.join(extractPath, 'routes.txt');
    if (!fs.existsSync(routesFile)) {
      console.log('No routes.txt found, skipping...');
      return;
    }

    const routes = await this.parseCSV<GTFSRoute>(routesFile);

    for (const route of routes) {
      await db.query(
        `INSERT INTO routes (agency_id, route_id, short_name, long_name, route_type, color, text_color)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (agency_id, route_id) DO UPDATE
         SET short_name = EXCLUDED.short_name,
             long_name = EXCLUDED.long_name,
             route_type = EXCLUDED.route_type,
             color = EXCLUDED.color,
             text_color = EXCLUDED.text_color`,
        [
          agencyId,
          route.route_id,
          route.route_short_name || null,
          route.route_long_name || null,
          parseInt(route.route_type) || 3,
          route.route_color || null,
          route.route_text_color || null,
        ]
      );
    }

    console.log(`  Imported ${routes.length} routes`);
  }

  private async importStops(extractPath: string, agencyId: number): Promise<void> {
    const stopsFile = path.join(extractPath, 'stops.txt');
    if (!fs.existsSync(stopsFile)) {
      console.log('No stops.txt found, skipping...');
      return;
    }

    const stops = await this.parseCSV<GTFSStop>(stopsFile);

    for (const stop of stops) {
      await db.query(
        `INSERT INTO stops (agency_id, stop_id, name, description, location, wheelchair_accessible)
         VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($5, $6), 4326), $7)
         ON CONFLICT (agency_id, stop_id) DO UPDATE
         SET name = EXCLUDED.name,
             description = EXCLUDED.description,
             location = EXCLUDED.location,
             wheelchair_accessible = EXCLUDED.wheelchair_accessible`,
        [
          agencyId,
          stop.stop_id,
          stop.stop_name,
          stop.stop_desc || null,
          parseFloat(stop.stop_lon),
          parseFloat(stop.stop_lat),
          parseInt(stop.wheelchair_boarding || '0'),
        ]
      );
    }

    console.log(`  Imported ${stops.length} stops`);
  }

  private async importShapes(extractPath: string, agencyId: number): Promise<void> {
    const shapesFile = path.join(extractPath, 'shapes.txt');
    if (!fs.existsSync(shapesFile)) {
      console.log('No shapes.txt found, skipping...');
      return;
    }

    // Delete existing shapes for this agency
    await db.query('DELETE FROM shapes WHERE agency_id = $1', [agencyId]);

    const shapes = await this.parseCSV<GTFSShape>(shapesFile);

    // Batch insert shapes
    let count = 0;
    for (const shape of shapes) {
      await db.query(
        `INSERT INTO shapes (agency_id, shape_id, shape_pt_sequence, location)
         VALUES ($1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326))`,
        [
          agencyId,
          shape.shape_id,
          parseInt(shape.shape_pt_sequence),
          parseFloat(shape.shape_pt_lon),
          parseFloat(shape.shape_pt_lat),
        ]
      );
      count++;
    }

    console.log(`  Imported ${count} shape points`);
  }

  private async importTrips(extractPath: string, agencyId: number): Promise<void> {
    const tripsFile = path.join(extractPath, 'trips.txt');
    if (!fs.existsSync(tripsFile)) {
      console.log('No trips.txt found, skipping...');
      return;
    }

    const trips = await this.parseCSV<GTFSTrip>(tripsFile);

    for (const trip of trips) {
      // Get the internal route ID
      const routeResult = await db.query(
        'SELECT id FROM routes WHERE agency_id = $1 AND route_id = $2',
        [agencyId, trip.route_id]
      );

      if (routeResult.rows.length === 0) {
        continue; // Skip trips for routes we don't have
      }

      const routeDbId = routeResult.rows[0].id;

      await db.query(
        `INSERT INTO trips (agency_id, trip_id, route_id, shape_id, direction_id, headsign)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (agency_id, trip_id) DO UPDATE
         SET route_id = EXCLUDED.route_id,
             shape_id = EXCLUDED.shape_id,
             direction_id = EXCLUDED.direction_id,
             headsign = EXCLUDED.headsign`,
        [
          agencyId,
          trip.trip_id,
          routeDbId,
          trip.shape_id || null,
          trip.direction_id ? parseInt(trip.direction_id) : null,
          trip.trip_headsign || null,
        ]
      );
    }

    console.log(`  Imported ${trips.length} trips`);
  }

  private parseCSV<T>(filePath: string): Promise<T[]> {
    return new Promise((resolve, reject) => {
      const results: T[] = [];
      const stream = fs.createReadStream(filePath);

      stream
        .pipe(csvParser())
        .on('data', (data: T) => results.push(data))
        .on('end', () => resolve(results))
        .on('error', reject);
    });
  }
}
