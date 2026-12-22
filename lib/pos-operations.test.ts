import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeOrderItems, computeMergedTablesSummary } from './table-operations';
import {
  addFoodCategory,
  renameFoodCategory,
  removeFoodCategory,
} from './food-categories';
import type { FoodItem, OrderItem } from './types';

function makeOrder(partial: Partial<OrderItem> & { itemId: string; quantity: number; sellingPrice: number }): OrderItem {
  return {
    name: partial.itemId,
    category: 'បាយ និង ឆា',
    costPrice: 5000,
    ...partial,
  };
}

function makeFood(id: string, name: string, category: string): FoodItem {
  return {
    id,
    name,
    category,
    initialLetter: name.charAt(0),
    image: '',
    costPrice: 4000,
    sellingPrice: 10000,
    createdAt: 1,
  };
}

test('mergeOrderItems combines identical lines and preserves distinct notes/prices', () => {
  const target = [makeOrder({ itemId: 'a', quantity: 1, sellingPrice: 10000, note: '' })];
  const src1 = [
    makeOrder({ itemId: 'a', quantity: 2, sellingPrice: 10000, note: '' }),
    makeOrder({ itemId: 'a', quantity: 1, sellingPrice: 10000, note: 'មិនម្ទេស' }),
  ];
  const src2 = [
    makeOrder({ itemId: 'b', quantity: 3, sellingPrice: 5000 }),
    makeOrder({ itemId: 'a', quantity: 1, sellingPrice: 12000, note: '' }),
  ];

  const merged = mergeOrderItems(target, [src1, src2]);
  assert.equal(merged.length, 4);
  assert.equal(merged[0].quantity, 3);
  assert.equal(merged[1].quantity, 1);
  assert.equal(merged[2].quantity, 3);
  assert.equal(merged[3].quantity, 1);
  assert.equal(target[0].quantity, 1);
});

test('computeMergedTablesSummary computes combined totals across 3 tables', () => {
  const orders: Record<string, OrderItem[]> = {
    'តុ ១': [makeOrder({ itemId: 'rice', quantity: 2, sellingPrice: 10000 })],
    'តុ ២': [makeOrder({ itemId: 'rice', quantity: 1, sellingPrice: 10000 })],
    'តុ ៣': [makeOrder({ itemId: 'drink', quantity: 3, sellingPrice: 4000 })],
  };
  const summary = computeMergedTablesSummary(orders, ['តុ ១', 'តុ ២', 'តុ ៣'], 'តុ ១');
  assert.deepEqual(summary.activeSourceTables, ['តុ ២', 'តុ ៣']);
  assert.equal(summary.mergedLineCount, 2);
  assert.equal(summary.mergedDishQty, 6);
  assert.equal(summary.mergedTotalKhr, 42000);
});

test('addFoodCategory validates duplicates and reserved names', () => {
  const base = ['ភេសជ្ជៈ', 'ស៊ុប'];
  assert.equal(addFoodCategory(base, '  ភេសជ្ជៈ ').ok, false);
  assert.equal(addFoodCategory(base, 'ទាំងអស់').ok, false);
  const added = addFoodCategory(base, '  ម្ហូប   អាំង ');
  assert.equal(added.ok, true);
  assert.deepEqual(added.categories, ['ភេសជ្ជៈ', 'ស៊ុប', 'ម្ហូប អាំង']);
});

test('renameFoodCategory updates matching food items and rejects duplicates', () => {
  const cats = ['ភេសជ្ជៈ', 'ស៊ុប', 'ម្ហូបអាំង'];
  const foods = [
    makeFood('f1', 'សាច់គោអាំង', 'ម្ហូបអាំង'),
    makeFood('f2', 'ស៊ុបមាន់', 'ស៊ុប'),
  ];

  assert.equal(renameFoodCategory(cats, foods, 'ម្ហូបអាំង', 'ស៊ុប').ok, false);

  const ok = renameFoodCategory(cats, foods, 'ម្ហូបអាំង', 'សាច់អាំង');
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.categories, ['ភេសជ្ជៈ', 'ស៊ុប', 'សាច់អាំង']);
  assert.equal(ok.updatedFoods?.length, 1);
  assert.equal(ok.updatedFoods?.[0].category, 'សាច់អាំង');
});

test('removeFoodCategory prevents removing last category and reassigns items', () => {
  const foods = [makeFood('f1', 'នំបុ័ង', 'បង្អែម')];
  assert.equal(removeFoodCategory(['បង្អែម'], foods, 'បង្អែម').ok, false);

  const removed = removeFoodCategory(['ភេសជ្ជៈ', 'បង្អែម'], foods, 'បង្អែម', 'ភេសជ្ជៈ');
  assert.equal(removed.ok, true);
  assert.deepEqual(removed.categories, ['ភេសជ្ជៈ']);
  assert.equal(removed.fallbackCategory, 'ភេសជ្ជៈ');
  assert.equal(removed.updatedFoods?.[0].category, 'ភេសជ្ជៈ');
});
