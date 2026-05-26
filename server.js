/**
 * Image Search Abstraction Layer
 * Written in native Node.js to guarantee zero external dependencies and 100% runtime compatibility.
 */

const http = require('http');
const fs = require('fs').promises;
const path = require('path');
const { searchImages } = require('./src/search');
const { getHistory, addHistory } = require('./src/history');

// Load environment variables from .env manually (no dotenv dependency required)
try {
  const envPath = path.join(__dirname, '.env');
  // Check if file exists synchronously
  const fsSync = require('fs');
  if (fsSync.existsSync(envPath)) {
    const envContent = fsSync.readFileSync(envPath, 'utf8');
    envContent.split(/\r?\n/).forEach(line => {
      line = line.trim();
      // Skip comments or empty lines
      if (!line || line.startsWith('#')) return;
      const equalsIdx = line.indexOf('=');
      if (equalsIdx > 0) {
        const key = line.slice(0, equalsIdx).trim();
        const val = line.slice(equalsIdx + 1).trim();
        // Remove surrounding quotes if any
        const cleanedVal = val.replace(/^["']|["']$/g, '');
        process.env[key] = cleanedVal;
      }
    });
    console.log('Environment variables loaded from .env');
  }
} catch (err) {
  console.warn('Could not load .env file, using existing environment variables:', err.message);
}

const PORT = process.env.PORT || 3000;

// Standard MIME type mappings for serving static website assets
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (req, res) => {
  // CORS configuration
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Handle preflight options requests
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Parse request URL
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  console.log(`[${new Date().toISOString()}] ${req.method} ${pathname}${parsedUrl.search}`);

  try {
    // 1. Endpoint: Recent search history
    // Supports: /recent, /recent/, /api/latest/imagesearch, /api/latest/imagesearch/
    const isRecentEndpoint = 
      pathname === '/recent' || 
      pathname === '/recent/' || 
      pathname === '/api/latest/imagesearch' || 
      pathname === '/api/latest/imagesearch/';

    if (isRecentEndpoint) {
      const history = await getHistory();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(history));
      return;
    }

    // 2. Endpoint: Image search
    // Matches routes: /query/:search_term or /api/imagesearch/:search_term
    const searchMatch = 
      pathname.match(/^\/query\/(.+)$/) || 
      pathname.match(/^\/api\/imagesearch\/(.+)$/);

    if (searchMatch) {
      const searchTerm = decodeURIComponent(searchMatch[1]);
      
      // Parse offset or page from query parameters
      const pageParam = parsedUrl.searchParams.get('page');
      const offsetParam = parsedUrl.searchParams.get('offset');
      const page = parseInt(pageParam || offsetParam || '1', 10);

      // Record this query in our history log
      await addHistory(searchTerm);

      // Execute search against the configured provider
      try {
        const results = await searchImages(searchTerm, page);
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(results));
      } catch (searchError) {
        res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ 
          error: 'Search provider error', 
          message: searchError.message 
        }));
      }
      return;
    }

    // 3. Serve Frontend Static Assets (HTML, CSS, JS) from /public directory
    let filePath = pathname;
    if (pathname === '/' || pathname === '/index.html') {
      filePath = '/index.html';
    }

    // Secure the file path to prevent Directory Traversal attacks
    const normalizedFilePath = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
    const publicPath = path.join(__dirname, 'public', normalizedFilePath);

    try {
      const stat = await fs.stat(publicPath);
      if (stat.isFile()) {
        const fileExt = path.extname(publicPath).toLowerCase();
        const contentType = MIME_TYPES[fileExt] || 'application/octet-stream';
        const fileContent = await fs.readFile(publicPath);
        
        res.writeHead(200, { 'Content-Type': contentType });
        res.end(fileContent);
        return;
      }
    } catch (fsErr) {
      // File not found, fall through to 404
    }

    // 4. Fallback: 404 Not Found
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('404 Route Not Found');

  } catch (err) {
    console.error('Server Internal Error:', err);
    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ 
      error: 'Internal Server Error', 
      details: err.message 
    }));
  }
});

server.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`Image Search Abstraction Layer listening on PORT ${PORT}`);
  console.log(`Front-end Dashboard: http://localhost:${PORT}`);
  console.log(`==================================================`);
});
