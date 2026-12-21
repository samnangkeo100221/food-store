export interface FoodItem {
  id: string;
  name: string;
  category: string;
  initialLetter: string; // អក្សរដំបូង
  shortCode?: string; // កូដកាត់ (ឧ. "បឆ", "abc")
  image: string; // WebP Data URL or SVG/URL
  costPrice: number; // ថ្លៃដើម
  sellingPrice: number; // ថ្លៃលក់
  createdAt: number;
  updatedAt?: number;
  available?: boolean;
  deleted?: boolean;
}

export type OrderItemStatus = 'new' | 'served';

export interface OrderItem {
  id?: string; // Unique row ID for conflict-safe multi-device sync
  orderId?: string; // Active table order session ID
  tableId?: string; // Table ID
  itemId: string;
  name: string;
  category: string;
  initialLetter: string;
  image: string;
  costPrice: number;
  sellingPrice: number;
  quantity: number;
  note?: string;
  status?: OrderItemStatus; // 'new' = ទើបបន្ថែមថ្មី, 'served' = បានបញ្ជូន/លើកជូនភ្ញៀវរួច
  createdAt?: number;
  updatedAt?: number;
  deviceName?: string;
  deleted?: boolean;
}

export interface RestaurantTable {
  id: string;
  name: string;
  sortOrder: number;
  status: 'vacant' | 'occupied';
  activeOrderId?: string | null;
  updatedAt: number;
  deleted?: boolean;
}

export interface TableOrderSession {
  id: string;
  tableId: string;
  tableName: string;
  status: 'open' | 'paid' | 'cancelled';
  openedAt: number;
  closedAt?: number | null;
  updatedAt: number;
}

export type DiscountType = 'percent' | 'amount';

export interface SaleReceipt {
  id: string;
  invoiceNo: string;
  timestamp: number;
  tableNo: string;
  orderId?: string;
  items: OrderItem[];
  subtotalAmount?: number; // សរុបមុនបញ្ចុះតម្លៃ
  discountType?: DiscountType;
  discountValue?: number;
  discountAmount?: number; // ចំនួនប្រាក់បញ្ចុះតម្លៃ (៛)
  totalAmount: number; // សរុបបុងចុងក្រោយ (ថ្លៃលក់ក្រោយបញ្ចុះ)
  totalCost: number; // សរុបថ្លៃដើម
  totalProfit: number; // សរុបចំណេញ
  cashReceived: number;
  changeAmount: number;
  paymentMethod: 'cash' | 'khqr' | 'card';
  notes?: string;
  deviceName?: string;
  updatedAt?: number;
}

export interface StoreSettings {
  id: string; // 'store_settings'
  storeName: string;
  storeSubtitle: string;
  address: string;
  phone: string;
  khqrImage?: string;
  updatedAt: number;
}

export type SyncEntityType =
  | 'foods'
  | 'restaurant_tables'
  | 'orders'
  | 'order_items'
  | 'receipts';

export interface SyncQueueEntry {
  id?: number;
  entity: SyncEntityType;
  recordId: string;
  action: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

export interface SettingRecord {
  key: string;
  value: unknown;
  updatedAt: number;
}

export type ViewMode = 'pos' | 'food' | 'reports' | 'calculator';

export type CatalogLayout = 'grid' | 'list';

export interface FilterState {
  category: string;
  initialLetter: string;
  searchQuery: string;
}
