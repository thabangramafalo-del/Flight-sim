import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

async function startServer() {
  const app = express();
  app.use(express.json());

  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });

  app.use(vite.middlewares);

  // Gemini ATC Radio API endpoint
  app.post('/api/atc', async (req, res) => {
    try {
      const {
        message,
        flightPhase,
        altitude,
        heading,
        speed,
        departureIcao,
        departureRunway,
        arrivalIcao,
        arrivalRunway,
        distanceNm,
        activeWaypoint,
        depWeather,
        arrWeather,
        recommendedRunway,
        headwindKt,
        crosswindKt,
      } = req.body;
      const apiKey = process.env.GEMINI_API_KEY;
      
      if (!apiKey) {
        return res.json({ 
          response: "ATC: Radar contact. Maintain current heading and altitude. (Note: GEMINI_API_KEY not configured for advanced AI responses)" 
        });
      }

      const ai = new GoogleGenAI({ apiKey });
      const wxLine = (label: string, wx: any) =>
        wx
          ? `${label}: ${String(wx.windDirDeg ?? 0).padStart(3, '0')}/${wx.windSpeedKt ?? 0}kt, ${wx.tempC ?? 20}°C, vis ${Math.round((wx.visibilityM ?? 10000) / 1000)}km, ${wx.condition ?? 'Clear'}`
          : `${label}: CAVOK`;

      const prompt = `You are a professional Air Traffic Controller (ATC) communicating with an Airbus A320-200 flight simulator.
Route: ${departureIcao || 'FAOR'} RWY ${departureRunway || '03L'} -> ${arrivalIcao || 'FACT'} RWY ${arrivalRunway || '01'}
Active waypoint: ${activeWaypoint || 'DIRECT'}
Distance remaining: ${distanceNm ?? 'N/A'} NM
Current Flight Phase: ${flightPhase}
Altitude: ${altitude} ft | Heading: ${heading}° | Speed: ${speed} kt
${wxLine('DEP WX', depWeather)}
${wxLine('ARR WX', arrWeather)}
Runway wind components: headwind ${headwindKt ?? 0} kt, crosswind ${crosswindKt ?? 0} kt. Active/recommended runway: ${recommendedRunway || arrivalRunway}.

The pilot says/requests: "${message}"

Respond concisely in authentic ICAO aviation phraseology incorporating live wind/visibility/runway-in-use when relevant, plus step climb/descent or speed restrictions (250 kt below 10,000 ft) as appropriate. Keep response under 2 sentences.`;

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
      });

      res.json({ response: response.text || "ATC: Station calling, say again." });
    } catch (error: any) {
      console.error("ATC AI Error:", error);
      res.status(500).json({ error: error.message || "Failed to communicate with ATC" });
    }
  });

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
