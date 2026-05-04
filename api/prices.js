import yahooFinance from 'yahoo-finance2';

export default async function handler(req, res) {
  const { ticker } = req.query;
  if (!ticker || !/^[A-Za-z0-9.^-]{1,10}$/.test(ticker)) {
    return res.status(400).json({ error: 'Invalid ticker' });
  }

  try {
    // 800 trading days ≈ 3.2 calendar years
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

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=600');
    return res.json({ ticker: ticker.toUpperCase(), data });
  } catch (err) {
    return res.status(502).json({ error: err.message });
  }
}
