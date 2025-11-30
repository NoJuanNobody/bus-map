import axios from 'axios';
import GtfsRealtimeBindings from 'gtfs-realtime-bindings';
import { redis, db } from '../index';

interface VehiclePosition {
  vehicle_id: string;
  route_id: string;
  trip_id?: string;
  lat: number;
  lon: number;
  bearing?: number;
  speed?: number;
  timestamp: string;
  agency: string;
}

export class GTFSRealtimeService {
  private pollingIntervals: Map<number, NodeJS.Timeout> = new Map();

  async startPolling(agencyId: number): Promise<void> {
    // Stop existing polling if any
    this.stopPolling(agencyId);

    console.log(`Starting real-time polling for agency ${agencyId}...`);

    // Get agency info
    const result = await db.query(
      'SELECT agency_id, gtfs_rt_vehicle_positions_url FROM agencies WHERE id = $1 AND active = true',
      [agencyId]
    );

    if (result.rows.length === 0) {
      console.error(`Agency ${agencyId} not found or not active`);
      return;
    }

    const agency = result.rows[0];
    const vehicleUrl = agency.gtfs_rt_vehicle_positions_url;

    if (!vehicleUrl) {
      console.error(`Agency ${agencyId} does not have a vehicle positions URL`);
      return;
    }

    // Poll immediately
    await this.fetchVehiclePositions(agencyId, agency.agency_id, vehicleUrl);

    // Set up polling interval (every 30 seconds)
    const interval = setInterval(async () => {
      try {
        await this.fetchVehiclePositions(agencyId, agency.agency_id, vehicleUrl);
      } catch (error) {
        console.error(`Error polling agency ${agencyId}:`, error);
      }
    }, parseInt(process.env.GTFS_REFRESH_INTERVAL || '30000'));

    this.pollingIntervals.set(agencyId, interval);
    console.log(`✅ Real-time polling started for agency ${agencyId}`);
  }

  stopPolling(agencyId: number): void {
    const interval = this.pollingIntervals.get(agencyId);
    if (interval) {
      clearInterval(interval);
      this.pollingIntervals.delete(agencyId);
      console.log(`Stopped polling for agency ${agencyId}`);
    }
  }

  stopAllPolling(): void {
    for (const agencyId of this.pollingIntervals.keys()) {
      this.stopPolling(agencyId);
    }
  }

  private async fetchVehiclePositions(
    agencyDbId: number,
    agencyId: string,
    url: string
  ): Promise<void> {
    try {
      // Append appID parameter if available
      const apiKey = process.env.TRIMET_API_KEY;
      const requestUrl = apiKey ? `${url}?appID=${apiKey}` : url;

      const response = await axios({
        method: 'GET',
        url: requestUrl,
        responseType: 'arraybuffer',
        timeout: 10000,
      });

      const feed = GtfsRealtimeBindings.transit_realtime.FeedMessage.decode(
        new Uint8Array(response.data)
      );

      let count = 0;

      for (const entity of feed.entity) {
        if (entity.vehicle && entity.vehicle.position) {
          const vehicle = entity.vehicle;
          const position = vehicle.position;

          // Get route_id from trip info if available
          let routeId = vehicle.trip?.routeId || 'unknown';

          const vehicleData: VehiclePosition = {
            vehicle_id: vehicle.vehicle?.id || entity.id,
            route_id: routeId,
            trip_id: vehicle.trip?.tripId || undefined,
            lat: position.latitude || 0,
            lon: position.longitude || 0,
            bearing: position.bearing || undefined,
            speed: position.speed || undefined,
            timestamp: new Date(
              (typeof vehicle.timestamp === 'number' ? vehicle.timestamp : (vehicle.timestamp as any)?.toNumber?.() || Date.now() / 1000) * 1000
            ).toISOString(),
            agency: agencyId,
          };

          // Store in Redis with 60-second expiration
          const key = `vehicle:${agencyId}:${vehicleData.vehicle_id}`;
          await redis.setex(key, 60, JSON.stringify(vehicleData));

          count++;
        }
      }

      console.log(`Updated ${count} vehicle positions for ${agencyId}`);
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error(
          `Error fetching vehicle positions for ${agencyId}:`,
          error.message
        );
      } else {
        console.error(`Error processing vehicle positions for ${agencyId}:`, error);
      }
    }
  }

  async getAllVehicles(agencyId?: string): Promise<VehiclePosition[]> {
    try {
      const pattern = agencyId ? `vehicle:${agencyId}:*` : 'vehicle:*';
      const keys = await redis.keys(pattern);

      const vehicles: VehiclePosition[] = [];

      for (const key of keys) {
        const data = await redis.get(key);
        if (data) {
          vehicles.push(JSON.parse(data));
        }
      }

      return vehicles;
    } catch (error) {
      console.error('Error getting vehicles from Redis:', error);
      return [];
    }
  }
}

// Create singleton instance
export const gtfsRealtimeService = new GTFSRealtimeService();
