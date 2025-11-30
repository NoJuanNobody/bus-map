import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './Map.css';

// Fix for default marker icons in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

// Bus icon
const busIcon = L.divIcon({
  className: 'bus-marker',
  html: '<div class="bus-icon">🚌</div>',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

// Bus stop icon
const busStopIcon = L.divIcon({
  className: 'bus-stop-marker',
  html: '<div class="bus-stop-circle"><span class="bus-stop-icon">🚏</span></div>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

// Map bounds interface
interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

// Component to handle map viewport events
interface MapEventHandlerProps {
  onBoundsChange: (bounds: MapBounds) => void;
}

function MapEventHandler({ onBoundsChange }: MapEventHandlerProps) {
  const map = useMap();

  useEffect(() => {
    // Get initial bounds when component mounts
    const initialBounds = map.getBounds();
    onBoundsChange({
      north: initialBounds.getNorth(),
      south: initialBounds.getSouth(),
      east: initialBounds.getEast(),
      west: initialBounds.getWest()
    });

    // Handler for map movement and zoom changes
    const handleMapChange = () => {
      const bounds = map.getBounds();
      onBoundsChange({
        north: bounds.getNorth(),
        south: bounds.getSouth(),
        east: bounds.getEast(),
        west: bounds.getWest()
      });
    };

    // Listen for when user finishes moving/zooming
    map.on('moveend', handleMapChange);
    map.on('zoomend', handleMapChange);

    // Cleanup listeners on unmount
    return () => {
      map.off('moveend', handleMapChange);
      map.off('zoomend', handleMapChange);
    };
  }, [map, onBoundsChange]);

  return null; // This component doesn't render anything
}

interface Stop {
  id: number;
  stop_id: string;
  name: string;
  lat: number;
  lon: number;
}

interface Vehicle {
  vehicle_id: string;
  route_id: string;
  lat: number;
  lon: number;
  bearing?: number;
  speed?: number;
  timestamp: string;
}

interface Route {
  id: number;
  route_id: string;
  short_name: string;
  long_name: string;
  color: string;
  text_color: string;
}

interface RouteShape {
  shape_id: string;
  coordinates: [number, number][];
}

const API_URL = 'http://localhost:3001/api';

function Map() {
  const [stops, setStops] = useState<Stop[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [shapes, setShapes] = useState<RouteShape[]>([]);
  const [selectedRoutes, setSelectedRoutes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showRoutes, setShowRoutes] = useState(false);
  const [mapBounds, setMapBounds] = useState<MapBounds | null>(null);

  // Portland, Oregon center coordinates
  const center: [number, number] = [45.5152, -122.6784];

  useEffect(() => {
    fetchVehicles();
    fetchRoutes();
    fetchShapes();

    // Poll for vehicle updates every 10 seconds
    const interval = setInterval(fetchVehicles, 10000);
    return () => clearInterval(interval);
  }, []);

  // Fetch stops when bounds change (with debounce)
  useEffect(() => {
    if (!mapBounds) return;

    const timeoutId = setTimeout(() => {
      fetchStops(mapBounds);
    }, 300); // 300ms debounce to avoid excessive API calls during panning

    return () => clearTimeout(timeoutId);
  }, [mapBounds]);

  const fetchStops = async (bounds: MapBounds) => {
    try {
      const params = new URLSearchParams({
        north: bounds.north.toString(),
        south: bounds.south.toString(),
        east: bounds.east.toString(),
        west: bounds.west.toString(),
        limit: '500'
      });

      const response = await fetch(`${API_URL}/agencies/1/stops/bounds?${params}`);
      const data = await response.json();
      setStops(data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching stops:', error);
      setLoading(false);
    }
  };

  const fetchVehicles = async () => {
    try {
      const response = await fetch(`${API_URL}/vehicles/live?agency=trimet`);
      const data = await response.json();
      setVehicles(data);
    } catch (error) {
      console.error('Error fetching vehicles:', error);
    }
  };

  const fetchRoutes = async () => {
    try {
      const response = await fetch(`${API_URL}/agencies/1/routes`);
      const data = await response.json();
      setRoutes(data);
    } catch (error) {
      console.error('Error fetching routes:', error);
    }
  };

  const fetchShapes = async () => {
    try {
      const response = await fetch(`${API_URL}/agencies/1/shapes`);
      const data = await response.json();
      setShapes(data);
    } catch (error) {
      console.error('Error fetching shapes:', error);
    }
  };

  const toggleRoute = (routeId: string) => {
    const newSelected = new Set(selectedRoutes);
    if (newSelected.has(routeId)) {
      newSelected.delete(routeId);
    } else {
      newSelected.add(routeId);
    }
    setSelectedRoutes(newSelected);
  };

  return (
    <div className="map-container">
      {loading && (
        <div className="loading-overlay">
          <div className="loading-spinner">Loading map data...</div>
        </div>
      )}

      <div className="map-controls">
        <div className="stats">
          <span>🚏 {stops.length} stops</span>
          <span>🚌 {vehicles.length} buses</span>
          <span>🛣️ {routes.length} routes</span>
        </div>
        <button
          className="toggle-routes-btn"
          onClick={() => setShowRoutes(!showRoutes)}
        >
          {showRoutes ? 'Hide Routes' : 'Show Routes'}
        </button>
      </div>

      <MapContainer
        center={center}
        zoom={12}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Handle map viewport changes */}
        <MapEventHandler onBoundsChange={setMapBounds} />

        {/* Render bus stops */}
        {stops.map((stop) => (
          <Marker
            key={stop.id}
            position={[stop.lat, stop.lon]}
            icon={busStopIcon}
          >
            <Popup>
              <strong>{stop.name}</strong>
              <br />
              Stop ID: {stop.stop_id}
            </Popup>
          </Marker>
        ))}

        {/* Render live buses */}
        {vehicles.map((vehicle) => (
          <Marker
            key={vehicle.vehicle_id}
            position={[vehicle.lat, vehicle.lon]}
            icon={busIcon}
          >
            <Popup>
              <strong>Bus {vehicle.vehicle_id}</strong>
              <br />
              Route: {vehicle.route_id}
              <br />
              {vehicle.speed && `Speed: ${vehicle.speed} km/h`}
              <br />
              Last update: {new Date(vehicle.timestamp).toLocaleTimeString()}
            </Popup>
          </Marker>
        ))}

        {/* Render route shapes */}
        {showRoutes && shapes.map((shape) => (
          <Polyline
            key={shape.shape_id}
            positions={shape.coordinates}
            color="#0066CC"
            weight={3}
            opacity={0.6}
          >
            <Popup>
              <strong>Route Shape</strong>
              <br />
              Shape ID: {shape.shape_id}
            </Popup>
          </Polyline>
        ))}
      </MapContainer>
    </div>
  );
}

export default Map;
