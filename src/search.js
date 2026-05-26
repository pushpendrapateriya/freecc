/**
 * Adapter module for multiple image search providers.
 * Supports: Unsplash, Pexels, Pixabay, and Wikimedia Commons.
 */

/**
 * Searches images using the Wikimedia Commons MediaWiki API (Keyless Fallback).
 */
async function searchWikimedia(query, page) {
  const limit = 10;
  const offset = (page - 1) * limit;
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrnamespace=6&prop=imageinfo&iiprop=url|extmetadata&gsrlimit=${limit}&gsroffset=${offset}&format=json&origin=*`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Wikimedia API error: ${res.statusText}`);
    const data = await res.json();

    if (!data.query || !data.query.pages) {
      return [];
    }

    const pages = data.query.pages;
    return Object.values(pages)
      .map(pageData => {
        const info = pageData.imageinfo ? pageData.imageinfo[0] : null;
        if (!info) return null;

        const extmetadata = info.extmetadata || {};
        let snippet = '';
        if (extmetadata.ImageDescription) {
          // Strip HTML tags from the Wikimedia description
          snippet = extmetadata.ImageDescription.value.replace(/<[^>]*>/g, '').trim();
        }
        if (!snippet && extmetadata.ObjectName) {
          snippet = extmetadata.ObjectName.value.trim();
        }
        if (!snippet) {
          // Fall back to title (remove "File:" prefix if present)
          snippet = pageData.title.replace(/^File:/, '').replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
        }

        return {
          url: info.url,
          snippet: snippet || 'No description available',
          context: info.descriptionurl
        };
      })
      .filter(Boolean);
  } catch (err) {
    console.error('Error fetching from Wikimedia:', err);
    throw err;
  }
}

/**
 * Searches images using the Unsplash API (requires API Key).
 */
async function searchUnsplash(query, page, accessKey) {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&page=${page}&per_page=10`;
  try {
    const res = await fetch(url, {
      headers: {
        'Authorization': `Client-ID ${accessKey}`
      }
    });
    if (!res.ok) throw new Error(`Unsplash API error: ${res.statusText}`);
    const data = await res.json();

    return (data.results || []).map(photo => ({
      url: photo.urls.regular,
      snippet: photo.description || photo.alt_description || 'Unsplash Photography',
      context: photo.links.html
    }));
  } catch (err) {
    console.error('Error fetching from Unsplash:', err);
    throw err;
  }
}

/**
 * Searches images using the Pexels API (requires API Key).
 */
async function searchPexels(query, page, apiKey) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&page=${page}&per_page=10`;
  try {
    const res = await fetch(url, {
      headers: {
        'Authorization': apiKey
      }
    });
    if (!res.ok) throw new Error(`Pexels API error: ${res.statusText}`);
    const data = await res.json();

    return (data.photos || []).map(photo => ({
      url: photo.src.large,
      snippet: photo.alt || `Photo by ${photo.photographer}`,
      context: photo.url
    }));
  } catch (err) {
    console.error('Error fetching from Pexels:', err);
    throw err;
  }
}

/**
 * Searches images using the Pixabay API (requires API Key).
 */
async function searchPixabay(query, page, apiKey) {
  const url = `https://pixabay.com/api/?key=${apiKey}&q=${encodeURIComponent(query)}&page=${page}&per_page=10`;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Pixabay API error: ${res.statusText}`);
    const data = await res.json();

    return (data.hits || []).map(hit => ({
      url: hit.webformatURL,
      snippet: hit.tags || 'Pixabay Image',
      context: hit.pageURL
    }));
  } catch (err) {
    console.error('Error fetching from Pixabay:', err);
    throw err;
  }
}

/**
 * Main search function that routes to the appropriate provider based on credentials in environment.
 * Defaults to Wikimedia Commons.
 * 
 * @param {string} query 
 * @param {number} page 
 * @returns {Promise<Array<{url: string, snippet: string, context: string}>>}
 */
async function searchImages(query, page = 1) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);

  if (process.env.UNSPLASH_ACCESS_KEY) {
    console.log(`Using Unsplash API provider for query "${query}", page ${safePage}`);
    return searchUnsplash(query, safePage, process.env.UNSPLASH_ACCESS_KEY);
  }

  if (process.env.PEXELS_API_KEY) {
    console.log(`Using Pexels API provider for query "${query}", page ${safePage}`);
    return searchPexels(query, safePage, process.env.PEXELS_API_KEY);
  }

  if (process.env.PIXABAY_API_KEY) {
    console.log(`Using Pixabay API provider for query "${query}", page ${safePage}`);
    return searchPixabay(query, safePage, process.env.PIXABAY_API_KEY);
  }

  console.log(`Using keyless Wikimedia Commons API provider for query "${query}", page ${safePage}`);
  return searchWikimedia(query, safePage);
}

module.exports = {
  searchImages
};
