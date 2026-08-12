import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 5000;
const BASE_URL = 'https://api.frankfurter.dev/v2'; // Updated to modern V2 URL!

// Middleware
app.use(cors());
app.use(express.json());

// 1. CORE CONVERSION ENDPOINT
// GET /api/latest?from=USD&to=KES&amount=100
app.get('/api/latest', async (req, res) => {
    try {
        const { from = 'USD', to = 'KES', amount = 1 } = req.query;
        
        // V2 Route Format: /v2/rate/{base}/{quote}
        const response = await axios.get(`${BASE_URL}/rate/${from}/${to}`);

        const rate = response.data.rate;
        const convertedAmount = rate * parseFloat(amount);

        res.json({
            success: true,
            from,
            to,
            amount: parseFloat(amount),
            rate: rate,
            convertedAmount: parseFloat(convertedAmount.toFixed(2)),
            date: response.data.date
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error fetching live conversion rates", error: error.message });
    }
});

// 2. 7-DAY HISTORICAL TREND ENDPOINT (For the chart)
// GET /api/historical?from=USD&to=KES
app.get('/api/historical', async (req, res) => {
    try {
        const { from = 'USD', to = 'KES' } = req.query;

        // Calculate date 7 days ago
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 7);
        const startDateString = startDate.toISOString().split('T')[0];

        // V2 Time-series format: /v2/rates?base=USD&quotes=KES&from=YYYY-MM-DD
        const response = await axios.get(`${BASE_URL}/rates`, {
            params: { 
                base: from, 
                quotes: to,
                from: startDateString
            }
        });

        // V2 returns a flat array of objects
        const chartData = response.data.map(item => ({
            date: item.date,
            rate: item.rate
        }));

        const ratesArray = chartData.map(item => item.rate);
        const high = ratesArray.length ? Math.max(...ratesArray) : 0;
        const low = ratesArray.length ? Math.min(...ratesArray) : 0;

        res.json({
            success: true,
            currencyPair: `${from}/${to}`,
            high,
            low,
            chartData
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error fetching historical data", error: error.message });
    }
});

// 3. POPULAR CONVERSIONS WATCHLIST ENDPOINT
// GET /api/popular?to=KES
app.get('/api/popular', async (req, res) => {
    try {
        const { to = 'KES' } = req.query;
        const popularBases = ['USD', 'EUR', 'GBP'];

        // Request rates using individual V2 rate lookups
        const requests = popularBases.map(base => 
            axios.get(`${BASE_URL}/rate/${base}/${to}`)
        );

        const responses = await Promise.all(requests);
        
        const watchList = responses.map((response, index) => ({
            pair: `${popularBases[index]} → ${to}`,
            rate: response.data.rate
        }));

        res.json({
            success: true,
            watchList
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error fetching popular watchlist", error: error.message });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`🚀 Currency backend runner spinning live on port ${PORT}`);
});

module.exports = app;