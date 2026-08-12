import express from 'express';
import cors from 'cors';
import axios from 'axios';

const app = express();
const PORT = process.env.PORT || 5000;
const BASE_URL = 'https://api.frankfurter.dev/v2';

app.use(cors());
app.use(express.json());

// 1. ALL RATES ENDPOINT
app.get('/api/rates', async (req, res) => {
    try {
        const base = req.query.base || 'USD';
        
        // Fetch the V2 array of rates from Frankfurter
        const response = await axios.get(`${BASE_URL}/rates`, {
            params: { base }
        });

        // Convert the flat array into an object lookup dictionary: { KES: 129.25, EUR: 0.92, ... }
        let ratesObj = {};
        if (Array.isArray(response.data)) {
            ratesObj = Object.fromEntries(response.data.map(item => [item.quote, item.rate]));
        } else if (response.data && response.data.rates) {
            ratesObj = response.data.rates;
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
        res.status(500).json({ success: false, message: "Error fetching conversion rates", error: error.message });
    }
});

// 3. HISTORICAL TREND ENDPOINT
app.get('/api/historical', async (req, res) => {
    try {
        const { from = 'USD', to = 'KES' } = req.query;
        const startDate = new Date();
        startDate.setDate(startDate.getDate() - 7);
        const startDateString = startDate.toISOString().split('T')[0];

        const response = await axios.get(`${BASE_URL}/rates`, {
            params: { base: from, quotes: to, from: startDateString }
        });

        const chartData = (Array.isArray(response.data) ? response.data : []).map(item => ({
            date: item.date,
            rate: item.rate
        }));

        const ratesArray = chartData.map(item => item.rate);
        res.json({
            success: true,
            currencyPair: `${from}/${to}`,
            high: ratesArray.length ? Math.max(...ratesArray) : 0,
            low: ratesArray.length ? Math.min(...ratesArray) : 0,
            chartData
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error fetching historical data", error: error.message });
    }
});

// 4. POPULAR CONVERSIONS WATCHLIST ENDPOINT
app.get('/api/popular', async (req, res) => {
    try {
        const { to = 'KES' } = req.query;
        const popularBases = ['USD', 'EUR', 'GBP'];
        const requests = popularBases.map(base => axios.get(`${BASE_URL}/rate/${base}/${to}`));
        const responses = await Promise.all(requests);
        
        const watchList = responses.map((response, index) => ({
            pair: `${popularBases[index]} → ${to}`,
            rate: response.data.rate
        }));

        res.json({ success: true, watchList });
    } catch (error) {
        res.status(500).json({ success: false, message: "Error fetching popular watchlist", error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Currency backend runner spinning live on port ${PORT}`);
});

export default app;