'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const f = require('../src/finance-utils');

test('converts EGP major units to integer piasters', () => {
  assert.equal(f.toMinorUnits('10.50'), 1050);
  assert.equal(f.toMinorUnits(0.01), 1);
  assert.throws(() => f.toMinorUnits(0), /invalid-amount/);
});
test('calculates commission excluding shipping at 10%', () => {
  assert.equal(f.commissionMinor(10000), 1000);
  assert.equal(f.commissionMinor(1999), 200);
});
test('calculates cashback at 1%', () => {
  assert.equal(f.cashbackMinor(10000), 100);
  assert.equal(f.cashbackMinor(99), 0);
});
test('settlement windows follow the approved Rafeeq 6.0 matrix', () => {
  assert.equal(f.settlementDays('store'), 14);
  assert.equal(f.settlementDays('pharmacy'), 3);
  assert.equal(f.settlementDays('clinic'), 3);
  assert.equal(f.settlementDays('hospital'), 3);
});

test('seller receives full delivery fee and commission is calculated on subtotal only', () => {
  assert.equal(f.sellerNetMinor(10000, 2500), 11500);
  assert.equal(f.sellerNetMinor(1999, 100), 1899);
});
