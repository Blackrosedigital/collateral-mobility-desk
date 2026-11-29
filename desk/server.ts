import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// AI Studio / Cloud Run architecture: Nginx reverse proxy listens on 8080 and proxies to 3000.
// The Node/Express backend must always listen on port 3000.
const port = 3000;

app.use(express.json());

const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Gemini Explain endpoint
app.post('/api/explain', async (req, res) => {
  try {
    const { context, type, prompt: customPrompt } = req.body;

    if (!ai) {
      return res.status(200).json({
        text: `[Offline Mode] Context: ${context?.title || 'Collateral Management'}. Under standard ISDA English-law VM CSA terms, title transfer margin requires instantaneous valuation, eligible collateral delivery without liquidity friction, and zero settlement delay. Out-of-hours tokenisation eliminates the T+1 redemption gap while maintaining strict collateral segregation. (Verify counterparty bilateral legal opinion on digital asset custody).`,
        fallback: true,
      });
    }

    const systemInstruction =
      "You are an OTC derivatives collateral expert. Explain the selected item in under 120 words for a senior industry audience. Cover: what happens, why it matters, and one open industry question it raises. Do not invent statistics, regulations or dates; if unsure, say what should be verified.";

    let prompt = "";
    if (type === "panel_question") {
      prompt = `Based on the following OTC derivatives collateral context: ${JSON.stringify(
        context
      )}, provide exactly ONE sharp, incisive question that an interviewee or risk committee member could put to an industry association (like ISDA or AFME) about this step or operating model. Keep it under 40 words, highly professional and probing.`;
    } else {
      prompt = `Context: ${JSON.stringify(context)}. User inquiry: ${
        customPrompt || "Explain this component in the out-of-hours VM collateral workflow."
      }`;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.2,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error('Error generating explanation:', error);
    res.status(500).json({
      error: 'Failed to generate explanation',
      details: error.message,
    });
  }
});

// Download / View README.md
app.get(['/api/download-readme', '/download-readme', '/README.md', '/readme.md'], (_req, res) => {
  const readmePath = path.resolve(__dirname, 'README.md');
  if (fs.existsSync(readmePath)) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="README.md"');
    const fileStream = fs.createReadStream(readmePath);
    fileStream.pipe(res);
  } else {
    res.status(404).json({ error: 'README.md not found on server.' });
  }
});

// Download CDM Version v2 zip
app.get(
  [
    '/api/download-cdm-version-v2',
    '/api/download-cdm-version-v2-zip',
    '/download-cdm-version-v2',
    '/CDM-Version-v2.zip',
    '/CDM%20Version%20v2.zip',
  ],
  (_req, res) => {
    const cdmDashPath = path.resolve(__dirname, 'CDM-Version-v2.zip');
    const cdmSpacePath = path.resolve(__dirname, 'CDM Version v2.zip');
    const targetPath = fs.existsSync(cdmDashPath) ? cdmDashPath : cdmSpacePath;

    if (fs.existsSync(targetPath)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="CDM Version v2.zip"');
      const fileStream = fs.createReadStream(targetPath);
      fileStream.pipe(res);
    } else {
      res.status(404).json({ error: 'CDM Version v2.zip file not found on server.' });
    }
  }
);

// Download CDM Version zip
app.get(
  [
    '/api/download-cdm-version',
    '/api/download-cdm-version-zip',
    '/download-cdm-version',
    '/CDM-Version.zip',
    '/CDM%20Version.zip',
  ],
  (_req, res) => {
    const cdmDashPath = path.resolve(__dirname, 'CDM-Version.zip');
    const cdmSpacePath = path.resolve(__dirname, 'CDM Version.zip');
    const targetPath = fs.existsSync(cdmDashPath) ? cdmDashPath : cdmSpacePath;

    if (fs.existsSync(targetPath)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="CDM Version.zip"');
      const fileStream = fs.createReadStream(targetPath);
      fileStream.pipe(res);
    } else {
      res.status(404).json({ error: 'CDM Version.zip file not found on server.' });
    }
  }
);

// Download multi views non CDM zip
app.get(
  [
    '/api/download-multi-views-non-cdm',
    '/api/download-multi-views-non-cdm-zip',
    '/download-multi-views-non-cdm',
    '/multi-views-non-CDM.zip',
    '/multi%20views%20non%20CDM.zip',
  ],
  (_req, res) => {
    const multiViewsZipPath = path.resolve(__dirname, 'multi-views-non-CDM.zip');
    const spaceZipPath = path.resolve(__dirname, 'multi views non CDM.zip');
    const targetPath = fs.existsSync(multiViewsZipPath) ? multiViewsZipPath : spaceZipPath;

    if (fs.existsSync(targetPath)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="multi views non CDM.zip"');
      const fileStream = fs.createReadStream(targetPath);
      fileStream.pipe(res);
    } else {
      res.status(404).json({ error: 'multi views non CDM.zip file not found on server.' });
    }
  }
);

// Download full repository as a ZIP archive
app.get(
  [
    '/api/download-zip',
    '/download-zip',
    '/collateral-mobility-desk.zip',
    '/api/download-isda-demo-zip',
    '/download-isda-demo-zip',
  ],
  (_req, res) => {
    const latestZipPath = path.resolve(__dirname, 'collateral-mobility-desk.zip');
    const v2ZipPath = path.resolve(__dirname, 'CDM-Version-v2.zip');
    const targetPath = fs.existsSync(latestZipPath) ? latestZipPath : v2ZipPath;

    if (fs.existsSync(targetPath)) {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="collateral-mobility-desk.zip"');
      const fileStream = fs.createReadStream(targetPath);
      fileStream.pipe(res);
    } else {
      res.status(404).json({ error: 'ZIP file not found on server.' });
    }
  }
);

// Fallback base64 JSON endpoint for sandboxed iframes
app.get('/api/zip-base64', (_req, res) => {
  const latestZipPath = path.resolve(__dirname, 'collateral-mobility-desk.zip');
  const isdaZipPath = path.resolve(__dirname, 'collateral-mobility-desk-ISDA-Demo.zip');
  const targetPath = fs.existsSync(latestZipPath) ? latestZipPath : isdaZipPath;

  if (fs.existsSync(targetPath)) {
    const fileBuffer = fs.readFileSync(targetPath);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.json({
      filename: 'collateral-mobility-desk.zip',
      base64: fileBuffer.toString('base64'),
      size: fileBuffer.length,
    });
  } else {
    res.status(404).json({ error: 'ZIP file not found' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const distPath = path.resolve(__dirname, 'dist');
  const hasDist = fs.existsSync(distPath);

  if (isProd && hasDist) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Collateral Mobility Desk running at http://0.0.0.0:${port}`);
  });
}

startServer();
