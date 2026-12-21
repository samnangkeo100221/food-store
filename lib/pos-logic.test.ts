import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateOrderTotals,
  computeProfitMargin,
  dedupeReceipts,
  filterAndSortFoods,
  isValidBranchId,
  mergeOrderItems,
} from './pos-logic';
import { formatKHR, formatUSD, KHR_PER_USD } from './data';
import type { FoodItem, OrderItem, SaleReceipt } from './types';

test('isValidBranchId strictly accepts shop2 and shop3 only', () => {
  assert.equal(isValidBranchId('shop2'), true);
  assert.equal(isValidBranchId('shop3'), true);
  assert.equal(isValidBranchId('shop1'), false);
  assert.equal(isValidBranchId('owner'), false);
  assert.equal(isValidBranchId(null), false);
});

test('currency helpers convert at 1$ = 4,100 KHR', () => {
  assert.equal(KHR_PER_USD, 4100);
  assert.equal(formatKHR(4100), '4,100 ៛');
  assert.equal(formatUSD(4100), '$1.00');
  assert.equal(formatUSD(8200), '$2.00');
});

test('calculateOrderTotals computes revenue, cost, profit, and quantity', () => {
  const items: OrderItem[] = [
    {
      itemId: 'f1',
      name: 'បាយឆា',
      category: 'បាយ និង ឆា',
      initialLetter: 'ប',
      image: '',
      costPrice: 8000,
      sellingPrice: 14000,
      quantity: 2,
    },
    {
      itemId: 'f2',
      name: 'កាហ្វេ',
      category: 'ភេសជ្ជៈ',
      initialLetter: 'ក',
      image: '',
      costPrice: 2000,
      sellingPrice: 5000,
      quantity: 1,
    },
  ];
  const result = calculateOrderTotals(items);
  assert.equal(result.totalAmount, 33000);
  assert.equal(result.totalCost, 18000);
  assert.equal(result.totalProfit, 15000);
  assert.equal(result.totalQty, 3);
});

test('mergeOrderItems combines matching items and preserves distinct notes or prices', () => {
  const base: OrderItem = {
    itemId: 'f1',
    name: 'បាយឆា',
    category: 'បាយ និង ឆា',
    initialLetter: 'ប',
    image: '',
    costPrice: 8000,
    sellingPrice: 14000,
    quantity: 1,
  };
  const merged = mergeOrderItems(
    [base],
    [
      { ...base, quantity: 2 },
      { ...base, quantity: 1, note: 'ហឹរតិច' },
      { ...base, quantity: 1, sellingPrice: 16000 },
    ]
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0].quantity, 3);
  assert.equal(merged[1].note, 'ហឹរតិច');
  assert.equal(merged[2].sellingPrice, 16000);
});

test('filterAndSortFoods sorts prefix matches before substring matches', () => {
  const foods: FoodItem[] = [
    {
      id: '1',
      name: 'ឆាសាច់គោ',
      category: 'បាយ និង ឆា',
      initialLetter: 'ឆ',
      image: '',
      costPrice: 5000,
      sellingPrice: 10000,
      createdAt: 1,
      available: true,
    },
    {
      id: '2',
      name: 'បាយឆាសាច់គោ',
      category: 'បាយ និង ឆា',
      initialLetter: 'ប',
      image: '',
      costPrice: 5000,
      sellingPrice: 10000,
      createdAt: 1,
      available: true,
    },
  ];
  const sorted = filterAndSortFoods(foods, { searchQuery: 'បាយ' });
  assert.equal(sorted.length, 2);
  assert.equal(sorted[0].id, '2');

  const prefix = filterAndSortFoods(foods, { searchQuery: 'ឆា' });
  assert.equal(prefix[0].id, '1');
});

test('dedupeReceipts removes duplicate ids and sorts newest first', () => {
  const r1: SaleReceipt = {
    id: 'r1',
    invoiceNo: 'INV-1',
    timestamp: 1000,
    tableNo: 'តុ ១',
    items: [],
    totalAmount: 10000,
    totalCost: 5000,
    totalProfit: 5000,
    cashReceived: 10000,
    changeAmount: 0,
    paymentMethod: 'cash',
  };
  const r2: SaleReceipt = { ...r1, id: 'r2', invoiceNo: 'INV-2', timestamp: 2000 };
  const r1Newer: SaleReceipt = { ...r1, timestamp: 1500 };

  const deduped = dedupeReceipts([r1, r2, r1Newer]);
  assert.equal(deduped.length, 2);
  assert.equal(deduped[0].id, 'r2');
  assert.equal(deduped[1].timestamp, 1500);
});

test('computeProfitMargin handles zero selling price cleanly', () => {
  const margin = computeProfitMargin(5000, 10000);
  assert.deepEqual(margin, { profit: 5000, marginPercent: 50 });
  assert.deepEqual(computeProfitMargin(5000, 0), { profit: -5000, marginPercent: 0 });
});

test('normalizeExchangeRate validates editable KHR-per-USD rates and formatUSD supports custom rates', async () => {
  const { normalizeExchangeRate } = await import('./pos-logic');
  assert.equal(normalizeExchangeRate(4000), 4000);
  assert.equal(normalizeExchangeRate('4250.6'), 4251);
  assert.equal(normalizeExchangeRate(0), 4100);
  assert.equal(normalizeExchangeRate(-500), 4100);
  assert.equal(normalizeExchangeRate('abc'), 4100);
  assert.equal(formatUSD(4000, 4000), '$1.00');
  assert.equal(formatUSD(8400, 4200), '$2.00');
});

test('initial food items and receipts contain no sample data', async () => {
  const { INITIAL_FOOD_ITEMS, INITIAL_SALES_RECEIPTS, createInitialBranchReceipts } = await import('./data');
  assert.equal(INITIAL_FOOD_ITEMS.length, 0);
  assert.equal(INITIAL_SALES_RECEIPTS.length, 0);
  assert.equal(createInitialBranchReceipts('shop2').length, 0);
  assert.equal(createInitialBranchReceipts('shop3').length, 0);
});
