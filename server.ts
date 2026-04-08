import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import { Server } from "socket.io";
import http from "http";

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Proxy for OpenWeatherMap
  app.get("/api/weather", async (req, res) => {
    const { lat, lon } = req.query;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "OpenWeather API key not configured" });
    }
    try {
      const response = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
      );
      res.json(response.data);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch weather data" });
    }
  });

  // Mock IoT Feed (ThingSpeak style)
  app.get("/api/iot-feed", (req, res) => {
    const sensors = [
      { id: 'S1', lat: 13.08, lon: 80.27, temp: 34.5 + Math.random() * 2, humidity: 65 },
      { id: 'S2', lat: 13.09, lon: 80.28, temp: 36.2 + Math.random() * 2, humidity: 60 },
      { id: 'S3', lat: 13.10, lon: 80.26, temp: 33.8 + Math.random() * 2, humidity: 70 },
    ];
    res.json(sensors);
  });

  // Socket.io for real-time sensor updates
  io.on("connection", (socket) => {
    console.log("Client connected to sensor feed");
    const interval = setInterval(() => {
      const update = {
        id: 'S' + (Math.floor(Math.random() * 3) + 1),
        temp: 32 + Math.random() * 8,
        timestamp: new Date().toISOString()
      };
      socket.emit("sensor-update", update);
    }, 5000);

    socket.on("disconnect", () => {
      clearInterval(interval);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
