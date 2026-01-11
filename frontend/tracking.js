class QRTracker {
    constructor() {
        this.apiUrl = 'http://localhost:3000/api/track';
        this.sessionId = this.getOrCreateSessionId();
        this.initialized = false;
    }

    getOrCreateSessionId() {
        let sessionId = localStorage.getItem('qr_session_id');
        
        if (!sessionId) {
            sessionId = 'qr_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('qr_session_id', sessionId);
        }
        
        // Display session ID in footer
        document.addEventListener('DOMContentLoaded', () => {
            const sessionElement = document.getElementById('qrSessionId');
            if (sessionElement) {
                sessionElement.textContent = sessionId.substring(0, 12) + '...';
            }
        });
        
        return sessionId;
    }

    async trackEvent(eventType, additionalData = {}) {
        const data = {
            eventType,
            sessionId: this.sessionId,
            screenResolution: `${window.screen.width}x${window.screen.height}`,
            ...additionalData
        };

        try {
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });

            if (!response.ok) {
                console.warn('Failed to track event:', eventType);
            }
        } catch (error) {
            console.error('Tracking error:', error);
        }
    }

    setupDownloadTracking() {
        const downloadLinks = document.querySelectorAll('a[href$=".doc"], a[href$=".docx"]');
        
        downloadLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                // Track download before navigating
                this.trackEvent('download', {
                    fileName: link.href.split('/').pop(),
                    linkText: link.textContent.trim()
                });
                
                // Small delay to ensure tracking request is sent
                setTimeout(() => {
                    // Allow default download behavior
                }, 100);
            });
        });
    }

    detectReturningVisitor() {
        const lastVisit = localStorage.getItem('last_visit');
        const now = Date.now();
        
        if (lastVisit) {
            const hoursSinceLastVisit = (now - parseInt(lastVisit)) / (1000 * 60 * 60);
            if (hoursSinceLastVisit < 24) {
                return true;
            }
        }
        
        localStorage.setItem('last_visit', now.toString());
        return false;
    }

    async init() {
        if (this.initialized) return;
        
        // Check if this is a QR scan (URL might have tracking params)
        const urlParams = new URLSearchParams(window.location.search);
        const isQRScan = urlParams.has('qr') || urlParams.has('utm_source') || 
                         document.referrer.includes('qr') || !document.referrer;
        
        // Track initial events
        if (isQRScan) {
            await this.trackEvent('scan');
        }
        
        // Track page view
        await this.trackEvent('page_view', {
            isReturningVisitor: this.detectReturningVisitor(),
            url: window.location.href,
            referrer: document.referrer || 'direct'
        });
        
        // Setup download tracking
        this.setupDownloadTracking();
        
        // Track page visibility changes
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                this.trackEvent('page_view', { subEvent: 'tab_return' });
            }
        });
        
        // Track time spent on page
        let pageLoadTime = Date.now();
        window.addEventListener('beforeunload', () => {
            const timeSpent = Date.now() - pageLoadTime;
            this.trackEvent('page_exit', {
                timeSpentSeconds: Math.round(timeSpent / 1000)
            });
        });
        
        this.initialized = true;
        console.log('QR Tracking initialized');
    }
}

// Initialize tracker when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.qrTracker = new QRTracker();
    window.qrTracker.init();
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = QRTracker;
}