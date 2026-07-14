/**
 * uiController.js
 * Wires the DOM to the calculator engine + stores. This is the only module
 * that touches `document` - everything else is pure logic, which keeps the
 * app easy to test and extend (e.g. swap this file for a React/Vue view
 * without touching calculatorEngine.js, historyStore.js, etc).
 */

import { formatNumber, toDisplayExpression } from './utils.js';

const KEY_TO_ACTION = {
  '0': ['number', '0'], '1': ['number', '1'], '2': ['number', '2'], '3': ['number', '3'],
  '4': ['number', '4'], '5': ['number', '5'], '6': ['number', '6'], '7': ['number', '7'],
  '8': ['number', '8'], '9': ['number', '9'],
  '.': ['decimal'], ',': ['decimal'],
  '+': ['operator', '+'], '-': ['operator', '-'], '*': ['operator', '*'], '/': ['operator', '/'],
  '^': ['operator', '^'],
  '%': ['percent'],
  '(': ['paren', 'open'], ')': ['paren', 'close'],
  Enter: ['equals'], '=': ['equals'],
  Backspace: ['backspace'],
  Delete: ['clear'],
  Escape: ['all-clear'],
};

export class UIController {
  constructor({ calculator, history, memory, theme }) {
    this.calc = calculator;
    this.history = history;
    this.memory = memory;
    this.theme = theme;

    this._cacheDom();
    this._bindEvents();
    this._renderTheme();
    this._renderHistory();
    this.render();
  }

  _cacheDom() {
    this.el = {
      app: document.getElementById('calculator'),
      expression: document.getElementById('expression'),
      result: document.getElementById('result'),
      memoryIndicator: document.getElementById('memoryIndicator'),
      keypad: document.getElementById('keypad'),
      copyBtn: document.getElementById('copyBtn'),
      copyToast: document.getElementById('copyToast'),
      themeToggle: document.getElementById('themeToggle'),
      sciToggle: document.getElementById('sciToggle'),
      historyToggle: document.getElementById('historyToggle'),
      historyPanel: document.getElementById('historyPanel'),
      historyList: document.getElementById('historyList'),
      clearHistory: document.getElementById('clearHistory'),
      closeHistory: document.getElementById('closeHistory'),
      overlay: document.getElementById('overlay'),
    };
  }

  _bindEvents() {
    this.el.keypad.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      this._handleAction(btn.dataset.action, btn.dataset.value);
      this._flashButton(btn);
    });

    document.addEventListener('keydown', (e) => this._handleKeydown(e));

    this.el.copyBtn.addEventListener('click', () => this._copyResult());
    this.el.themeToggle.addEventListener('click', () => this._renderTheme(this.theme.toggle()));
    this.el.sciToggle.addEventListener('click', () => this._toggleScientific());

    this.el.historyToggle.addEventListener('click', () => this._toggleHistoryPanel(true));
    this.el.closeHistory.addEventListener('click', () => this._toggleHistoryPanel(false));
    this.el.overlay.addEventListener('click', () => this._toggleHistoryPanel(false));
    this.el.clearHistory.addEventListener('click', () => {
      this.history.clear();
      this._renderHistory();
    });

    this.el.historyList.addEventListener('click', (e) => {
      const item = e.target.closest('li[data-value]');
      if (!item) return;
      this.calc.inputValue(Number(item.dataset.value));
      this.render();
      this._toggleHistoryPanel(false);
    });
  }

  _handleKeydown(e) {
    const mapped = KEY_TO_ACTION[e.key];
    if (!mapped) return;
    e.preventDefault();
    const [action, value] = mapped;
    this._handleAction(action, value);

    const selector = value
      ? `button[data-action="${action}"][data-value="${value}"]`
      : `button[data-action="${action}"]`;
    const btn = this.el.keypad.querySelector(selector);
    if (btn) this._flashButton(btn);
  }

  _handleAction(action, value) {
    switch (action) {
      case 'number': this.calc.inputDigit(value); break;
      case 'decimal': this.calc.inputDecimal(); break;
      case 'operator': this.calc.inputOperator(value); break;
      case 'percent': this.calc.inputPercent(); break;
      case 'sign': this.calc.inputSign(); break;
      case 'paren': this.calc.inputParen(value); break;
      case 'backspace': this.calc.backspace(); break;
      case 'clear': this.calc.clearEntry(); break;
      case 'all-clear': this.calc.allClear(); break;
      case 'function':
        if (value === 'square') this.calc.inputSquare();
        else this.calc.inputFunction(value);
        break;
      case 'memory': this._handleMemory(value); break;
      case 'constant': this.calc.inputValue(value === 'pi' ? Math.PI : Math.E); break;
      case 'equals': this._handleEquals(); break;
      default: return;
    }
    this.render();
  }

  _handleEquals() {
    const before = this.calc.expression;
    const outcome = this.calc.evaluate();
    if (outcome.ok && before.trim() !== '') {
      this.history.add(toDisplayExpression(outcome.expression), outcome.value);
      this._renderHistory();
      this._pulseResult();
    } else if (!outcome.ok) {
      this._shakeDisplay();
    }
  }

  _handleMemory(action) {
    const current = this.calc.preview() ?? 0;
    switch (action) {
      case 'mc': this.memory.clear(); break;
      case 'mr': this.calc.inputValue(this.memory.recall()); break;
      case 'm-plus': this.memory.add(current); break;
      case 'm-minus': this.memory.subtract(current); break;
      default: break;
    }
  }

  // -- Rendering -------------------------------------------------------

  render() {
    const { calc } = this;

    if (calc.isError) {
      this.el.expression.textContent = calc.expression ? toDisplayExpression(calc.expression) : '';
      this.el.result.textContent = calc.errorMessage || 'Error';
      this.el.app.classList.add('has-error');
    } else {
      this.el.app.classList.remove('has-error');
      this.el.expression.textContent = toDisplayExpression(calc.expression);
      const preview = calc.preview();
      this.el.result.textContent = calc.expression === '' ? '0' : formatNumber(preview ?? 0);
    }

    this.el.memoryIndicator.classList.toggle('is-visible', this.memory.hasValue);
  }

  _renderHistory() {
    const entries = this.history.getAll();
    this.el.historyList.innerHTML = '';

    if (entries.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'history-empty';
      empty.textContent = 'No calculations yet';
      this.el.historyList.appendChild(empty);
      return;
    }

    for (const entry of entries) {
      const li = document.createElement('li');
      li.dataset.value = String(entry.result);
      li.innerHTML = `
        <span class="history-expr">${entry.expression}</span>
        <span class="history-result">= ${formatNumber(entry.result)}</span>
      `;
      this.el.historyList.appendChild(li);
    }
  }

  _renderTheme(theme = this.theme.theme) {
    this.el.themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  _toggleScientific() {
    const active = this.el.app.classList.toggle('calculator--scientific');
    this.el.sciToggle.classList.toggle('is-active', active);
    this.el.sciToggle.setAttribute('aria-pressed', String(active));
  }

  _toggleHistoryPanel(open) {
    this.el.historyPanel.classList.toggle('is-open', open);
    this.el.overlay.classList.toggle('is-visible', open);
  }

  async _copyResult() {
    const text = this.el.result.textContent;
    try {
      await navigator.clipboard.writeText(text);
      this._showToast('Copied!');
    } catch {
      this._showToast('Copy failed');
    }
  }

  _showToast(message) {
    const toast = this.el.copyToast;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1400);
  }

  _pulseResult() {
    this.el.result.classList.remove('pulse');
    // Force reflow so the animation can restart if triggered again quickly.
    void this.el.result.offsetWidth;
    this.el.result.classList.add('pulse');
  }

  _shakeDisplay() {
    const display = this.el.result.closest('.display');
    display.classList.remove('shake');
    void display.offsetWidth;
    display.classList.add('shake');
  }

  _flashButton(btn) {
    btn.classList.add('is-flashed');
    setTimeout(() => btn.classList.remove('is-flashed'), 150);
  }
}
