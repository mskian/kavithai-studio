import assert from 'node:assert/strict';
import { clean, wordCount, fitQuote, normalizeLineHeight } from '../src/quote.ts';
assert.equal(wordCount('தமிழ் கவிதை\nவாழ்க்கை'), 3);
assert.equal(wordCount('தமிழ் '.repeat(600)), 600);
assert.equal(clean('அ\r\nஆ\u0000'), 'அ\nஆ');
const context = { font: '', measureText(text) { return { width: [...text].length * Number(this.font.match(/\d+/)[0]) / 2 }; } };
const result = fitQuote(context, 'தமிழ் கவிதை\nவாழ்க்கை', 300, 200, 48, n => `${n}px Tamil`);
assert.equal(result.fits, true);
assert.equal(result.rows.length, 2);
assert.equal(fitQuote(context, 'தமிழ்\n'.repeat(600), 100, 100, 48, n => `${n}px Tamil`).fits, false);
console.log('Quote tests passed');

assert.equal(fitQuote(context, "தமிழ்", 900, 900, 100, n => `${n}px Tamil`, false).size, 100);
assert.equal(fitQuote(context, "தமிழ்", 10, 10, 100, n => `${n}px Tamil`, false).fits, false);

assert.equal(normalizeLineHeight(""), 1.4);
assert.equal(normalizeLineHeight(Infinity), 1.4);
assert.equal(normalizeLineHeight(0), 1);
assert.equal(normalizeLineHeight(9), 2.5);
assert.equal(normalizeLineHeight(1.66), 1.7);
assert.equal(fitQuote(context, "தமிழ்\nகவிதை", 900, 900, 52, n => `${n}px Tamil`, false, 2).step, 104);
assert.equal(fitQuote(context, "தமிழ்\nகவிதை", 900, 150, 52, n => `${n}px Tamil`, false, 2).fits, false);
