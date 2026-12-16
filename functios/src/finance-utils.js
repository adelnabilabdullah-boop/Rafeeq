'use strict';

const FEE_BPS = 1000;       // 10% on product/service value, excluding delivery.
const CASHBACK_BPS = 100;   // 1% on successfully released/paid eligible transactions.
const LEGAL_FEE_MINOR = 10000; // EGP 100.00 default legal consultation fee.
const SETTLEMENT_DAYS = Object.freeze({ store: 14, pharmacy: 3, clinic: 3, hospital: 3, host: 14, rescuer: 14 });

function toMinorUnits(amountMajor) {
  const n = Number(amountMajor);
  if (!Number.isFinite(n) || n <= 0 || n > 100000000) throw new Error('invalid-amount');
  return Math.round((n + Number.EPSILON) * 100);
}
function commissionMinor(baseMinor, feeBps = FEE_BPS) {
  if (!Number.isSafeInteger(baseMinor) || baseMinor < 0) throw new Error('invalid-base');
  return Math.round(baseMinor * feeBps / 10000);
}
function sellerNetMinor(subtotalMinor, shippingMinor, feeBps = FEE_BPS) {
  if (!Number.isSafeInteger(subtotalMinor) || subtotalMinor < 0 || !Number.isSafeInteger(shippingMinor) || shippingMinor < 0) throw new Error('invalid-base');
  return subtotalMinor - commissionMinor(subtotalMinor, feeBps) + shippingMinor;
}
function cashbackMinor(paidMinor, cashbackBps = CASHBACK_BPS) {
  if (!Number.isSafeInteger(paidMinor) || paidMinor < 0) throw new Error('invalid-base');
  return Math.floor(paidMinor * cashbackBps / 10000);
}
function settlementDays(providerType) {
  return SETTLEMENT_DAYS[providerType] || 14;
}
function addDays(date, days) {
  const result = new Date(date.getTime());
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}
function formatEgp(minor) {
  if (!Number.isSafeInteger(minor)) throw new Error('invalid-minor-units');
  return (minor / 100).toFixed(2);
}
module.exports = { FEE_BPS, CASHBACK_BPS, LEGAL_FEE_MINOR, SETTLEMENT_DAYS, toMinorUnits, commissionMinor, sellerNetMinor, cashbackMinor, settlementDays, addDays, formatEgp };
