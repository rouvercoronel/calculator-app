/**
 * memoryStore.js
 * Implements the classic calculator memory register (MC / MR / M+ / M-).
 * Persisted across sessions like a real calculator's memory battery.
 */

const STORAGE_KEY = 'calc_memory_v1';

export class MemoryStore {
  constructor() {
    const raw = Number(localStorage.getItem(STORAGE_KEY));
    this.value = Number.isFinite(raw) ? raw : 0;
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, String(this.value));
    } catch {
      // ignore storage failures
    }
  }

  get hasValue() {
    return this.value !== 0;
  }

  add(amount) {
    this.value += amount;
    this._save();
  }

  subtract(amount) {
    this.value -= amount;
    this._save();
  }

  clear() {
    this.value = 0;
    this._save();
  }

  recall() {
    return this.value;
  }
}
