const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

// Data storage (in production, use a proper database)
let userData = {};
let facilitiesData = [];
let scheduleData = {};

// Initialize default data
const initializeData = async () => {
    try {
        // Load facilities data
        facilitiesData = [
            {
                id: 1,
                name: 'Green Valley Recycling Center',
                address: '123 Eco Street, Green Valley',
                lat: 40.7128,
                lng: -74.0060,
                materials: ['plastic', 'glass', 'paper', 'metal'],
                phone: '(555) 123-4567',
                hours: 'Mon-Fri: 8AM-6PM, Sat: 9AM-4PM',
                website: 'https://greenvalleyrecycling.com'
            },
            {
                id: 2,
                name: 'City Electronics Recycling',
                address: '456 Tech Avenue, Downtown',
                lat: 40.7589,
                lng: -73.9851,
                materials: ['electronics', 'batteries'],
                phone: '(555) 987-6543',
                hours: 'Tue-Sat: 10AM-7PM',
                website: 'https://cityelectronics.com'
            },
            {
                id: 3,
                name: 'Hazardous Waste Facility',
                address: '789 Safety Road, Industrial District',
                lat: 40.6892,
                lng: -74.0445,
                materials: ['hazardous', 'batteries', 'electronics'],
                phone: '(555) 456-7890',
                hours: 'Wed-Sun: 9AM-5PM',
                website: 'https://hazwastefacility.gov'
            }
        ];

        console.log('Data initialized successfully');
    } catch (error) {
        console.error('Error initializing data:', error);
    }
};

// Utility functions
const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 3959; // Earth's radius in miles
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
};

const getNextCollectionDate = (dayOfWeek) => {
    const days = {
        'monday': 1, 'tuesday': 2, 'wednesday': 3, 
        'thursday': 4, 'friday': 5, 'saturday': 6, 'sunday': 0
    };
    
    const today = new Date();
    const targetDay = days[dayOfWeek];
    const daysUntilTarget = (targetDay + 7 - today.getDay()) % 7;
    const nextDate = new Date(today);
    nextDate.setDate(today.getDate() + (daysUntilTarget === 0 ? 7 : daysUntilTarget));
    
    return nextDate.toISOString().split('T')[0];
};

// API Routes

// Get user profile
app.get('/api/user/:userId', (req, res) => {
    const { userId } = req.params;
    const user = userData[userId];
    
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    
    res.json(user);
});

// Update user profile
app.post('/api/user/:userId', (req, res) => {
    const { userId } = req.params;
    const { address, lat, lng, preferences } = req.body;
    
    userData[userId] = {
        id: userId,
        address,
        lat,
        lng,
        preferences: preferences || {},
        createdAt: userData[userId]?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    res.json({ success: true, user: userData[userId] });
});

// Get collection schedule for location
app.get('/api/schedule/:userId', (req, res) => {
    const { userId } = req.params;
    const user = userData[userId];
    
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    
    // Simulate municipal system integration
    // In real implementation, this would query municipal databases
    const schedule = [
        {
            type: 'General Waste',
            icon: 'fas fa-trash',
            nextCollection: getNextCollectionDate('tuesday'),
            time: '7:00 AM - 12:00 PM',
            notes: 'Place bins at curb by 7:00 AM. Maximum 2 bags per household.',
            color: '#666'
        },
        {
            type: 'Recycling',
            icon: 'fas fa-recycle',
            nextCollection: getNextCollectionDate('friday'),
            time: '8:00 AM - 1:00 PM',
            notes: 'Clean containers only. Separate glass, plastic, and paper.',
            color: '#4a7c59'
        },
        {
            type: 'Organic Waste',
            icon: 'fas fa-leaf',
            nextCollection: getNextCollectionDate('wednesday'),
            time: '7:30 AM - 11:30 AM',
            notes: 'Food scraps and yard waste. Use provided green bin.',
            color: '#8bc34a'
        }
    ];
    
    res.json({ schedule, location: user.address });
});

// Get nearby recycling facilities
app.get('/api/facilities/:userId', (req, res) => {
    const { userId } = req.params;
    const { material, radius = 10 } = req.query;
    const user = userData[userId];
    
    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }
    
    let facilities = facilitiesData.map(facility => {
        const distance = calculateDistance(
            user.lat, user.lng,
            facility.lat, facility.lng
        );
        
        return {
            ...facility,
            distance: Math.round(distance * 10) / 10
        };
    });
    
    // Filter by material if specified
    if (material) {
        facilities = facilities.filter(facility => 
            facility.materials.includes(material.toLowerCase())
        );
    }
    
    // Filter by radius
    facilities = facilities.filter(facility => facility.distance <= radius);
    
    // Sort by distance
    facilities.sort((a, b) => a.distance - b.distance);
    
    res.json({ facilities });
});

// Search facilities
app.get('/api/facilities/search', (req, res) => {
    const { q, material, lat, lng } = req.query;
    
    let facilities = [...facilitiesData];
    
    // Filter by search query
    if (q) {
        const query = q.toLowerCase();
        facilities = facilities.filter(facility => 
            facility.name.toLowerCase().includes(query) ||
            facility.address.toLowerCase().includes(query) ||
            facility.materials.some(mat => mat.toLowerCase().includes(query))
        );
    }
    
    // Filter by material
    if (material) {
        facilities = facilities.filter(facility => 
            facility.materials.includes(material.toLowerCase())
        );
    }
    
    // Calculate distances if user location provided
    if (lat && lng) {
        facilities = facilities.map(facility => {
            const distance = calculateDistance(
                parseFloat(lat), parseFloat(lng),
                facility.lat, facility.lng
            );
            
            return {
                ...facility,
                distance: Math.round(distance * 10) / 10
            };
        });
        
        facilities.sort((a, b) => a.distance - b.distance);
    }
    
    res.json({ facilities });
});

// Send notification
app.post('/api/notifications/:userId', (req, res) => {
    const { userId } = req.params;
    const { title, message, type = 'info' } = req.body;
    
    if (!userData[userId]) {
        userData[userId] = { notifications: [] };
    }
    
    if (!userData[userId].notifications) {
        userData[userId].notifications = [];
    }
    
    const notification = {
        id: Date.now(),
        title,
        message,
        type,
        timestamp: new Date().toISOString(),
        read: false
    };
    
    userData[userId].notifications.unshift(notification);
    
    // Keep only last 50 notifications
    if (userData[userId].notifications.length > 50) {
        userData[userId].notifications = userData[userId].notifications.slice(0, 50);
    }
    
    res.json({ success: true, notification });
});

// Get user notifications
app.get('/api/notifications/:userId', (req, res) => {
    const { userId } = req.params;
    const user = userData[userId];
    
    if (!user || !user.notifications) {
        return res.json({ notifications: [] });
    }
    
    res.json({ notifications: user.notifications });
});

// Mark notification as read
app.put('/api/notifications/:userId/:notificationId', (req, res) => {
    const { userId, notificationId } = req.params;
    const user = userData[userId];
    
    if (!user || !user.notifications) {
        return res.status(404).json({ error: 'User or notification not found' });
    }
    
    const notification = user.notifications.find(n => n.id == notificationId);
    if (!notification) {
        return res.status(404).json({ error: 'Notification not found' });
    }
    
    notification.read = true;
    res.json({ success: true });
});

// Get waste reduction tips
app.get('/api/tips', (req, res) => {
    const { category = 'all' } = req.query;
    
    const tips = {
        reduce: [
            {
                id: 1,
                title: 'Buy Only What You Need',
                content: 'Plan your purchases and avoid impulse buying. Make shopping lists and stick to them to reduce unnecessary waste.',
                category: 'reduce',
                difficulty: 'easy',
                impact: 'high'
            },
            {
                id: 2,
                title: 'Choose Reusable Products',
                content: 'Opt for reusable bags, water bottles, and containers instead of single-use items.',
                category: 'reduce',
                difficulty: 'easy',
                impact: 'medium'
            },
            {
                id: 3,
                title: 'Go Digital',
                content: 'Choose electronic receipts, bills, and statements to reduce paper waste.',
                category: 'reduce',
                difficulty: 'easy',
                impact: 'low'
            }
        ],
        reuse: [
            {
                id: 4,
                title: 'Creative Container Storage',
                content: 'Use glass jars, plastic containers, and boxes for organizing and storage around your home.',
                category: 'reuse',
                difficulty: 'easy',
                impact: 'medium'
            },
            {
                id: 5,
                title: 'Donate or Sell Items',
                content: 'Give away clothes, furniture, and electronics that you no longer need to extend their useful life.',
                category: 'reuse',
                difficulty: 'medium',
                impact: 'high'
            }
        ],
        recycle: [
            {
                id: 6,
                title: 'Know Your Local Rules',
                content: 'Learn what materials are accepted in your local recycling program and follow the guidelines properly.',
                category: 'recycle',
                difficulty: 'easy',
                impact: 'high'
            },
            {
                id: 7,
                title: 'Clean Before Recycling',
                content: 'Rinse containers and remove labels when required to ensure materials can be properly recycled.',
                category: 'recycle',
                difficulty: 'easy',
                impact: 'medium'
            }
        ]
    };
    
    if (category === 'all') {
        const allTips = [...tips.reduce, ...tips.reuse, ...tips.recycle];
        return res.json({ tips: allTips });
    }
    
    if (tips[category]) {
        return res.json({ tips: tips[category] });
    }
    
    res.status(400).json({ error: 'Invalid category' });
});

// Webhook for municipal system integration
app.post('/api/webhook/municipal', (req, res) => {
    const { event, data } = req.body;
    
    console.log('Municipal webhook received:', event, data);
    
    // Handle different municipal events
    switch (event) {
        case 'schedule_change':
            // Notify affected users about schedule changes
            console.log('Schedule change detected for area:', data.area);
            break;
        case 'service_disruption':
            // Notify users about service disruptions
            console.log('Service disruption:', data.message);
            break;
        case 'new_facility':
            // Add new recycling facility
            facilitiesData.push(data.facility);
            console.log('New facility added:', data.facility.name);
            break;
    }
    
    res.json({ success: true });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        users: Object.keys(userData).length,
        facilities: facilitiesData.length
    });
});

// Serve the main application
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Initialize data and start server
initializeData().then(() => {
    app.listen(PORT, () => {
        console.log(`BinBuddy server running on port ${PORT}`);
        console.log(`Visit http://localhost:${PORT} to use the application`);
    });
});

module.exports = app;