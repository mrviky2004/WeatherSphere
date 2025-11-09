// Enhanced Weather App with Location Services
class WeatherApp {
    constructor() {
        this.API_KEY = '50413cdd04d24d99b3a143640250211';
        this.currentUnit = 'celsius';
        this.currentTheme = 'light';
        this.currentLocation = null;
        this.forecastPage = 0;
        this.lastCity = 'London';
        this.images = {
            day: 'https://images.unsplash.com/photo-1504608524841-42fe6f032b4b?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80',
            night: 'https://images.unsplash.com/photo-1532978379173-523e16f70a6f?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80',
            cloudy: 'https://images.unsplash.com/photo-1534088568595-a066f410bcda?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80',
            rainy: 'https://images.unsplash.com/photo-1519692933481-e162a57d6721?ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D&auto=format&fit=crop&w=1000&q=80'
        };
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadTheme();
        this.setupServiceWorker();
        this.detectLocation();
    }

    bindEvents() {
        // Search form
        const searchForm = document.getElementById('searchForm');
        if (searchForm) {
            searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const city = document.getElementById('searchInput').value.trim();
                if (city) {
                    this.loadWeatherData(city);
                }
            });
        }

        // Suggestion buttons
        document.querySelectorAll('.suggestion-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const city = btn.getAttribute('data-city');
                const searchInput = document.getElementById('searchInput');
                if (searchInput) searchInput.value = city;
                this.loadWeatherData(city);
            });
        });

        // Location button
        const locationBtn = document.getElementById('locationBtn');
        if (locationBtn) {
            locationBtn.addEventListener('click', () => {
                this.detectLocation();
            });
        }

        // Theme toggle
        const themeBtn = document.getElementById('themeBtn');
        if (themeBtn) {
            themeBtn.addEventListener('click', () => {
                this.toggleTheme();
            });
        }

        // Retry button
        const retryBtn = document.getElementById('retryBtn');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => {
                this.retryLastRequest();
            });
        }

        // Forecast navigation
        const prevForecast = document.getElementById('prevForecast');
        const nextForecast = document.getElementById('nextForecast');
        
        if (prevForecast) {
            prevForecast.addEventListener('click', () => {
                this.navigateForecast(-1);
            });
        }
        
        if (nextForecast) {
            nextForecast.addEventListener('click', () => {
                this.navigateForecast(1);
            });
        }

        // Temperature unit toggle
        document.querySelectorAll('.unit').forEach(unit => {
            unit.addEventListener('click', (e) => {
                const newUnit = e.target.textContent.toLowerCase();
                this.switchUnit(newUnit);
            });
        });
    }

    async detectLocation() {
        this.showLoading();
        
        if (!navigator.geolocation) {
            this.showError('Geolocation is not supported by your browser');
            this.loadWeatherData('London');
            return;
        }

        try {
            const position = await new Promise((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(resolve, reject, {
                    enableHighAccuracy: true,
                    timeout: 10000,
                    maximumAge: 60000
                });
            });

            const { latitude, longitude } = position.coords;
            this.currentLocation = { lat: latitude, lon: longitude };
            
            const locationData = await this.reverseGeocode(latitude, longitude);
            this.loadWeatherData(locationData);
            
        } catch (error) {
            console.warn('Location detection failed:', error);
            this.showError('Unable to detect your location. Using default city.');
            this.loadWeatherData('London');
        }
    }

    async reverseGeocode(lat, lon) {
        try {
            const url = `https://api.weatherapi.com/v1/current.json?key=${this.API_KEY}&q=${lat},${lon}`;
            const response = await fetch(url);
            if (!response.ok) throw new Error('Reverse geocoding failed');
            const data = await response.json();
            return data.location.name;
        } catch (error) {
            return 'London'; // Fallback to London
        }
    }

    async loadWeatherData(location) {
        this.showLoading();
        this.hideError();
        this.hideWeatherContent();
        this.lastCity = location;

        try {
            const [currentData, forecastData] = await Promise.all([
                this.fetchCurrentWeather(location),
                this.fetchForecast(location)
            ]);

            this.displayWeatherData(currentData, forecastData);
            this.updateBackground(currentData);
            this.showWeatherContent();
            this.updateLastUpdated();
            
        } catch (error) {
            this.showError(error.message);
        } finally {
            this.hideLoading();
        }
    }

    async fetchCurrentWeather(location) {
        const url = `https://api.weatherapi.com/v1/current.json?key=${this.API_KEY}&q=${location}&aqi=yes`;
        
        const response = await fetch(url);
        if (!response.ok) {
            if (response.status === 400) {
                throw new Error('Location not found. Please check the spelling and try again.');
            } else {
                throw new Error('Failed to fetch weather data. Please check your connection.');
            }
        }
        
        return await response.json();
    }

    async fetchForecast(location) {
        const url = `https://api.weatherapi.com/v1/forecast.json?key=${this.API_KEY}&q=${location}&days=5&aqi=yes`;
        
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error('Failed to fetch forecast data.');
        }
        
        return await response.json();
    }

    displayWeatherData(currentData, forecastData) {
        this.updateCurrentWeather(currentData);
        this.updateForecast(forecastData);
        this.updateAdditionalInfo(forecastData);
        this.updateAirQuality(currentData);
    }

    updateCurrentWeather(data) {
        // Safely update location name
        const locationNameElement = document.getElementById('locationName');
        if (locationNameElement) {
            locationNameElement.innerHTML = `
                <i class="fas fa-location-dot"></i>
                <span>${data.location.name}, ${data.location.country}</span>
            `;
        }

        // Safely update date
        const currentDateElement = document.getElementById('currentDate');
        if (currentDateElement) {
            currentDateElement.textContent = this.formatDate(new Date());
        }

        // Safely update temperature and condition
        const temp = this.currentUnit === 'celsius' ? data.current.temp_c : data.current.temp_f;
        const currentTempElement = document.getElementById('currentTemp');
        if (currentTempElement) {
            currentTempElement.textContent = `${Math.round(temp)}°`;
        }

        const weatherIconElement = document.getElementById('weatherIcon');
        if (weatherIconElement) {
            weatherIconElement.src = data.current.condition.icon;
            weatherIconElement.alt = data.current.condition.text;
        }

        const weatherDescElement = document.getElementById('weatherDesc');
        if (weatherDescElement) {
            weatherDescElement.textContent = data.current.condition.text;
        }

        // Safely update feels like
        const feelsLike = this.currentUnit === 'celsius' ? data.current.feelslike_c : data.current.feelslike_f;
        const feelsLikeElement = document.getElementById('feelsLike');
        if (feelsLikeElement) {
            feelsLikeElement.textContent = `${Math.round(feelsLike)}°`;
        }

        // Safely update weather stats
        this.updateElementText('humidity', `${data.current.humidity}%`);
        this.updateElementText('windSpeed', `${Math.round(data.current.wind_kph)} km/h`);
        this.updateElementText('pressure', `${data.current.pressure_mb} hPa`);
        this.updateElementText('visibility', `${data.current.vis_km} km`);
    }

    updateElementText(elementId, text) {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = text;
        }
    }

    updateForecast(data) {
        const forecastContainer = document.getElementById('forecastCards');
        if (!forecastContainer) return;

        forecastContainer.innerHTML = '';

        data.forecast.forecastday.forEach((day, index) => {
            const forecastCard = this.createForecastCard(day, index);
            forecastContainer.appendChild(forecastCard);
        });

        this.updateForecastNavigation();
    }

    createForecastCard(dayData, index) {
        const card = document.createElement('div');
        card.className = 'forecast-card fade-in';
        card.style.animationDelay = `${index * 0.1}s`;

        const date = new Date(dayData.date);
        const dayName = this.getDayName(date);

        const maxTemp = this.currentUnit === 'celsius' ? dayData.day.maxtemp_c : dayData.day.maxtemp_f;
        const minTemp = this.currentUnit === 'celsius' ? dayData.day.mintemp_c : dayData.day.mintemp_f;

        card.innerHTML = `
            <div class="forecast-date">${dayName}</div>
            <img src="${dayData.day.condition.icon}" alt="${dayData.day.condition.text}" class="forecast-icon">
            <div class="forecast-temp">
                ${Math.round(maxTemp)}° / ${Math.round(minTemp)}°
            </div>
            <div class="forecast-desc">${dayData.day.condition.text}</div>
        `;

        return card;
    }

    updateAdditionalInfo(data) {
        if (!data.forecast || !data.forecast.forecastday[0]) return;

        const astro = data.forecast.forecastday[0].astro;
        
        this.updateElementText('sunriseTime', astro.sunrise || '--:-- AM');
        this.updateElementText('sunsetTime', astro.sunset || '--:-- PM');
        this.updateElementText('uvIndex', data.current.uv || '--');
        this.updateElementText('moonPhase', astro.moon_phase || '--');
    }

    updateAirQuality(data) {
        const airQualityCard = document.querySelector('.air-quality-card');
        if (!airQualityCard) return;

        if (!data.current.air_quality) {
            airQualityCard.style.display = 'none';
            return;
        }

        airQualityCard.style.display = 'block';
        const aqi = this.calculateAQI(data.current.air_quality);
        const aqiInfo = this.getAQIInfo(aqi);

        this.updateElementText('aqiValue', aqi);
        
        const aqiLevelElement = document.getElementById('aqiLevel');
        if (aqiLevelElement) {
            aqiLevelElement.textContent = aqiInfo.level;
            aqiLevelElement.className = `aqi-level ${aqiInfo.class}`;
        }
        
        // Update AQI indicator position
        const indicator = document.getElementById('aqiIndicator');
        if (indicator) {
            const position = Math.min((aqi / 300) * 100, 100);
            indicator.style.left = `${position}%`;
        }
    }

    calculateAQI(airQuality) {
        if (!airQuality) return 0;

        const pollutants = [
            airQuality.pm2_5, airQuality.pm10, airQuality.no2, 
            airQuality.o3, airQuality.so2, airQuality.co
        ].filter(val => val !== undefined && val !== null);

        if (pollutants.length === 0) return 0;

        const maxPollutant = Math.max(...pollutants);
        return Math.min(Math.round(maxPollutant * 10), 300);
    }

    getAQIInfo(aqi) {
        if (aqi <= 50) return { level: "Good", class: "good" };
        if (aqi <= 100) return { level: "Moderate", class: "moderate" };
        if (aqi <= 150) return { level: "Poor", class: "poor" };
        return { level: "Unhealthy", class: "unhealthy" };
    }

    updateBackground(data) {
        const background = document.getElementById('backgroundImage');
        if (!background) return;

        const condition = data.current.condition.text.toLowerCase();
        const isDay = data.current.is_day;

        let backgroundImage;
        
        if (condition.includes('rain') || condition.includes('drizzle')) {
            backgroundImage = this.images.rainy;
        } else if (condition.includes('cloud') || condition.includes('overcast')) {
            backgroundImage = this.images.cloudy;
        } else {
            backgroundImage = isDay ? this.images.day : this.images.night;
        }

        // Smooth background transition
        background.style.opacity = '0';
        setTimeout(() => {
            background.src = backgroundImage;
            background.style.opacity = '1';
        }, 300);
    }

    switchUnit(unit) {
        this.currentUnit = unit;
        
        // Update active unit display
        document.querySelectorAll('.unit').forEach(u => {
            u.classList.toggle('active', u.textContent.toLowerCase() === unit);
        });

        // Reload current data with new unit
        this.loadWeatherData(this.lastCity);
    }

    navigateForecast(direction) {
        // This would handle pagination for extended forecasts
        console.log('Forecast navigation:', direction);
    }

    updateForecastNavigation() {
        // Enable/disable navigation buttons based on current page
        const prevBtn = document.getElementById('prevForecast');
        const nextBtn = document.getElementById('nextForecast');
        
        if (prevBtn) prevBtn.disabled = this.forecastPage === 0;
        if (nextBtn) nextBtn.disabled = this.forecastPage >= 2;
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        this.saveTheme();
        this.updateThemeIcon();
    }

    updateThemeIcon() {
        const icon = document.querySelector('#themeBtn i');
        if (icon) {
            icon.className = this.currentTheme === 'light' ? 'fas fa-moon' : 'fas fa-sun';
        }
    }

    saveTheme() {
        localStorage.setItem('weatherAppTheme', this.currentTheme);
    }

    loadTheme() {
        const savedTheme = localStorage.getItem('weatherAppTheme') || 'light';
        this.currentTheme = savedTheme;
        document.documentElement.setAttribute('data-theme', this.currentTheme);
        this.updateThemeIcon();
    }

    updateLastUpdated() {
        const now = new Date();
        const lastUpdatedElement = document.getElementById('lastUpdated');
        if (lastUpdatedElement) {
            lastUpdatedElement.textContent = 
                `Updated ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        }
    }

    retryLastRequest() {
        this.loadWeatherData(this.lastCity);
    }

    formatDate(date) {
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        return date.toLocaleDateString('en-US', options);
    }

    getDayName(date) {
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        if (date.toDateString() === today.toDateString()) return 'Today';
        if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
        
        return date.toLocaleDateString('en-US', { weekday: 'short' });
    }

    setupServiceWorker() {
        if ('serviceWorker' in navigator) {
            // Service worker would be implemented in a real app
            console.log('Service Worker would be registered here');
        }
    }

    showLoading() {
        const loadingElement = document.getElementById('loadingSpinner');
        if (loadingElement) {
            loadingElement.style.display = 'block';
        }
    }

    hideLoading() {
        const loadingElement = document.getElementById('loadingSpinner');
        if (loadingElement) {
            loadingElement.style.display = 'none';
        }
    }

    showError(message) {
        const errorElement = document.getElementById('errorMessage');
        const errorText = document.getElementById('errorText');
        if (errorElement && errorText) {
            errorText.textContent = message;
            errorElement.style.display = 'block';
        }
    }

    hideError() {
        const errorElement = document.getElementById('errorMessage');
        if (errorElement) {
            errorElement.style.display = 'none';
        }
    }

    showWeatherContent() {
        const weatherContent = document.getElementById('weatherContent');
        if (weatherContent) {
            weatherContent.style.display = 'block';
        }
    }

    hideWeatherContent() {
        const weatherContent = document.getElementById('weatherContent');
        if (weatherContent) {
            weatherContent.style.display = 'none';
        }
    }
}

// Initialize the app when DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    // Add a small delay to ensure all elements are rendered
    setTimeout(() => {
        try {
            new WeatherApp();
            console.log('Weather app initialized successfully');
        } catch (error) {
            console.error('Failed to initialize weather app:', error);
        }
    }, 100);
});

// Add error boundary for unhandled errors
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
});

// Add interactive background effects
document.addEventListener('DOMContentLoaded', () => {
    const particles = document.querySelector('.weather-particles');
    if (!particles) return;

    // Create dynamic particles based on weather
    function createParticles(count, type) {
        for (let i = 0; i < count; i++) {
            const particle = document.createElement('div');
            particle.className = `particle ${type}`;
            
            // Random position
            const left = Math.random() * 100;
            const top = Math.random() * 100;
            
            particle.style.left = `${left}%`;
            particle.style.top = `${top}%`;
            
            // Random animation delay
            const delay = Math.random() * 20;
            particle.style.animationDelay = `${delay}s`;
            
            particles.appendChild(particle);
        }
    }

    // Initial particles
    createParticles(20, 'star');
    createParticles(5, 'cloud');
});