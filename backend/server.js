const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('../public'));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/qr_tracking', {
    useNewUrlParser: true,
    useUnifiedTopology: true
});

// Mongoose Schemas
const scanSchema = new mongoose.Schema({
    eventType: { 
        type: String, 
        enum: ['scan', 'page_view', 'download'], 
        required: true 
    },
    userAgent: String,
    ipAddress: String,
    referrer: String,
    screenResolution: String,
    language: String,
    timestamp: { type: Date, default: Date.now },
    sessionId: String,
    documentDownloaded: { type: Boolean, default: false }
});

const Scan = mongoose.model('Scan', scanSchema);

// Tracking endpoint
app.post('/api/track', async (req, res) => {
    try {
        const { eventType, sessionId } = req.body;
        
        // Get client info
        const clientInfo = {
            userAgent: req.headers['user-agent'],
            ipAddress: req.headers['x-forwarded-for'] || req.connection.remoteAddress,
            referrer: req.headers.referer || '',
            screenResolution: req.body.screenResolution || '',
            language: req.headers['accept-language'] || '',
            eventType,
            sessionId,
            documentDownloaded: eventType === 'download'
        };

        const scan = new Scan(clientInfo);
        await scan.save();

        res.status(200).json({ 
            success: true, 
            message: 'Event tracked successfully',
            sessionId: sessionId || scan.sessionId 
        });
    } catch (error) {
        console.error('Tracking error:', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

// Analytics endpoints
app.get('/api/analytics/summary', async (req, res) => {
    try {
        const [totalScans, pageViews, downloads, todayStats, uniqueVisitors] = await Promise.all([
            Scan.countDocuments({ eventType: 'scan' }),
            Scan.countDocuments({ eventType: 'page_view' }),
            Scan.countDocuments({ eventType: 'download' }),
            Scan.countDocuments({ 
                timestamp: { $gte: new Date(new Date().setHours(0,0,0,0)) } 
            }),
            Scan.distinct('sessionId')
        ]);

        // Calculate conversion rate
        const conversionRate = pageViews > 0 ? (downloads / pageViews * 100).toFixed(1) : 0;

        res.json({
            totalScans,
            pageViews,
            downloads,
            conversionRate: `${conversionRate}%`,
            uniqueVisitors: uniqueVisitors.length,
            todayVisitors: todayStats
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/analytics/timeline', async (req, res) => {
    try {
        const last7Days = await Scan.aggregate([
            {
                $match: {
                    timestamp: { 
                        $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) 
                    }
                }
            },
            {
                $group: {
                    _id: { 
                        date: { $dateToString: { format: "%Y-%m-%d", date: "$timestamp" } },
                        eventType: "$eventType"
                    },
                    count: { $sum: 1 }
                }
            },
            { $sort: { "_id.date": 1 } }
        ]);

        res.json(last7Days);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.get('/api/analytics/recent', async (req, res) => {
    try {
        const recentEvents = await Scan.find()
            .sort({ timestamp: -1 })
            .limit(20)
            .select('eventType timestamp userAgent -_id');

        res.json(recentEvents);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Serve landing page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Serve dashboard
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/dashboard.html'));
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});