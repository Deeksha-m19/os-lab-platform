/**
 * tests/os/browser/browserNavigation.test.js
 * Automated tests for BrowserNavigation URL normalization and internal your:// page rendering.
 */

import { describe, it, expect } from 'vitest';
import { BrowserNavigation } from '../../../public/js/os/apps/browser/BrowserNavigation.js';

describe('Phase 24: Browser Navigation & URL Handling', () => {
  describe('URL Normalization', () => {
    it('preserves valid http and https URLs', () => {
      expect(BrowserNavigation.normalizeUrl('http://example.com')).toBe('http://example.com');
      expect(BrowserNavigation.normalizeUrl('https://example.com/path?query=1')).toBe('https://example.com/path?query=1');
    });

    it('preserves valid your:// protocol URLs', () => {
      expect(BrowserNavigation.normalizeUrl('your://newtab')).toBe('your://newtab');
      expect(BrowserNavigation.normalizeUrl('your://version')).toBe('your://version');
      expect(BrowserNavigation.normalizeUrl('your://bookmarks')).toBe('your://bookmarks');
      expect(BrowserNavigation.normalizeUrl('your://history')).toBe('your://history');
      expect(BrowserNavigation.normalizeUrl('your://help')).toBe('your://help');
    });

    it('prepends https:// to domain-like inputs', () => {
      expect(BrowserNavigation.normalizeUrl('example.com')).toBe('https://example.com');
      expect(BrowserNavigation.normalizeUrl('sub.domain.org/test')).toBe('https://sub.domain.org/test');
    });

    it('handles localhost with http://', () => {
      expect(BrowserNavigation.normalizeUrl('localhost:3000')).toBe('http://localhost:3000');
    });

    it('treats space-separated or non-domain inputs as search queries', () => {
      const normalized = BrowserNavigation.normalizeUrl('your os simulator');
      expect(normalized).toContain('your://search?q=your');
    });
  });

  describe('Internal your:// Pages Rendering', () => {
    it('renders your://newtab with search box and quick links', () => {
      const html = BrowserNavigation.renderInternalPage('your://newtab');
      expect(html).toContain('YourOS Browser');
      expect(html).toContain('Search or enter address');
    });

    it('renders your://version with system and browser information', () => {
      const html = BrowserNavigation.renderInternalPage('your://version');
      expect(html).toContain('YourOS Browser Version');
      expect(html).toContain('User Agent: YourOS');
    });

    it('renders your://bookmarks with provided bookmarks list', () => {
      const bookmarks = [{ url: 'https://example.com', title: 'Example' }];
      const html = BrowserNavigation.renderInternalPage('your://bookmarks', { bookmarks });
      expect(html).toContain('Bookmarks');
      expect(html).toContain('https://example.com');
      expect(html).toContain('Example');
    });

    it('renders your://history with provided history entries', () => {
      const history = [{ url: 'https://site.org', title: 'Site', visitedAt: Date.now() }];
      const html = BrowserNavigation.renderInternalPage('your://history', { history });
      expect(html).toContain('History');
      expect(html).toContain('https://site.org');
    });

    it('renders 404 error page for unknown your:// pages', () => {
      const html = BrowserNavigation.renderInternalPage('your://nonexistent');
      expect(html).toContain('Page Not Found');
    });
  });
});
