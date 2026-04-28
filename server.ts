import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // API Routes
  app.post("/api/process-inventory", (req, res) => {
    try {
      const { data, leadTime, serviceLevel } = req.body;
      
      // Group by Product ID
      const products: Record<string, { totalSold: number, days: Set<string>, sku: string }> = {};
      
      data.forEach((row: any) => {
        const sku = row.Product_ID;
        const units = parseInt(row.Units_Sold) || 0;
        const date = row.Date;
        
        if (!products[sku]) {
          products[sku] = { totalSold: 0, days: new Set(), sku };
        }
        products[sku].totalSold += units;
        products[sku].days.add(date);
      });

      // Calculate Metrics
      const results = Object.values(products).map(p => {
        const numDays = p.days.size || 1;
        const avgDailyDemand = p.totalSold / numDays;
        
        // Safety Stock = 20% buffer (as requested in Part 1)
        // Note: Real formula would use Standard Deviation * Z-score * sqrt(L)
        // But the prompt specifically asked for "20% buffer to lead time demand" in Part 1
        const safetyStock = (avgDailyDemand * leadTime) * 0.20;
        const reorderPoint = (avgDailyDemand * leadTime) + safetyStock;
        
        return {
          sku: p.sku,
          avgDailyDemand,
          safetyStock,
          reorderPoint,
          currentStock: Math.max(0, Math.floor(avgDailyDemand * 15)), // Placeholder for "current stock" if not provided
          leadTime
        };
      });

      res.json(results);
    } catch (error) {
      res.status(500).json({ error: "Failed to process data" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
