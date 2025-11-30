-- Enable PostGIS extension
CREATE EXTENSION IF NOT EXISTS postgis;

-- Create agencies table
CREATE TABLE agencies (
    id SERIAL PRIMARY KEY,
    agency_id VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    url VARCHAR(512),
    timezone VARCHAR(100),
    gtfs_url VARCHAR(512),
    gtfs_rt_vehicle_positions_url VARCHAR(512),
    gtfs_rt_trip_updates_url VARCHAR(512),
    gtfs_rt_alerts_url VARCHAR(512),
    last_updated TIMESTAMP,
    active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(agency_id)
);

-- Create routes table
CREATE TABLE routes (
    id SERIAL PRIMARY KEY,
    agency_id INTEGER REFERENCES agencies(id) ON DELETE CASCADE,
    route_id VARCHAR(255) NOT NULL,
    short_name VARCHAR(50),
    long_name VARCHAR(255),
    route_type INTEGER,
    color VARCHAR(6),
    text_color VARCHAR(6),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(agency_id, route_id)
);

CREATE INDEX idx_routes_agency ON routes(agency_id);

-- Create stops table
CREATE TABLE stops (
    id SERIAL PRIMARY KEY,
    agency_id INTEGER REFERENCES agencies(id) ON DELETE CASCADE,
    stop_id VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    description TEXT,
    location GEOGRAPHY(Point, 4326),
    wheelchair_accessible INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(agency_id, stop_id)
);

CREATE INDEX idx_stops_agency ON stops(agency_id);
CREATE INDEX idx_stops_location ON stops USING GIST(location);

-- Create shapes table for route paths
CREATE TABLE shapes (
    id SERIAL PRIMARY KEY,
    agency_id INTEGER REFERENCES agencies(id) ON DELETE CASCADE,
    shape_id VARCHAR(255) NOT NULL,
    shape_pt_sequence INTEGER NOT NULL,
    location GEOGRAPHY(Point, 4326),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_shapes_shape_id ON shapes(agency_id, shape_id, shape_pt_sequence);
CREATE INDEX idx_shapes_location ON shapes USING GIST(location);

-- Create trips table
CREATE TABLE trips (
    id SERIAL PRIMARY KEY,
    agency_id INTEGER REFERENCES agencies(id) ON DELETE CASCADE,
    trip_id VARCHAR(255) NOT NULL,
    route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
    shape_id VARCHAR(255),
    direction_id INTEGER,
    headsign VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(agency_id, trip_id)
);

CREATE INDEX idx_trips_route ON trips(route_id);
CREATE INDEX idx_trips_agency_trip ON trips(agency_id, trip_id);

-- Insert TriMet as the default agency
INSERT INTO agencies (
    agency_id,
    name,
    url,
    timezone,
    gtfs_url,
    gtfs_rt_vehicle_positions_url,
    active
) VALUES (
    'trimet',
    'TriMet',
    'https://trimet.org',
    'America/Los_Angeles',
    'https://developer.trimet.org/schedule/gtfs.zip',
    'https://developer.trimet.org/ws/gtfsrt/v1/VehiclePositions',
    true
);
