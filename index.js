import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 5000;
const BASE_URL = 'https://api.frankfurter.dev/v2'; // Modern V2 URL

// Middleware
app.use(cors());
app.use(express.json());

// 1. ALL RATES ENDPOINT (Required by frontend dropdown/conversion card)
// GET /api/rates?base=USD
app.get('/api/rates', async (req, res) => {
    try {
        const base = req.query.base || 'USD';
        
        // Frankfurter V2 latest rates endpoint
        const response = await axios.get(`${BASE_URL}/rates`, {
            params: { base }
        });

        // V2 typically returns an array or object of rates depending on query structure; 
        // mapping it to ensure standard { rates: { ... } } structure for the frontend:
        let ratesObj = {};
        if (Array.isArray(response.data)) {
            response.data.forEach(item => {
                ratesObj[item.quote] = item.rate;
            });
        } else if (response.data.rates) {
            ratesObj = response.data.rates;
        } else {
            ratesObj = response.data; // fallback if already an object of rates
        }

        res.json({
            success: true,
            base,
            rates: ratesObj
        });
    } catch (error) {
        console.error('Error fetching rates:', error.message);
        res.status(500).json({ success: false, message: "Error fetching live exchange rates", error: error.message });
    }
});

// 2. CORE SINGLE CONVERSION ENDPOINT
// GET /api/latest?from=USD&to=KES&amount=100
app.get('/api/latest', async (req, res) => {
    try {
        const { from = 'USD', to = 'KES', amount = 1 } = req.query;
        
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

// 3. 7-DAY HISTORICAL TREND ENDPOINT (For the chart)
// GET /api/historical?from=USD&to=KES
app.get('/api/historical', async (req, res) => {
    try {
        const { from = 'USD', to = 'KES' } = req.query;

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 7);
        const startDateString = startDate.toISOString().split('T')[0];

        const response = await axios.get(`${BASE_URL}/rates`, {
            params: { 
                base: from, 
                quotes: to,
                from: startDateString
            }
        });

        const chartData = (Array.isArray(response.data) ? response.data : []).map(item => ({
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

// 4. POPULAR CONVERSIONS WATCHLIST ENDPOINT
// GET /api/popular?to=KES
app.get('/api/popular', async (req, res) => {
    try {
        const { to = 'KES' } = req.query;
        const popularBases = ['USD', 'EUR', 'GBP'];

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

export default app;