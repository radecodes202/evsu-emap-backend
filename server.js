// server.js - EVSU eMAP Backend Server
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
// CORS configuration for mobile app development
app.use(cors({
  origin: '*', // Allow all origins for development (restrict in production)
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// Database Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'evsu_emap',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Test database connection on startup
pool.getConnection()
  .then(connection => {
    console.log('✅ Database connected successfully');
    connection.release();
  })
  .catch(err => {
    console.error('❌ Database connection failed:', err.message);
    console.log('Make sure MySQL is running and credentials in .env are correct');
  });

// ============= TEST ENDPOINT =============
app.get('/', (req, res) => {
  res.json({ 
    message: 'EVSU eMAP API is running!',
    status: 'OK',
    timestamp: new Date().toISOString()
  });
});

// API endpoint - returns buildings (for frontend compatibility)
app.get('/api', async (req, res) => {
  try {
    const [buildings] = await pool.query(
      'SELECT * FROM buildings ORDER BY building_name'
    );
    res.json({ success: true, data: buildings, count: buildings.length });
  } catch (error) {
    console.error('Error fetching buildings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= BUILDINGS ENDPOINTS =============

// Get all buildings
app.get('/api/buildings', async (req, res) => {
  try {
    const [buildings] = await pool.query(
      'SELECT * FROM buildings ORDER BY building_name'
    );
    res.json({ success: true, data: buildings, count: buildings.length });
  } catch (error) {
    console.error('Error fetching buildings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single building by ID
app.get('/api/buildings/:id', async (req, res) => {
  try {
    const [buildings] = await pool.query(
      'SELECT * FROM buildings WHERE building_id = ?',
      [req.params.id]
    );
    
    if (buildings.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Building not found' 
      });
    }
    
    res.json({ success: true, data: buildings[0] });
  } catch (error) {
    console.error('Error fetching building:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search buildings by name or code
app.get('/api/buildings/search/:query', async (req, res) => {
  try {
    const searchQuery = `%${req.params.query}%`;
    const [buildings] = await pool.query(
      `SELECT * FROM buildings 
       WHERE building_name LIKE ? OR building_code LIKE ? 
       ORDER BY building_name`,
      [searchQuery, searchQuery]
    );
    
    res.json({ success: true, data: buildings, count: buildings.length });
  } catch (error) {
    console.error('Error searching buildings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= ROOMS ENDPOINTS =============

// Get all rooms in a specific building
app.get('/api/buildings/:buildingId/rooms', async (req, res) => {
  try {
    const [rooms] = await pool.query(
      `SELECT r.*, b.building_name, b.building_code 
       FROM rooms r 
       JOIN buildings b ON r.building_id = b.building_id 
       WHERE r.building_id = ? 
       ORDER BY r.floor, r.room_number`,
      [req.params.buildingId]
    );
    
    res.json({ success: true, data: rooms, count: rooms.length });
  } catch (error) {
    console.error('Error fetching rooms:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search rooms by room number or name
app.get('/api/rooms/search/:query', async (req, res) => {
  try {
    const searchQuery = `%${req.params.query}%`;
    const [rooms] = await pool.query(
      `SELECT r.*, b.building_name, b.building_code, b.latitude, b.longitude
       FROM rooms r 
       JOIN buildings b ON r.building_id = b.building_id 
       WHERE r.room_number LIKE ? OR r.room_name LIKE ? 
       ORDER BY b.building_name, r.room_number`,
      [searchQuery, searchQuery]
    );
    
    res.json({ success: true, data: rooms, count: rooms.length });
  } catch (error) {
    console.error('Error searching rooms:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single room by ID
app.get('/api/rooms/:id', async (req, res) => {
  try {
    const [rooms] = await pool.query(
      `SELECT r.*, b.building_name, b.building_code, b.latitude, b.longitude
       FROM rooms r 
       JOIN buildings b ON r.building_id = b.building_id 
       WHERE r.room_id = ?`,
      [req.params.id]
    );
    
    if (rooms.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Room not found' 
      });
    }
    
    res.json({ success: true, data: rooms[0] });
  } catch (error) {
    console.error('Error fetching room:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= OFFICES ENDPOINTS =============

// Search offices by occupant name, office name, or department
app.get('/api/offices/search/:query', async (req, res) => {
  try {
    const searchQuery = `%${req.params.query}%`;
    const [offices] = await pool.query(
      `SELECT o.*, r.room_number, r.floor, b.building_name, b.building_code, 
              b.latitude, b.longitude
       FROM offices o 
       JOIN rooms r ON o.room_id = r.room_id 
       JOIN buildings b ON r.building_id = b.building_id 
       WHERE o.occupant_name LIKE ? OR o.office_name LIKE ? OR o.department LIKE ?
       ORDER BY o.office_name`,
      [searchQuery, searchQuery, searchQuery]
    );
    
    res.json({ success: true, data: offices, count: offices.length });
  } catch (error) {
    console.error('Error searching offices:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single office by ID
app.get('/api/offices/:id', async (req, res) => {
  try {
    const [offices] = await pool.query(
      `SELECT o.*, r.room_number, r.floor, b.building_name, b.building_code,
              b.latitude, b.longitude
       FROM offices o 
       JOIN rooms r ON o.room_id = r.room_id 
       JOIN buildings b ON r.building_id = b.building_id 
       WHERE o.office_id = ?`,
      [req.params.id]
    );
    
    if (offices.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: 'Office not found' 
      });
    }
    
    res.json({ success: true, data: offices[0] });
  } catch (error) {
    console.error('Error fetching office:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= UNIVERSAL SEARCH ENDPOINT =============

// Search across all location types (buildings, rooms, offices)
app.get('/api/search/:query', async (req, res) => {
  try {
    const searchQuery = `%${req.params.query}%`;
    
    // Search buildings
    const [buildings] = await pool.query(
      `SELECT building_id as id, building_name as name, building_code as code, 
              'building' as type, latitude, longitude, description
       FROM buildings 
       WHERE building_name LIKE ? OR building_code LIKE ?`,
      [searchQuery, searchQuery]
    );
    
    // Search rooms
    const [rooms] = await pool.query(
      `SELECT r.room_id as id, r.room_number as name, b.building_code as code,
              'room' as type, b.latitude, b.longitude, r.description, 
              r.floor, b.building_name
       FROM rooms r
       JOIN buildings b ON r.building_id = b.building_id
       WHERE r.room_number LIKE ? OR r.room_name LIKE ?`,
      [searchQuery, searchQuery]
    );
    
    // Search offices
    const [offices] = await pool.query(
      `SELECT o.office_id as id, o.occupant_name as name, b.building_code as code,
              'office' as type, b.latitude, b.longitude, o.office_name as description, 
              r.floor, r.room_number, b.building_name
       FROM offices o
       JOIN rooms r ON o.room_id = r.room_id
       JOIN buildings b ON r.building_id = b.building_id
       WHERE o.occupant_name LIKE ? OR o.office_name LIKE ? OR o.department LIKE ?`,
      [searchQuery, searchQuery, searchQuery]
    );
    
    // Combine all results
    const allResults = [...buildings, ...rooms, ...offices];
    
    res.json({ 
      success: true, 
      data: allResults, 
      count: allResults.length,
      breakdown: {
        buildings: buildings.length,
        rooms: rooms.length,
        offices: offices.length
      }
    });
  } catch (error) {
    console.error('Error in universal search:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= PATHWAYS ENDPOINTS =============

// Get pathway between two buildings
app.get('/api/pathways/:fromId/:toId', async (req, res) => {
  try {
    const [pathways] = await pool.query(
      `SELECT p.*, 
              b1.building_name as from_building_name, 
              b1.latitude as from_lat, b1.longitude as from_lng,
              b2.building_name as to_building_name, 
              b2.latitude as to_lat, b2.longitude as to_lng
       FROM pathways p
       JOIN buildings b1 ON p.from_building_id = b1.building_id
       JOIN buildings b2 ON p.to_building_id = b2.building_id
       WHERE (p.from_building_id = ? AND p.to_building_id = ?) 
          OR (p.from_building_id = ? AND p.to_building_id = ?)`,
      [req.params.fromId, req.params.toId, req.params.toId, req.params.fromId]
    );
    
    res.json({ success: true, data: pathways, count: pathways.length });
  } catch (error) {
    console.error('Error fetching pathways:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= FACILITIES ENDPOINTS =============

// Get facilities by type (restroom, parking, etc.)
app.get('/api/facilities/:type', async (req, res) => {
  try {
    const [facilities] = await pool.query(
      `SELECT f.*, b.building_name, b.building_code, b.latitude, b.longitude
       FROM facilities f
       LEFT JOIN buildings b ON f.building_id = b.building_id
       WHERE f.facility_type = ?
       ORDER BY b.building_name, f.floor`,
      [req.params.type]
    );
    
    res.json({ success: true, data: facilities, count: facilities.length });
  } catch (error) {
    console.error('Error fetching facilities:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============= ERROR HANDLING =============

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({ 
    success: false, 
    error: 'Endpoint not found',
    availableEndpoints: [
      'GET /',
      'GET /api/buildings',
      'GET /api/buildings/:id',
      'GET /api/buildings/search/:query',
      'GET /api/buildings/:buildingId/rooms',
      'GET /api/rooms/:id',
      'GET /api/rooms/search/:query',
      'GET /api/offices/:id',
      'GET /api/offices/search/:query',
      'GET /api/search/:query',
      'GET /api/pathways/:fromId/:toId',
      'GET /api/facilities/:type'
    ]
  });
});

// ============= START SERVER =============

app.listen(PORT, () => {
  console.log('='.repeat(50));
  console.log('🚀 EVSU eMAP Backend Server Started!');
  console.log('='.repeat(50));
  console.log(`📍 Server URL: http://localhost:${PORT}`);
  console.log(`📱 For mobile app, use: http://YOUR_IP_ADDRESS:${PORT}`);
  console.log('='.repeat(50));
  console.log('\n📚 Available Endpoints:');
  console.log(`   GET  http://localhost:${PORT}/api/buildings`);
  console.log(`   GET  http://localhost:${PORT}/api/search/:query`);
  console.log(`   GET  http://localhost:${PORT}/api/rooms/search/:query`);
  console.log(`   GET  http://localhost:${PORT}/api/offices/search/:query`);
  console.log('\n💡 Test in browser: http://localhost:' + PORT);
  console.log('='.repeat(50));
});