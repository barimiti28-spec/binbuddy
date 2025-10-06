// BinBuddy - Waste Management Application
class BinBuddy {
    constructor() {
        this.apiBase = '/api';
        this.userId = localStorage.getItem('binbuddyUserId') || this.generateUserId();
        localStorage.setItem('binbuddyUserId', this.userId);
        this.userLocation = null;
        this.notifications = [];
        this.scheduleData = [];
        this.facilitiesData = [];
        this.facilitiesMap = null;
        this.pickupRequests = [];
        this.init();
    }

    init() {
        this.loadStoredData();
        this.setupEventListeners();
        this.checkNotificationPermission();
        this.loadDefaultData();
        this.initializeMap();
        this.updateUI();
        // sync with backend where possible
        this.fetchNotifications();
        this.fetchTips('all').then(() => {
            // if server tips didn't load, defaults are already in place
        });
        this.addModernFeatures();
    }

    // Data Management
    loadStoredData() {
        const stored = localStorage.getItem('binbuddyData');
        if (stored) {
            const data = JSON.parse(stored);
            this.userLocation = data.userLocation || null;
            this.notifications = data.notifications || [];
        }
        
        // Load user-specific data if authenticated
        if (window.authSystem && window.authSystem.isAuthenticated()) {
            const user = window.authSystem.getCurrentUser();
            const userKey = `binbuddyData_${user.userId}`;
            const userStored = localStorage.getItem(userKey);
            if (userStored) {
                const userData = JSON.parse(userStored);
                this.userLocation = userData.userLocation || this.userLocation;
                this.notifications = userData.notifications || this.notifications;
            }
        }
    }

    saveData() {
        const data = {
            userLocation: this.userLocation,
            notifications: this.notifications
        };
        localStorage.setItem('binbuddyData', JSON.stringify(data));
        
        // Save user-specific data if authenticated
        if (window.authSystem && window.authSystem.isAuthenticated()) {
            const user = window.authSystem.getCurrentUser();
            const userKey = `binbuddyData_${user.userId}`;
            localStorage.setItem(userKey, JSON.stringify(data));
        }
    }

    generateUserId() {
        return 'user-' + Math.random().toString(36).slice(2, 10);
    }

    async saveUserToServer() {
        if (!this.userLocation) return;
        try {
            await fetch(`${this.apiBase}/user/${this.userId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    address: this.userLocation.address,
                    lat: this.userLocation.lat,
                    lng: this.userLocation.lng,
                    preferences: {
                        reminderHours: parseInt(document.getElementById('reminderTime')?.value || '12', 10)
                    }
                })
            });
        } catch (e) {
            console.warn('Failed to save user to server', e);
        }
    }

    async fetchNotifications() {
        try {
            const res = await fetch(`${this.apiBase}/notifications/${this.userId}`);
            if (res.ok) {
                const json = await res.json();
                if (Array.isArray(json.notifications)) {
                    // Merge with local list by id
                    const ids = new Set(this.notifications.map(n => n.id));
                    json.notifications.forEach(n => {
                        if (!ids.has(n.id)) {
                            this.notifications.push({
                                id: n.id,
                                title: n.title,
                                message: n.message,
                                time: new Date(n.timestamp).toLocaleString(),
                                read: n.read
                            });
                        }
                    });
                    this.notifications.sort((a, b) => b.id - a.id);
                    this.saveData();
                    this.displayNotifications();
                }
            }
        } catch (e) {
            console.warn('Failed to fetch notifications', e);
        }
    }

    async fetchTips(category = 'all') {
        try {
            const res = await fetch(`${this.apiBase}/tips?category=${encodeURIComponent(category)}`);
            if (res.ok) {
                const json = await res.json();
                const tips = json.tips || [];
                // Normalize and map icons by category
                const byCat = { reduce: [], reuse: [], recycle: [] };
                const iconFor = (cat) => cat === 'reduce' ? 'fas fa-shopping-cart' : (cat === 'reuse' ? 'fas fa-box' : 'fas fa-book');
                tips.forEach(t => {
                    const cat = (t.category || 'reduce').toLowerCase();
                    if (byCat[cat]) {
                        byCat[cat].push({ title: t.title, icon: iconFor(cat), content: t.content });
                    }
                });
                // If category specific, server returns array; otherwise 'all'
                if (category !== 'all') {
                    this.tipsData = this.tipsData || {};
                    this.tipsData[category] = byCat[category];
                } else {
                    this.tipsData = byCat;
                }
                // Render current category if buttons exist
                const activeBtn = document.querySelector('.tip-category.active');
                const activeCat = activeBtn ? activeBtn.textContent.trim().toLowerCase() : 'reduce';
                this.showTips(activeCat);
            }
        } catch (e) {
            console.warn('Failed to fetch tips, using defaults', e);
        }
    }

    formatDateDisplay(dateStr) {
        const d = new Date(dateStr);
        if (!isNaN(d)) {
            return d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        }
        return dateStr;
    }

    // Location Services
    async setUserLocation() {
        const addressInput = document.getElementById('userAddress');
        const address = addressInput.value.trim();

        if (address) {
            // Simulate geocoding - in real app, use Google Maps API or similar
            this.userLocation = {
                address: address,
                lat: 40.7128 + (Math.random() - 0.5) * 0.1,
                lng: -74.0060 + (Math.random() - 0.5) * 0.1
            };
        } else {
            // Try to get current location
            if (navigator.geolocation) {
                try {
                    const position = await this.getCurrentPosition();
                    this.userLocation = {
                        address: 'Current Location',
                        lat: position.coords.latitude,
                        lng: position.coords.longitude
                    };
                } catch (error) {
                    alert('Unable to get your location. Please enter an address.');
                    return;
                }
            } else {
                alert('Geolocation is not supported by this browser.');
                return;
            }
        }

        await this.saveUserToServer();
        this.saveData();
        this.updateLocationDisplay();
        await this.loadScheduleForLocation();
        await this.loadNearbyFacilities();
        addressInput.value = '';
    }

    getCurrentPosition() {
        return new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 300000
            });
        });
    }

    updateLocationDisplay() {
        const locationDisplay = document.getElementById('currentLocation');
        if (this.userLocation) {
            locationDisplay.textContent = `Location: ${this.userLocation.address}`;
            locationDisplay.style.color = '#2c5530';
        }
    }

    // Collection Schedule Management
    async loadScheduleForLocation() {
        if (!this.userLocation) return;

        try {
            const res = await fetch(`${this.apiBase}/schedule/${this.userId}`);
            if (res.ok) {
                const data = await res.json();
                this.scheduleData = (data.schedule || []).map(item => ({
                    ...item,
                    nextCollection: this.formatDateDisplay(item.nextCollection)
                }));
                if (data.location) {
                    this.userLocation.address = data.location;
                }
                this.displaySchedule();
                this.scheduleNotifications();
                return;
            }
        } catch (e) {
            console.warn('Failed to load schedule from server, using defaults', e);
        }

        // Fallback to simulated data
        this.scheduleData = [
            {
                type: 'General Waste',
                icon: 'fas fa-trash',
                nextCollection: this.getNextCollectionDate('tuesday'),
                time: '7:00 AM - 12:00 PM',
                notes: 'Place bins at curb by 7:00 AM. Maximum 2 bags per household.'
            },
            {
                type: 'Recycling',
                icon: 'fas fa-recycle',
                nextCollection: this.getNextCollectionDate('friday'),
                time: '8:00 AM - 1:00 PM',
                notes: 'Clean containers only. Separate glass, plastic, and paper.'
            },
            {
                type: 'Organic Waste',
                icon: 'fas fa-leaf',
                nextCollection: this.getNextCollectionDate('wednesday'),
                time: '7:30 AM - 11:30 AM',
                notes: 'Food scraps and yard waste. Use provided green bin.'
            }
        ];

        this.displaySchedule();
        this.scheduleNotifications();
    }

    getNextCollectionDate(dayOfWeek) {
        const days = {
            'monday': 1, 'tuesday': 2, 'wednesday': 3, 
            'thursday': 4, 'friday': 5, 'saturday': 6, 'sunday': 0
        };
        
        const today = new Date();
        const targetDay = days[dayOfWeek];
        const daysUntilTarget = (targetDay + 7 - today.getDay()) % 7;
        const nextDate = new Date(today);
        nextDate.setDate(today.getDate() + (daysUntilTarget === 0 ? 7 : daysUntilTarget));
        
        return nextDate.toLocaleDateString('en-US', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
    }

    displaySchedule() {
        const scheduleGrid = document.getElementById('scheduleGrid');
        scheduleGrid.innerHTML = '';

        this.scheduleData.forEach(item => {
            const scheduleItem = document.createElement('div');
            scheduleItem.className = 'schedule-item';
            scheduleItem.innerHTML = `
                <h3><i class="${item.icon}"></i> ${item.type}</h3>
                <div class="next-collection">Next Collection: ${item.nextCollection}</div>
                <div class="collection-time">Time: ${item.time}</div>
                <div class="collection-notes">${item.notes}</div>
            `;
            scheduleGrid.appendChild(scheduleItem);
        });
    }

    // Notification System
    checkNotificationPermission() {
        const status = document.getElementById('notificationStatus');
        const btn = document.getElementById('enableNotificationsBtn');

        if ('Notification' in window) {
            if (Notification.permission === 'granted') {
                status.textContent = 'Notifications are enabled';
                btn.style.display = 'none';
                document.getElementById('enableNotifications').checked = true;
            } else if (Notification.permission === 'denied') {
                status.textContent = 'Notifications are blocked. Please enable in browser settings.';
                btn.textContent = 'Notifications Blocked';
                btn.disabled = true;
            }
        } else {
            status.textContent = 'Notifications are not supported in this browser';
            btn.style.display = 'none';
        }
    }

    async requestNotificationPermission() {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            if (permission === 'granted') {
                this.checkNotificationPermission();
                this.scheduleNotifications();
                this.showNotification('BinBuddy', 'Notifications enabled successfully!');
            }
        }
    }

    showNotification(title, body, options = {}) {
        if (Notification.permission === 'granted') {
            const notification = new Notification(title, {
                body: body,
                icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%234a7c59"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
                ...options
            });

            // Add to notifications list
            this.addNotification(title, body);
            
            setTimeout(() => notification.close(), 5000);
        }
    }

    addNotification(title, message) {
        const notification = {
            id: Date.now(),
            title: title,
            message: message,
            time: new Date().toLocaleString(),
            read: false
        };
        
        this.notifications.unshift(notification);
        this.saveData();
        this.displayNotifications();

        // Persist to backend (best-effort)
        try {
            fetch(`${this.apiBase}/notifications/${this.userId}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title, message, type: 'info' })
            });
        } catch (e) {
            // non-blocking
        }
    }

    displayNotifications() {
        const notificationsList = document.getElementById('notificationsList');
        notificationsList.innerHTML = '';

        if (this.notifications.length === 0) {
            notificationsList.innerHTML = '<p style="text-align: center; color: #666;">No notifications yet</p>';
            return;
        }

        this.notifications.forEach(notification => {
            const notificationItem = document.createElement('div');
            notificationItem.className = `notification-item ${!notification.read ? 'unread' : ''}`;
            notificationItem.innerHTML = `
                <h4>${notification.title}</h4>
                <div class="notification-time">${notification.time}</div>
                <p>${notification.message}</p>
            `;
            notificationItem.addEventListener('click', () => {
                notification.read = true;
                this.saveData();
                this.displayNotifications();
            });
            notificationsList.appendChild(notificationItem);
        });
    }

    scheduleNotifications() {
        if (!this.userLocation || !this.scheduleData.length) return;

        const reminderHours = parseInt(document.getElementById('reminderTime').value);
        
        this.scheduleData.forEach(item => {
            const collectionDate = new Date(item.nextCollection);
            const reminderTime = new Date(collectionDate.getTime() - (reminderHours * 60 * 60 * 1000));
            const now = new Date();

            if (reminderTime > now) {
                const timeUntilReminder = reminderTime.getTime() - now.getTime();
                setTimeout(() => {
                    this.showNotification(
                        `${item.type} Collection Reminder`,
                        `Don't forget! ${item.type} collection is tomorrow at ${item.time}`
                    );
                }, timeUntilReminder);
            }
        });
    }

    // Recycling Facilities
    async loadNearbyFacilities() {
        if (!this.userLocation) return;

        try {
            const res = await fetch(`${this.apiBase}/facilities/${this.userId}`);
            if (res.ok) {
                const json = await res.json();
                this.facilitiesData = (json.facilities || []).map(f => ({
                    name: f.name,
                    address: f.address,
                    materials: f.materials || [],
                    distance: `${f.distance} miles`,
                    phone: f.phone,
                    hours: f.hours
                }));
                this.displayFacilities();
                return;
            }
        } catch (e) {
            console.warn('Failed to load facilities from server, using defaults', e);
        }

        // Fallback simulated data
        this.facilitiesData = [
            {
                name: 'Green Valley Recycling Center',
                address: '123 Eco Street, Green Valley',
                materials: ['plastic', 'glass', 'paper', 'metal'],
                distance: '0.8 miles',
                phone: '(555) 123-4567',
                hours: 'Mon-Fri: 8AM-6PM, Sat: 9AM-4PM'
            },
            {
                name: 'City Electronics Recycling',
                address: '456 Tech Avenue, Downtown',
                materials: ['electronics', 'batteries'],
                distance: '1.2 miles',
                phone: '(555) 987-6543',
                hours: 'Tue-Sat: 10AM-7PM'
            },
            {
                name: 'Hazardous Waste Facility',
                address: '789 Safety Road, Industrial District',
                materials: ['hazardous', 'batteries', 'electronics'],
                distance: '2.1 miles',
                phone: '(555) 456-7890',
                hours: 'Wed-Sun: 9AM-5PM'
            },
            {
                name: 'Community Drop-off Point',
                address: '321 Main Street, City Center',
                materials: ['plastic', 'glass', 'paper'],
                distance: '0.5 miles',
                phone: '(555) 234-5678',
                hours: '24/7 Access'
            }
        ];

        this.displayFacilities();
    }

    displayFacilities(filteredData = null) {
        const facilitiesList = document.getElementById('facilitiesList');
        const data = filteredData || this.facilitiesData;
        
        facilitiesList.innerHTML = '';

        if (data.length === 0) {
            facilitiesList.innerHTML = '<p style="text-align: center; color: #666;">No facilities found</p>';
            return;
        }

        data.forEach(facility => {
            const facilityItem = document.createElement('div');
            facilityItem.className = 'facility-item';
            
            const materialTags = facility.materials.map(material => 
                `<span class="material-tag">${material.charAt(0).toUpperCase() + material.slice(1)}</span>`
            ).join('');

            facilityItem.innerHTML = `
                <h4>${facility.name}</h4>
                <div class="facility-address">${facility.address}</div>
                <div class="facility-materials">${materialTags}</div>
                <div class="facility-distance">Distance: ${facility.distance}</div>
                <div style="margin-top: 0.5rem; color: #666; font-size: 0.9rem;">
                    📞 ${facility.phone} | 🕒 ${facility.hours}
                </div>
                <button class="facility-directions-btn" onclick="binBuddy.getDirections('${facility.address}')">
                    <i class="fas fa-directions"></i> Get Directions
                </button>
            `;
            facilitiesList.appendChild(facilityItem);
        });

        // Update map with facilities
        if (this.facilitiesMap) {
            this.facilitiesMap.clearMarkers();
            this.facilitiesMap.addFacilities(data);
            if (this.userLocation) {
                this.facilitiesMap.setUserLocation(this.userLocation.lat, this.userLocation.lng, this.userLocation.address);
            }
            this.facilitiesMap.fitBounds();
        }
    }

    async searchFacilities() {
        const searchTerm = document.getElementById('facilitySearch').value.toLowerCase();
        const materialFilter = document.getElementById('materialFilter').value;

        if (this.userLocation) {
            try {
                const params = new URLSearchParams();
                if (searchTerm) params.set('q', searchTerm);
                if (materialFilter) params.set('material', materialFilter);
                params.set('lat', this.userLocation.lat);
                params.set('lng', this.userLocation.lng);
                const res = await fetch(`${this.apiBase}/facilities/search?${params.toString()}`);
                if (res.ok) {
                    const json = await res.json();
                    const data = (json.facilities || []).map(f => ({
                        name: f.name,
                        address: f.address,
                        materials: f.materials || [],
                        distance: f.distance != null ? `${f.distance} miles` : '—',
                        phone: f.phone,
                        hours: f.hours
                    }));
                    this.displayFacilities(data);
                    return;
                }
            } catch (e) {
                console.warn('Facility search failed, falling back to client-side filter', e);
            }
        }

        // Fallback to client-side filtering
        let filtered = this.facilitiesData;
        if (searchTerm) {
            filtered = filtered.filter(facility => 
                facility.name.toLowerCase().includes(searchTerm) ||
                facility.address.toLowerCase().includes(searchTerm) ||
                facility.materials.some(material => material.toLowerCase().includes(searchTerm))
            );
        }
        if (materialFilter) {
            filtered = filtered.filter(facility => facility.materials.includes(materialFilter));
        }
        this.displayFacilities(filtered);
    }

    // Waste Reduction Tips
    loadDefaultData() {
        this.tipsData = {
            reduce: [
                {
                    title: 'Buy Only What You Need',
                    icon: 'fas fa-shopping-cart',
                    content: 'Plan your purchases and avoid impulse buying. Make shopping lists and stick to them to reduce unnecessary waste.'
                },
                {
                    title: 'Choose Reusable Products',
                    icon: 'fas fa-sync-alt',
                    content: 'Opt for reusable bags, water bottles, and containers instead of single-use items.'
                },
                {
                    title: 'Go Digital',
                    icon: 'fas fa-mobile-alt',
                    content: 'Choose electronic receipts, bills, and statements to reduce paper waste.'
                },
                {
                    title: 'Repair Instead of Replace',
                    icon: 'fas fa-tools',
                    content: 'Fix broken items when possible rather than throwing them away and buying new ones.'
                }
            ],
            reuse: [
                {
                    title: 'Creative Container Storage',
                    icon: 'fas fa-box',
                    content: 'Use glass jars, plastic containers, and boxes for organizing and storage around your home.'
                },
                {
                    title: 'Donate or Sell Items',
                    icon: 'fas fa-heart',
                    content: 'Give away clothes, furniture, and electronics that you no longer need to extend their useful life.'
                },
                {
                    title: 'Repurpose Materials',
                    icon: 'fas fa-magic',
                    content: 'Turn old t-shirts into cleaning rags, use newspapers for gift wrapping, or convert containers into planters.'
                },
                {
                    title: 'Share with Neighbors',
                    icon: 'fas fa-users',
                    content: 'Organize community sharing of tools, books, and other items that are used infrequently.'
                }
            ],
            recycle: [
                {
                    title: 'Know Your Local Rules',
                    icon: 'fas fa-book',
                    content: 'Learn what materials are accepted in your local recycling program and follow the guidelines properly.'
                },
                {
                    title: 'Clean Before Recycling',
                    icon: 'fas fa-spray-can',
                    content: 'Rinse containers and remove labels when required to ensure materials can be properly recycled.'
                },
                {
                    title: 'Separate Materials',
                    icon: 'fas fa-sort',
                    content: 'Sort recyclables by type (paper, plastic, glass, metal) according to your local collection system.'
                },
                {
                    title: 'Special Item Recycling',
                    icon: 'fas fa-battery-half',
                    content: 'Take electronics, batteries, and hazardous materials to specialized recycling facilities.'
                }
            ]
        };

        this.showTips('reduce');
    }

    showTips(category) {
        // Update active button safely without relying on event
        document.querySelectorAll('.tip-category').forEach(btn => {
            const text = btn.textContent.trim().toLowerCase();
            btn.classList.toggle('active', text === category);
        });

        // Display tips for category
        const tipsContent = document.getElementById('tipsContent');
        const tips = this.tipsData[category] || [];
        
        tipsContent.innerHTML = '';
        tips.forEach(tip => {
            const tipCard = document.createElement('div');
            tipCard.className = 'tip-card';
            tipCard.innerHTML = `
                <h4><i class="${tip.icon}"></i> ${tip.title}</h4>
                <p>${tip.content}</p>
            `;
            tipsContent.appendChild(tipCard);
        });
    }

    // Event Listeners
    setupEventListeners() {
        // Mobile menu toggle
        const hamburger = document.querySelector('.hamburger');
        const navMenu = document.querySelector('.nav-menu');
        
        if (hamburger) {
            hamburger.addEventListener('click', () => {
                navMenu.classList.toggle('active');
            });
        }

        // Smooth scrolling for navigation
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    target.scrollIntoView({
                        behavior: 'smooth',
                        block: 'start'
                    });
                }
                // Close mobile menu if open
                navMenu.classList.remove('active');
            });
        });

        // Notification settings
        document.getElementById('enableNotifications').addEventListener('change', (e) => {
            if (e.target.checked && Notification.permission !== 'granted') {
                this.requestNotificationPermission();
            }
        });

        document.getElementById('reminderTime').addEventListener('change', () => {
            this.scheduleNotifications();
        });

        // Enter key support for address input
        const addressInput = document.getElementById('userAddress');
        if (addressInput) {
            addressInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.setUserLocation();
                }
            });
        }

        // Search facilities on enter
        const facilitySearch = document.getElementById('facilitySearch');
        if (facilitySearch) {
            facilitySearch.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.searchFacilities();
                }
            });
        }
    }

    // Get directions to a facility
    getDirections(address) {
        const encodedAddress = encodeURIComponent(address);
        const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
        window.open(mapsUrl, '_blank');
    }

    updateUI() {
        this.updateLocationDisplay();
        this.displayNotifications();
        if (this.userLocation) {
            this.loadScheduleForLocation();
            this.loadNearbyFacilities();
        }
    }

    // New Methods for Enhanced Features
    initializeMap() {
        // Initialize the interactive map for facilities
        if (typeof InteractiveMap !== 'undefined') {
            this.facilitiesMap = new InteractiveMap('facilitiesMap', {
                center: this.userLocation || { lat: 40.7128, lng: -74.0060 },
                zoom: 12
            });
        }
    }

    addModernFeatures() {
        this.addSmoothScrolling();
        this.addLoadingStates();
        this.addPickupRequestFeature();
        this.addDataExportFeature();
    }

    addSmoothScrolling() {
        // Enhanced smooth scrolling with offset for fixed header
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', function (e) {
                e.preventDefault();
                const target = document.querySelector(this.getAttribute('href'));
                if (target) {
                    const headerOffset = 80;
                    const elementPosition = target.getBoundingClientRect().top;
                    const offsetPosition = elementPosition + window.pageYOffset - headerOffset;

                    window.scrollTo({
                        top: offsetPosition,
                        behavior: 'smooth'
                    });
                }
            });
        });
    }

    addLoadingStates() {
        // Add loading states to buttons and forms
        const buttons = document.querySelectorAll('button');
        buttons.forEach(button => {
            const originalText = button.innerHTML;
            button.addEventListener('click', function() {
                if (!this.disabled) {
                    this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...';
                    this.disabled = true;
                    setTimeout(() => {
                        this.innerHTML = originalText;
                        this.disabled = false;
                    }, 2000);
                }
            });
        });
    }

    addPickupRequestFeature() {
        // Add pickup request functionality
        const pickupSection = document.createElement('section');
        pickupSection.id = 'pickup';
        pickupSection.className = 'section';
        pickupSection.innerHTML = `
            <div class="container">
                <h2><i class="fas fa-truck"></i> Request Pickup</h2>
                <div class="pickup-container">
                    <div class="pickup-form">
                        <h3>Schedule a Special Pickup</h3>
                        <form id="pickupForm">
                            <div class="form-group">
                                <label for="wasteType">Waste Type:</label>
                                <select id="wasteType" required>
                                    <option value="">Select waste type</option>
                                    <option value="bulk">Bulk Items</option>
                                    <option value="electronics">Electronics</option>
                                    <option value="hazardous">Hazardous Waste</option>
                                    <option value="construction">Construction Debris</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="pickupDate">Preferred Date:</label>
                                <input type="date" id="pickupDate" required min="${new Date().toISOString().split('T')[0]}">
                            </div>
                            <div class="form-group">
                                <label for="wasteDescription">Description:</label>
                                <textarea id="wasteDescription" placeholder="Describe the items for pickup..." rows="3"></textarea>
                            </div>
                            <div class="form-group">
                                <label for="wastePhoto">Upload Photo (Optional):</label>
                                <input type="file" id="wastePhoto" accept="image/*">
                                <div id="photoPreview" class="photo-preview"></div>
                            </div>
                            <button type="submit" class="pickup-submit-btn">
                                <i class="fas fa-calendar-plus"></i> Schedule Pickup
                            </button>
                        </form>
                    </div>
                    <div class="pickup-requests">
                        <h3>Your Pickup Requests</h3>
                        <div id="pickupRequestsList">
                            <p style="text-align: center; color: #666;">No pickup requests yet</p>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // Insert before notifications section
        const notificationsSection = document.getElementById('notifications');
        notificationsSection.parentNode.insertBefore(pickupSection, notificationsSection);

        // Add to navigation
        const navMenu = document.querySelector('.nav-menu');
        const pickupNavItem = document.createElement('li');
        pickupNavItem.innerHTML = '<a href="#pickup">Pickup Requests</a>';
        navMenu.insertBefore(pickupNavItem, navMenu.children[4]);

        this.setupPickupForm();
    }

    setupPickupForm() {
        const form = document.getElementById('pickupForm');
        const photoInput = document.getElementById('wastePhoto');
        const photoPreview = document.getElementById('photoPreview');

        photoInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    photoPreview.innerHTML = `<img src="${e.target.result}" alt="Waste photo" style="max-width: 200px; border-radius: 8px;">`;
                };
                reader.readAsDataURL(file);
            }
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.submitPickupRequest();
        });
    }

    submitPickupRequest() {
        const wasteType = document.getElementById('wasteType').value;
        const pickupDate = document.getElementById('pickupDate').value;
        const description = document.getElementById('wasteDescription').value;
        const photo = document.getElementById('wastePhoto').files[0];

        if (!this.userLocation) {
            alert('Please set your location first!');
            return;
        }

        const request = {
            id: Date.now(),
            wasteType,
            pickupDate,
            description,
            location: this.userLocation.address,
            status: 'pending',
            requestDate: new Date().toLocaleDateString(),
            photo: photo ? URL.createObjectURL(photo) : null
        };

        this.pickupRequests.unshift(request);
        this.saveData();
        this.displayPickupRequests();
        this.addNotification('Pickup Request Submitted', `Your ${wasteType} pickup request for ${pickupDate} has been submitted.`);
        
        // Reset form
        document.getElementById('pickupForm').reset();
        document.getElementById('photoPreview').innerHTML = '';
    }

    displayPickupRequests() {
        const requestsList = document.getElementById('pickupRequestsList');
        
        if (this.pickupRequests.length === 0) {
            requestsList.innerHTML = '<p style="text-align: center; color: #666;">No pickup requests yet</p>';
            return;
        }

        requestsList.innerHTML = '';
        this.pickupRequests.forEach(request => {
            const requestItem = document.createElement('div');
            requestItem.className = 'pickup-request-item';
            
            const statusColor = request.status === 'pending' ? '#ff9800' : 
                               request.status === 'confirmed' ? '#4caf50' : '#f44336';

            requestItem.innerHTML = `
                <div class="request-header">
                    <h4>${request.wasteType.charAt(0).toUpperCase() + request.wasteType.slice(1)}</h4>
                    <span class="status-badge" style="background: ${statusColor};">${request.status.toUpperCase()}</span>
                </div>
                <div class="request-details">
                    <p><strong>Pickup Date:</strong> ${request.pickupDate}</p>
                    <p><strong>Location:</strong> ${request.location}</p>
                    <p><strong>Description:</strong> ${request.description}</p>
                    <p><strong>Requested:</strong> ${request.requestDate}</p>
                    ${request.photo ? `<img src="${request.photo}" alt="Waste photo" style="max-width: 150px; border-radius: 8px; margin-top: 8px;">` : ''}
                </div>
            `;
            requestsList.appendChild(requestItem);
        });
    }

    addDataExportFeature() {
        // Add export functionality
        const exportBtn = document.createElement('button');
        exportBtn.innerHTML = '<i class="fas fa-download"></i> Export Data';
        exportBtn.className = 'export-btn';
        exportBtn.style.cssText = `
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #4a7c59;
            color: white;
            border: none;
            padding: 12px 16px;
            border-radius: 25px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            transition: all 0.3s;
        `;

        exportBtn.addEventListener('click', () => this.exportUserData());
        exportBtn.addEventListener('mouseenter', () => {
            exportBtn.style.transform = 'translateY(-2px)';
            exportBtn.style.boxShadow = '0 6px 16px rgba(0,0,0,0.2)';
        });
        exportBtn.addEventListener('mouseleave', () => {
            exportBtn.style.transform = 'translateY(0)';
            exportBtn.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
        });

        document.body.appendChild(exportBtn);
    }

    exportUserData() {
        const data = {
            userId: this.userId,
            userLocation: this.userLocation,
            notifications: this.notifications,
            pickupRequests: this.pickupRequests,
            scheduleData: this.scheduleData,
            exportDate: new Date().toISOString()
        };

        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `binbuddy-data-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.addNotification('Data Exported', 'Your BinBuddy data has been exported successfully.');
    }

    getDirections(address) {
        const encodedAddress = encodeURIComponent(address);
        const url = `https://www.google.com/maps/dir/?api=1&destination=${encodedAddress}`;
        window.open(url, '_blank');
    }

    // Override saveData to include pickup requests
    saveData() {
        const data = {
            userLocation: this.userLocation,
            notifications: this.notifications,
            pickupRequests: this.pickupRequests || []
        };
        localStorage.setItem('binbuddyData', JSON.stringify(data));
    }

    // Override loadStoredData to include pickup requests
    loadStoredData() {
        const stored = localStorage.getItem('binbuddyData');
        if (stored) {
            const data = JSON.parse(stored);
            this.userLocation = data.userLocation || null;
            this.notifications = data.notifications || [];
            this.pickupRequests = data.pickupRequests || [];
        }
    }
}

// Global functions for HTML onclick events
function setUserLocation() {
    binBuddy.setUserLocation();
}

function requestNotificationPermission() {
    binBuddy.requestNotificationPermission();
}

function searchFacilities() {
    binBuddy.searchFacilities();
}

function showTips(category) {
    binBuddy.showTips(category);
}

// Initialize the application
const binBuddy = new BinBuddy();

// Register Service Worker for offline functionality
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('Service Worker registered successfully:', registration.scope);
                
                // Check for updates
                registration.addEventListener('updatefound', () => {
                    const newWorker = registration.installing;
                    newWorker.addEventListener('statechange', () => {
                        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                            // New version available
                            binBuddy.addNotification(
                                'App Update Available',
                                'A new version of BinBuddy is available. Refresh to update.'
                            );
                        }
                    });
                });
            })
            .catch((error) => {
                console.log('Service Worker registration failed:', error);
            });
    });
}

// Add PWA install prompt
let deferredPrompt;
window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent Chrome 67 and earlier from automatically showing the prompt
    e.preventDefault();
    // Stash the event so it can be triggered later
    deferredPrompt = e;
    
    // Show install button
    showInstallPromotion();
});

function showInstallPromotion() {
    const installBtn = document.createElement('button');
    installBtn.innerHTML = '<i class="fas fa-download"></i> Install App';
    installBtn.className = 'install-btn';
    installBtn.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: var(--primary-color);
        color: white;
        border: none;
        padding: 12px 16px;
        border-radius: 25px;
        cursor: pointer;
        box-shadow: var(--box-shadow);
        z-index: 1001;
        transition: var(--transition);
    `;
    
    installBtn.addEventListener('click', async () => {
        if (deferredPrompt) {
            deferredPrompt.prompt();
            const { outcome } = await deferredPrompt.userChoice;
            
            if (outcome === 'accepted') {
                binBuddy.addNotification('App Installed', 'BinBuddy has been installed successfully!');
            }
            
            deferredPrompt = null;
            installBtn.remove();
        }
    });
    
    document.body.appendChild(installBtn);
    
    // Auto-hide after 10 seconds
    setTimeout(() => {
        if (installBtn.parentNode) {
            installBtn.remove();
        }
    }, 10000);
}

// Service Worker for offline functionality (optional enhancement)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then(registration => {
                console.log('SW registered: ', registration);
            })
            .catch(registrationError => {
                console.log('SW registration failed: ', registrationError);
            });
    });
}