/**
 * public/js/os/apps/browser/BrowserNavigation.js
 * URL parsing, normalization, and internal your:// and chrome:// protocol rendering.
 * Features native Your Search engine to prevent iframe CORS/X-Frame-Options blocks.
 */

import { BrowserSettingsView } from './BrowserSettingsView.js';

export class BrowserNavigation {
  /**
   * Normalize an input URL or search query.
   * @param {string} input
   * @param {string} [searchEngine='Your']
   * @returns {string}
   */
  static normalizeUrl(input, searchEngine = 'Your') {
    if (!input || typeof input !== 'string') {
      return 'your://newtab';
    }

    const trimmed = input.trim();

    // 1. Internal protocols: your://, your://, and chrome://
    if (trimmed.startsWith('your://') || trimmed.startsWith('your://') || trimmed.startsWith('chrome://')) {
      return trimmed;
    }

    // 2. Absolute web URL
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    // 3. Localhost pattern
    if (/^localhost(:[0-9]+)?(\/.*)?$/.test(trimmed)) {
      return `http://${trimmed}`;
    }

    // 4. Domain pattern (e.g. example.com, sub.domain.org)
    if (/^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
      return `https://${trimmed}`;
    }

    // 5. Search query: route to native Your Search (or requested engine)
    const query = encodeURIComponent(trimmed);
    const engine = (searchEngine || 'Your').toLowerCase();

    if (engine === 'google') {
      return `https://www.google.com/search?q=${query}`;
    } else if (engine === 'duckduckgo') {
      return `https://duckduckgo.com/?q=${query}`;
    } else if (engine === 'bing') {
      return `https://www.bing.com/search?q=${query}`;
    }

    // Default: Native Your Search (never blocked by X-Frame-Options)
    return `your://search?q=${query}`;
  }

  /**
   * Check if a URL is an internal Your or Chrome browser page.
   * @param {string} url
   * @returns {boolean}
   */
  static isInternalUrl(url) {
    return typeof url === 'string' && (
      url.startsWith('your://') ||
      url.startsWith('your://') ||
      url.startsWith('chrome://')
    );
  }

  /**
   * Render internal your:// or chrome:// HTML content.
   * @param {string} url
   * @param {Object} [context={}]
   * @returns {string} HTML string
   */
  static renderInternalPage(url, context = {}) {
    return BrowserSettingsView.renderPage(url, context);
  }

  // Backward compatibility static methods
  static renderWelcomePage(context = {}) {
    return BrowserSettingsView.renderNewTab(context);
  }

  static renderBookmarksPage(context = {}) {
    return BrowserSettingsView.renderBookmarks(context);
  }

  static renderHistoryPage(context = {}) {
    return BrowserSettingsView.renderHistory(context);
  }

  static renderAboutPage(context = {}) {
    return BrowserSettingsView.renderVersion(context);
  }
}
