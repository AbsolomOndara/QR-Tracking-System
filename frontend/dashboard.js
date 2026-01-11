class AnalyticsDashboard {
    constructor() {
        this.apiBaseUrl = 'http://localhost:3000/api/analytics';
        this.charts = {};
        this.currentTimeRange = 30;
        this.initializeDashboard();
    }

    async fetchData(endpoint) {
        try {
            const response = await fetch(`${this.apiBaseUrl}/${endpoint}`);
            if (!response.ok) throw new Error('Network response was not ok');
            return await response.json();
        } catch (error) {
            console.error('Error fetching data:', error);
            return null;
        }
    }

    updateStats(data) {
        if (!data) return;
        
        // Update stat cards
        document.getElementById('totalScans').textContent = data.totalScans.toLocaleString();
        document.getElementById('pageViews').textContent = data.pageViews.toLocaleString();
        document.getElementById('totalDownloads').textContent = data.downloads.toLocaleString();
        document.getElementById('conversionRate').textContent = data.conversionRate;
        document.getElementById('uniqueVisitors').textContent = data.uniqueVisitors?.toLocaleString() || '0';
        
        // Update funnel
        document.getElementById('countScan').textContent = data.totalScans;
        document.getElementById('countView').textContent = data.pageViews;
        document.getElementById('countDownload').textContent = data.downloads;
        
        // Calculate funnel percentages
        const scanToView = data.totalScans > 0 ? (data.pageViews / data.totalScans * 100) : 0;
        const viewToDownload = data.pageViews > 0 ? (data.downloads / data.pageViews * 100) : 0;
        
        document.getElementById('funnelView').style.width = `${scanToView}%`;
        document.getElementById('funnelDownload').style.width = `${viewToDownload}%`;
    }

    createTimelineChart(timelineData) {
        const ctx = document.getElementById('timelineChart').getContext('2d');
        
        // Process timeline data
        const dates = [...new Set(timelineData.map(item => item._id.date))].sort();
        
        const scanData = new Array(dates.length).fill(0);
        const viewData = new Array(dates.length).fill(0);
        const downloadData = new Array(dates.length).fill(0);
        
        timelineData.forEach(item => {
            const dateIndex = dates.indexOf(item._id.date);
            if (dateIndex !== -1) {
                switch(item._id.eventType) {
                    case 'scan': scanData[dateIndex] = item.count; break;
                    case 'page_view': viewData[dateIndex] = item.count; break;
                    case 'download': downloadData[dateIndex] = item.count; break;
                }
            }
        });
        
        if (this.charts.timeline) {
            this.charts.timeline.destroy();
        }
        
        this.charts.timeline = new Chart(ctx, {
            type: 'line',
            data: {
                labels: dates,
                datasets: [
                    {
                        label: 'Scans',
                        data: scanData,
                        borderColor: '#0f3460',
                        backgroundColor: 'rgba(15, 52, 96, 0.1)',
                        borderWidth: 3,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Views',
                        data: viewData,
                        borderColor: '#4CAF50',
                        backgroundColor: 'rgba(76, 175, 80, 0.1)',
                        borderWidth: 3,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Downloads',
                        data: downloadData,
                        borderColor: '#FF9800',
                        backgroundColor: 'rgba(255, 152, 0, 0.1)',
                        borderWidth: 3,
                        tension: 0.3,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            precision: 0
                        },
                        grid: {
                            color: 'rgba(0, 0, 0, 0.05)'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    createDistributionChart(summaryData) {
        const ctx = document.getElementById('distributionChart').getContext('2d');
        
        const data = [
            summaryData.totalScans || 0,
            summaryData.pageViews || 0,
            summaryData.downloads || 0
        ];
        
        if (this.charts.distribution) {
            this.charts.distribution.destroy();
        }
        
        this.charts.distribution = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['QR Scans', 'Page Views', 'Downloads'],
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#0f3460',
                        '#4CAF50',
                        '#FF9800'
                    ],
                    borderWidth: 2,
                    borderColor: '#ffffff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    async updateRecentActivity() {
        const data = await this.fetchData('recent');
        if (!data) return;
        
        const tbody = document.querySelector('#recentActivity tbody');
        tbody.innerHTML = '';
        
        data.forEach(event => {
            const row = document.createElement('tr');
            
            // Format time
            const time = new Date(event.timestamp).toLocaleTimeString([], { 
                hour: '2-digit', 
                minute: '2-digit' 
            });
            
            // Get device info from userAgent
            let device = 'Desktop';
            const ua = event.userAgent || '';
            if (/mobile/i.test(ua)) device = 'Mobile';
            if (/tablet/i.test(ua)) device = 'Tablet';
            
            // Event icon
            let eventIcon = 'fa-qrcode';
            let eventText = 'QR Scan';
            let eventColor = '#0f3460';
            
            switch(event.eventType) {
                case 'page_view':
                    eventIcon = 'fa-eye';
                    eventText = 'Page View';
                    eventColor = '#4CAF50';
                    break;
                case 'download':
                    eventIcon = 'fa-download';
                    eventText = 'Download';
                    eventColor = '#FF9800';
                    break;
            }
            
            row.innerHTML = `
                <td><strong>${time}</strong></td>
                <td>
                    <span style="color: ${eventColor}; display: flex; align-items: center; gap: 8px;">
                        <i class="fas ${eventIcon}"></i> ${eventText}
                    </span>
                </td>
                <td>${device}</td>
                <td><code style="background: #f0f0f0; padding: 2px 6px; border-radius: 4px; font-size: 0.85rem;">${event.sessionId?.substring(0, 8) || 'N/A'}</code></td>
            `;
            
            tbody.appendChild(row);
        });
    }

    updateDeviceStats() {
        // In a real app, you would fetch device data from your API
        // For now, we'll use mock data
        const mockDeviceData = {
            desktop: 65,
            mobile: 30,
            tablet: 5
        };
        
        document.getElementById('desktopPercent').textContent = `${mockDeviceData.desktop}%`;
        document.getElementById('mobilePercent').textContent = `${mockDeviceData.mobile}%`;
        document.getElementById('tabletPercent').textContent = `${mockDeviceData.tablet}%`;
    }

    async refreshAllData() {
        // Show loading state
        document.getElementById('statusIndicator').style.color = '#FF9800';
        document.getElementById('statusText').textContent = 'Updating...';
        
        try {
            const [summary, timeline] = await Promise.all([
                this.fetchData('summary'),
                this.fetchData('timeline')
            ]);
            
            if (summary && timeline) {
                this.updateStats(summary);
                this.createTimelineChart(timeline);
                this.createDistributionChart(summary);
                await this.updateRecentActivity();
                this.updateDeviceStats();
                
                // Update status
                document.getElementById('statusIndicator').style.color = '#4CAF50';
                document.getElementById('statusText').textContent = 'Connected';
                document.getElementById('statusText').innerHTML += ` <small>(${new Date().toLocaleTimeString()})</small>`;
            }
        } catch (error) {
            console.error('Error refreshing data:', error);
            document.getElementById('statusIndicator').style.color = '#F44336';
            document.getElementById('statusText').textContent = 'Connection Error';
        }
    }

    setupEventListeners() {
        // Refresh button
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshAllData();
        });
        
        // Time range selector
        document.getElementById('timeRange').addEventListener('change', (e) => {
            this.currentTimeRange = parseInt(e.target.value);
            this.refreshAllData();
        });
        
        // QR Generator modal
        const modal = document.getElementById('qrModal');
        const generateBtn = document.getElementById('generateQR');
        const closeBtns = document.querySelectorAll('.close-modal');
        
        generateBtn.addEventListener('click', () => {
            modal.classList.add('show');
        });
        
        closeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                modal.classList.remove('show');
            });
        });
        
        // Close modal on outside click
        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.classList.remove('show');
            }
        });
        
        // Generate QR code
        document.getElementById('generateBtn').addEventListener('click', () => {
            this.generateQRCode();
        });
        
        // Auto-refresh every 30 seconds
        setInterval(() => {
            this.refreshAllData();
        }, 30000);
    }

    generateQRCode() {
        const url = document.getElementById('qrUrl').value;
        const campaign = document.getElementById('campaignName').value;
        const color = document.getElementById('qrColor').value;
        
        if (!url) {
            alert('Please enter a URL');
            return;
        }
        
        // In a real implementation, you would:
        // 1. Generate a QR code with tracking parameters
        // 2. Save the campaign to your database
        // 3. Display the QR code
        
        const qrDisplay = document.getElementById('qrCodeDisplay');
        qrDisplay.innerHTML = `
            <div style="text-align: center;">
                <div style="width: 180px; height: 180px; background: #f0f0f0; margin: 0 auto 10px; 
                     display: flex; align-items: center; justify-content: center; border-radius: 8px;">
                    <div style="font-size: 4rem; color: ${color};">QR</div>
                </div>
                <p style="margin: 0; font-weight: bold;">${campaign || 'Untitled Campaign'}</p>
                <p style="margin: 5px 0 0; font-size: 0.8rem; opacity: 0.7;">Tracking enabled</p>
            </div>
        `;
        
        alert(`QR code for "${campaign || 'Untitled Campaign'}" would be generated here.\n\nIn production, you would integrate with a QR generation API.`);
    }

    async initializeDashboard() {
        // Set initial status
        document.getElementById('statusIndicator').style.color = '#FF9800';
        document.getElementById('statusText').textContent = 'Connecting...';
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Load initial data
        await this.refreshAllData();
        
        console.log('Analytics Dashboard initialized');
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.analyticsDashboard = new AnalyticsDashboard();
});