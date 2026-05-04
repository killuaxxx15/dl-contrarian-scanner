import express from 'express';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/api/prices', async (req, res) => {
  const { ticker } = req.query;
  if (!ticker || !/^[A-Za-z0-9.^-]{1,10}$/.test(ticker)) {
    return res.status(400).json({ error: 'Invalid ticker' });
  }

  const endEpoch = Math.floor(Date.now() / 1000);
  const startEpoch = endEpoch - 4 * 365 * 24 * 60 * 60;
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?period1=${startEpoch}&period2=${endEpoch}&interval=1d&includeAdjustedClose=true`;

  try {
    const upstream = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'application/json,text/plain,*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Origin': 'https://finance.yahoo.com',
        'Referer': 'https://finance.yahoo.com/',
      },
    });

    if (!upstream.ok) {
      return res.status(upstream.status).json({ error: `Yahoo returned ${upstream.status}` });
    }

    const json = await upstream.json();

    if (!json.chart.result || json.chart.error) {
      return res.status(404).json({ error: json.chart.error?.description ?? 'No data' });
    }

    const result = json.chart.result[0];
    const timestamps = result.timestamp;
    const quotes = result.indicators.quote[0];
    const adjCloses = result.indicators.adjclose?.[0]?.adjclose;

    if (!timestamps || !quotes.close) {
      return res.status(404).json({ error: 'Empty payload from Yahoo' });
    }

    const data = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = adjCloses?.[i] ?? quotes.close[i];
      if (c != null && !isNaN(c)) {
        data.push({ date: new Date(timestamps[i] * 1000).toISOString().slice(0, 10), close: c });
      }
    }

    if (data.length < 250) {
      return res.status(404).json({ error: `Only ${data.length} clean rows for ${ticker}` });
    }

    return res.json({ ticker: ticker.toUpperCase(), source: 'yahoo', data: data.slice(-800) });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
});

app.use(express.static(__dirname));

app.listen(PORT, () => {
  console.log(`\n  Contrarian ETF Scanner`);
  console.log(`  http://localhost:${PORT}\n`);
});
