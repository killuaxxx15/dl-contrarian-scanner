import express from 'express';
import yahooFinance from 'yahoo-finance2';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/api/prices', async (req, res) => {
  const { ticker } = req.query;
  if (!ticker || !/^[A-Za-z0-9.^-]{1,10}$/.test(ticker)) {
    return res.status(400).json({ error: 'Invalid ticker' });
  }
  try {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setFullYear(startDate.getFullYear() - 4);

    const result = await yahooFinance.historical(ticker, {
      period1: startDate.toISOString().slice(0, 10),
      period2: endDate.toISOString().slice(0, 10),
      interval: '1d',
    });

    if (!result || result.length < 50) {
      return res.status(404).json({ error: 'Insufficient history for ' + ticker });
    }

    const data = result
      .filter(r => r.close != null)
      .slice(-800)
      .map(r => ({ date: r.date.toISOString().slice(0, 10), close: r.close }));

    return res.json({ ticker: ticker.toUpperCase(), data });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
});

app.use(express.static(__dirname));

app.listen(PORT, () => {
  console.log(`\n  Contrarian ETF Scanner`);
  console.log(`  http://localhost:${PORT}\n`);
});
