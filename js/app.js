/**
 * app.js
 * Composition root: instantiate each module and wire them into the UI.
 * Keeping this file tiny means every dependency is explicit and swappable.
 */

import { ExpressionCalculator } from './calculatorEngine.js';
import { HistoryStore } from './historyStore.js';
import { MemoryStore } from './memoryStore.js';
import { ThemeManager } from './themeManager.js';
import { UIController } from './uiController.js';

document.addEventListener('DOMContentLoaded', () => {
  new UIController({
    calculator: new ExpressionCalculator(),
    history: new HistoryStore(),
    memory: new MemoryStore(),
    theme: new ThemeManager(),
  });
});
