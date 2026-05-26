const fs = require('fs').promises;
const path = require('path');
const historyFile = path.join(__dirname, '..', 'data', 'history.json');

/**
 * Retrieves the recent search history.
 * @returns {Promise<Array<{term: string, when: string}>>}
 */
async function getHistory() {
  try {
    const data = await fs.readFile(historyFile, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    return [];
  }
}

/**
 * Adds a search term to the history, keeping the most recent 10 unique terms.
 * @param {string} term 
 */
async function addHistory(term) {
  if (!term || !term.trim()) return;
  const cleanTerm = term.trim();
  const history = await getHistory();
  
  const newEntry = { 
    term: cleanTerm, 
    when: new Date().toISOString() 
  };
  
  // Filter out any existing entries with the same term (case-insensitive) and keep only the latest 10
  const updated = [
    newEntry, 
    ...history.filter(h => h.term.toLowerCase() !== cleanTerm.toLowerCase())
  ].slice(0, 10);
  
  try {
    await fs.mkdir(path.dirname(historyFile), { recursive: true });
    await fs.writeFile(historyFile, JSON.stringify(updated, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to save search history:', err);
  }
}

module.exports = {
  getHistory,
  addHistory
};
