/**
 * historyStore.js
 * Persists calculation history to localStorage and exposes a small API
 * for reading/adding/clearing entries.
 */

import { uid } from './utils.js';

const STORAGE_KEY = 'calc_history_v1';
const MAX_ENTRIES = 100;

export class HistoryStore {
  constructor() {
    this.entries = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
    } catch {
      // Storage full/unavailable (e.g. private browsing) - fail silently,
      // history simply won't persist across sessions.
    }
  }

  /** @returns {Array<{id:string, expression:string, result:number, timestamp:number}>} */
  getAll() {
    return this.entries;
  }

  add(expression, result) {
    const entry = { id: uid(), expression, result, timestamp: Date.now() };
    this.entries.unshift(entry);
    if (this.entries.length > MAX_ENTRIES) this.entries.length = MAX_ENTRIES;
    this._save();
    return entry;
  }

  clear() {
    this.entries = [];
    this._save();
  }
}
