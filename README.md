# BinBuddy - Smart Waste Management & Recycling

BinBuddy is a comprehensive web application that helps users manage waste collection schedules, find recycling facilities, and get eco-friendly tips. The application integrates with municipal systems and provides GPS-based location services with push notifications.

## Features

### 🗓️ Waste Collection Tracking
- Get personalized collection schedules based on your location
- Receive push notifications for upcoming collection dates
- View different waste types (general, recycling, organic)
- Customizable reminder settings

### 📍 GPS & Geolocation
- Set location manually or use GPS auto-detection
- Find nearby recycling centers and drop-off points
- Calculate distances to facilities
- Interactive location-based services

### 🔔 Push Notifications
- Browser-based push notifications
- Customizable reminder times (1 hour to 1 day before collection)
- Real-time notifications for schedule changes
- Notification history and management

### ♻️ Recycling Facilities Finder
- Search facilities by material type or name
- Filter by accepted materials (plastic, glass, paper, metal, electronics, batteries, hazardous waste)
- View facility details including hours, phone, and distance
- Interactive map integration ready

### 💡 Waste Reduction Tips
- Categorized tips for Reduce, Reuse, and Recycle
- Practical advice for sustainable living
- Easy-to-follow recommendations
- Regular content updates

### 🏛️ Municipal System Integration
- API endpoints for municipal data integration
- Webhook support for real-time updates
- Schedule change notifications
- Service disruption alerts

## Technology Stack

### Frontend
- **HTML5** - Semantic markup and structure
- **CSS3** - Modern styling with Flexbox and Grid
- **JavaScript (ES6+)** - Interactive functionality and API integration
- **Font Awesome** - Icons and visual elements
- **Local Storage** - Client-side data persistence
- **Geolocation API** - GPS functionality
- **Notification API** - Push notifications

### Backend
- **Node.js** - Server runtime
- **Express.js** - Web framework
- **CORS** - Cross-origin resource sharing
- **RESTful API** - Standard API architecture

## Installation & Setup

### Prerequisites
- Node.js (version 14 or higher)
- npm (Node Package Manager)
- Modern web browser with notification support

### Quick Start

1. **Clone or download the project**
   ```bash
   cd binbuddy
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the server**
   ```bash
   npm start
   ```

4. **Open your browser**
   Navigate to `http://localhost:3000`

### Development Mode
For development with auto-restart:
```bash
npm run dev
```

## Usage Guide

### Setting Up Your Location
1. Enter your address in the location input field
2. Click "Set Location" or use GPS auto-detection
3. Your collection schedule will automatically load

### Enabling Notifications
1. Click "Enable Notifications" when prompted
2. Allow notifications in your browser
3. Set your preferred reminder time
4. Receive automatic reminders before collection days

### Finding Recycling Facilities
1. Navigate to the "Recycling Centers" section
2. Use the search bar or material filter
3. View nearby facilities with distances and details
4. Contact facilities directly using provided information

### Getting Waste Tips
1. Browse the "Waste Tips" section
2. Switch between Reduce, Reuse, and Recycle categories
3. Implement suggestions in your daily routine

## API Documentation

### User Management
- `GET /api/user/:userId` - Get user profile
- `POST /api/user/:userId` - Update user profile

### Collection Schedule
- `GET /api/schedule/:userId` - Get collection schedule for user location

### Recycling Facilities
- `GET /api/facilities/:userId` - Get nearby facilities
- `GET /api/facilities/search` - Search facilities with filters

### Notifications
- `GET /api/notifications/:userId` - Get user notifications
- `POST /api/notifications/:userId` - Send notification
- `PUT /api/notifications/:userId/:notificationId` - Mark as read

### Tips & Content
- `GET /api/tips` - Get waste reduction tips

### System Integration
- `POST /api/webhook/municipal` - Municipal system webhook
- `GET /api/health` - Health check endpoint

## Browser Compatibility

### Supported Browsers
- Chrome 60+
- Firefox 55+
- Safari 11+
- Edge 79+

### Required Features
- ES6 JavaScript support
- Geolocation API
- Notification API
- Local Storage
- Fetch API

## Customization

### Adding New Waste Types
Edit the schedule data in `server.js` to add new collection types:
```javascript
{
    type: 'Hazardous Waste',
    icon: 'fas fa-exclamation-triangle',
    nextCollection: getNextCollectionDate('saturday'),
    time: '9:00 AM - 2:00 PM',
    notes: 'Special handling required. Bring to designated area.',
    color: '#ff6b6b'
}
```

### Adding Recycling Facilities
Add new facilities to the `facilitiesData` array in `server.js`:
```javascript
{
    id: 4,
    name: 'New Recycling Center',
    address: '123 Green Street',
    lat: 40.7128,
    lng: -74.0060,
    materials: ['plastic', 'glass'],
    phone: '(555) 123-4567',
    hours: 'Mon-Fri: 9AM-5PM'
}
```

### Styling Customization
Modify `styles.css` to change:
- Color scheme (update CSS custom properties)
- Layout and spacing
- Typography and fonts
- Component styling

## Municipal Integration

### Webhook Setup
Configure your municipal system to send updates to:
```
POST /api/webhook/municipal
```

### Supported Events
- `schedule_change` - Collection schedule updates
- `service_disruption` - Service interruptions
- `new_facility` - New recycling facilities

## Security Considerations

### Production Deployment
- Use HTTPS for all communications
- Implement proper authentication
- Validate all user inputs
- Use environment variables for sensitive data
- Implement rate limiting
- Add request logging

### Data Privacy
- User location data is stored locally
- No personal information is transmitted without consent
- Notification preferences are user-controlled

## Performance Optimization

### Frontend
- Images are optimized for web
- CSS and JavaScript are minified for production
- Local storage reduces server requests
- Responsive design for all devices

### Backend
- Efficient data structures for fast lookups
- Caching for frequently accessed data
- Minimal database queries
- Compressed responses

## Troubleshooting

### Common Issues

**Notifications not working:**
- Check browser notification permissions
- Ensure HTTPS in production
- Verify notification API support

**Location not detected:**
- Enable location services in browser
- Check HTTPS requirement for geolocation
- Try manual address entry

**Schedule not loading:**
- Verify location is set correctly
- Check server connection
- Review browser console for errors

### Support
For technical support or feature requests, please check the documentation or contact the development team.

## Future Enhancements

### Planned Features
- Mobile app versions (iOS/Android)
- Advanced analytics and reporting
- Community features and sharing
- Integration with smart home devices
- Gamification and rewards system
- Multi-language support
- Offline functionality with service workers

### Integration Opportunities
- Google Maps API for enhanced mapping
- Municipal database connections
- IoT sensor integration
- Social media sharing
- Calendar application sync

## Contributing

We welcome contributions to improve BinBuddy! Please follow these guidelines:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**BinBuddy** - Making waste management smarter and more sustainable! 🌱��️