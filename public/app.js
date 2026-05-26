// Frontend Application Logic for AetherImage Search Engine

// State Management
let currentQuery = '';
let currentPage = 1;

// DOM Elements
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const recentQueriesContainer = document.getElementById('recent-queries');
const imageGrid = document.getElementById('image-grid');
const statusContainer = document.getElementById('status-container');
const paginationControls = document.getElementById('pagination');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');
const pageIndicator = document.getElementById('page-indicator');
const searchTitleTerm = document.getElementById('search-title-term');
const linkQueryApi = document.getElementById('link-query-api');
const toast = document.getElementById('toast');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
  fetchHistory();
  setupEventListeners();
});

function setupEventListeners() {
  // Handle search submission
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = searchInput.value.trim();
    if (query) {
      currentQuery = query;
      currentPage = 1;
      executeSearch(currentQuery, currentPage);
    }
  });

  // Pagination navigation
  btnPrev.addEventListener('click', () => {
    if (currentPage > 1) {
      currentPage--;
      executeSearch(currentQuery, currentPage);
    }
  });

  btnNext.addEventListener('click', () => {
    currentPage++;
    executeSearch(currentQuery, currentPage);
  });

  // Handle copying URL endpoints to clipboard
  document.querySelectorAll('.btn-copy').forEach(button => {
    button.addEventListener('click', () => {
      const endpoint = button.getAttribute('data-url');
      const fullUrl = window.location.origin + endpoint;
      copyToClipboard(fullUrl);
    });
  });
}

/**
 * Copies string to clipboard and shows success toast message
 */
function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    toast.textContent = 'Endpoint URL copied to clipboard!';
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, 2500);
  }).catch(err => {
    console.error('Failed to copy text: ', err);
  });
}

/**
 * Fetches recent search history from the API
 */
async function fetchHistory() {
  try {
    const res = await fetch('/recent');
    if (!res.ok) throw new Error('Failed to load history');
    const data = await res.json();
    
    renderRecentQueries(data);
  } catch (err) {
    console.error('Error fetching history:', err);
    recentQueriesContainer.innerHTML = '<span class="recent-empty">Unavailable</span>';
  }
}

/**
 * Renders recent search badges with relative timestamp information
 */
function renderRecentQueries(queries) {
  if (!queries || queries.length === 0) {
    recentQueriesContainer.innerHTML = '<span class="recent-empty">No recent searches.</span>';
    return;
  }

  recentQueriesContainer.innerHTML = '';
  queries.forEach(item => {
    const badge = document.createElement('button');
    badge.className = 'recent-badge';
    badge.setAttribute('type', 'button');
    
    // Parse time differences
    const timeFormatted = formatRelativeTime(new Date(item.when));
    badge.innerHTML = `${escapeHtml(item.term)} <span>${timeFormatted}</span>`;
    
    badge.addEventListener('click', () => {
      searchInput.value = item.term;
      currentQuery = item.term;
      currentPage = 1;
      executeSearch(currentQuery, currentPage);
    });
    
    recentQueriesContainer.appendChild(badge);
  });
}

/**
 * Searches for images and updates the UI
 */
async function executeSearch(query, page) {
  // Update state and UI components
  showLoading();
  searchTitleTerm.textContent = `for "${query}"`;
  
  // Dynamically update example link in sandbox
  const encodedQuery = encodeURIComponent(query);
  linkQueryApi.setAttribute('href', `/query/${encodedQuery}?page=${page}`);
  linkQueryApi.setAttribute('data-url', `/query/${encodedQuery}?page=${page}`);

  try {
    const res = await fetch(`/query/${encodedQuery}?page=${page}`);
    if (!res.ok) throw new Error('Search failed');
    const results = await res.json();

    renderResults(results);
    fetchHistory(); // Refresh recent searches list
  } catch (err) {
    showError(err.message);
  }
}

/**
 * Renders the search results in a card grid
 */
function renderResults(results) {
  imageGrid.innerHTML = '';
  
  if (!results || results.length === 0) {
    showEmpty();
    return;
  }

  statusContainer.style.display = 'none';
  imageGrid.style.display = 'grid';
  paginationControls.style.display = 'flex';
  
  // Update page indicators
  pageIndicator.textContent = `Page ${currentPage}`;
  btnPrev.disabled = currentPage === 1;

  results.forEach(img => {
    const card = document.createElement('div');
    card.className = 'image-card';
    
    card.innerHTML = `
      <img src="${escapeHtml(img.url)}" alt="${escapeHtml(img.snippet)}" loading="lazy" onerror="this.src='https://images.unsplash.com/photo-1594322436404-5a0526db4d13?w=500&auto=format&fit=crop&q=60'">
      <div class="image-overlay">
        <p>${escapeHtml(img.snippet)}</p>
        <div class="overlay-actions">
          <a href="${escapeHtml(img.url)}" target="_blank" class="btn-card-action view">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
            Full Image
          </a>
          <a href="${escapeHtml(img.context)}" target="_blank" class="btn-card-action context">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>
            Context
          </a>
        </div>
      </div>
    `;
    
    imageGrid.appendChild(card);
  });
}

/* UI Helper Functions */

function showLoading() {
  statusContainer.innerHTML = `
    <div class="loader"></div>
    <h3>Querying database and proxies...</h3>
    <p>Please wait while we query our image search engines for matching results.</p>
  `;
  statusContainer.style.display = 'flex';
  imageGrid.style.display = 'none';
  paginationControls.style.display = 'none';
}

function showEmpty() {
  statusContainer.innerHTML = `
    <div class="search-art">🤷‍♂️</div>
    <h3>No Results Found</h3>
    <p>We couldn't find any images matching your search term. Try adjusting your query or keywords.</p>
  `;
  statusContainer.style.display = 'flex';
  imageGrid.style.display = 'none';
  paginationControls.style.display = 'none';
}

function showError(message) {
  statusContainer.innerHTML = `
    <div class="search-art" style="color: #ef4444;">⚠️</div>
    <h3>Search Failed</h3>
    <p>${escapeHtml(message || 'An unexpected error occurred while processing your request.')}</p>
  `;
  statusContainer.style.display = 'flex';
  imageGrid.style.display = 'none';
  paginationControls.style.display = 'none';
}

function escapeHtml(unsafe) {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatRelativeTime(date) {
  const diffMs = new Date() - date;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);

  if (diffSec < 60) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString();
}
