'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FoodItem,
  OrderItem,
  RestaurantTable,
  SaleReceipt,
  StoreSettings,
} from '@/lib/types';
import { formatKHR, generateId } from '@/lib/data';
import { getDeviceName } from '@/lib/db';
import { MenuScope } from '@/lib/searchUtils';
import TableBar from './pos/TableBar';
import MenuCatalog, { MenuCatalogToolbar } from './pos/MenuCatalog';
import SalesCard, { COMMON_ORDER_NOTES, toggleNoteChip } from './pos/SalesCard';
import BillTable from './pos/BillTable';
import CheckoutModal, { CheckoutConfirmPayload } from './pos/CheckoutModal';
import QuickSearchModal from './pos/QuickSearchModal';
import { Check, StickyNote, X } from 'lucide-react';

interface POSViewProps {
  foodItems: FoodItem[];
  tables: RestaurantTable[];
  ordersByTableId: Record<string, OrderItem[]>;
  activeTableId: string;
  storeSettings: StoreSettings;
  popularityMap?: Record<string, number>;
  onSelectTable: (tableId: string) => void;
  onAddTable: (tableName: string) => void;
  onDeleteTable: (tableId: string) => void;
  onTransferTable: (fromTableId: string, toTableId: string) => void;
  onAddOrUpdateOrderItem: (
    tableId: string,
    item: Omit<OrderItem, 'orderId' | 'tableId'> & { id?: string }
  ) => void;
  onUpdateOrderItemNote: (orderItemId: string, note: string | undefined) => void;
  onToggleOrderItemServed: (orderItemId: string) => void;
  onMarkAllTableItemsServed: (tableId: string) => void;
  onDeleteOrderItem: (tableId: string, orderItemId: string) => void;
  onClearTableOrder: (tableId: string) => void;
  onCompleteSale: (
    tableId: string,
    receipt: SaleReceipt,
    showModal?: boolean
  ) => void;
  onOpenStoreSettings: () => void;
}

export default function POSView({
  foodItems,
  tables,
  ordersByTableId,
  activeTableId,
  storeSettings,
  popularityMap = {},
  onSelectTable,
  onAddTable,
  onDeleteTable,
  onTransferTable,
  onAddOrUpdateOrderItem,
  onUpdateOrderItemNote,
  onToggleOrderItemServed,
  onMarkAllTableItemsServed,
  onDeleteOrderItem,
  onClearTableOrder,
  onCompleteSale,
  onOpenStoreSettings,
}: POSViewProps) {
  const activeTable = useMemo(
    () => tables.find((t) => t.id === activeTableId) || tables[0],
    [tables, activeTableId]
  );

  const currentTableId = activeTable?.id || 'table-1';
  const currentTableName = activeTable?.name || 'តុ ១';

  const currentTableOrders: OrderItem[] = useMemo(
    () => ordersByTableId[currentTableId] || [],
    [ordersByTableId, currentTableId]
  );

  // Toast feedback
  const [resetTableSuccessMsg, setResetTableSuccessMsg] = useState<string | null>(null);

  // Catalog state & fast search filters
  const [isCatalogCollapsed, setIsCatalogCollapsed] = useState(false);
  const [menuScope, setMenuScope] = useState<MenuScope>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('ទាំងអស់');
  const [selectedInitialLetter, setSelectedInitialLetter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Dedicated Ultra-Fast Quick Search Overlay
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [quickSearchScope, setQuickSearchScope] = useState<MenuScope>('all');

  // Active sales card state
  const [activeFood, setActiveFood] = useState<FoodItem | null>(null);
  const [editingOrderItemId, setEditingOrderItemId] = useState<string | null>(null);
  const [activeQuantity, setActiveQuantity] = useState<number>(1);
  const [activeNote, setActiveNote] = useState<string>('');
  const [isNewQuantityInput, setIsNewQuantityInput] = useState<boolean>(true);

  // Quick item note modal state
  const [noteModalItem, setNoteModalItem] = useState<OrderItem | null>(null);
  const [noteModalText, setNoteModalText] = useState<string>('');

  // Checkout modal
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);

  const salesCardRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut: "/" or Ctrl+K / Cmd+K opens ultra-fast search instantly
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (isCheckoutModalOpen || noteModalItem) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSearchScope(menuScope);
        setIsQuickSearchOpen(true);
        return;
      }

      if (!isTyping && e.key === '/') {
        e.preventDefault();
        setQuickSearchScope(menuScope);
        setIsQuickSearchOpen(true);
      }
    };

    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [isCheckoutModalOpen, noteModalItem, menuScope]);

  // Totals for active table
  const totalAmount = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0),
    [currentTableOrders]
  );
  const totalCost = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.costPrice * it.quantity, 0),
    [currentTableOrders]
  );
  const totalProfit = useMemo(() => totalAmount - totalCost, [totalAmount, totalCost]);

  // Keypad handlers
  const handleKeypadPress = (digit: string) => {
    if (isNewQuantityInput) {
      if (digit === '0' || digit === '00') {
        setActiveQuantity(1);
      } else {
        const val = parseInt(digit, 10);
        if (!isNaN(val) && val > 0) {
          setActiveQuantity(val);
          setIsNewQuantityInput(false);
        }
      }
    } else {
      const currentStr = activeQuantity.toString();
      if (currentStr.length < 4) {
        const newStr = currentStr + digit;
        const val = parseInt(newStr, 10);
        if (!isNaN(val) && val > 0) {
          setActiveQuantity(val);
        }
      }
    }
  };

  const handleKeypadBackspace = () => {
    const currentStr = activeQuantity.toString();
    if (currentStr.length > 1) {
      const newStr = currentStr.slice(0, -1);
      const val = parseInt(newStr, 10);
      setActiveQuantity(isNaN(val) || val < 1 ? 1 : val);
    } else {
      setActiveQuantity(1);
      setIsNewQuantityInput(true);
    }
  };

  const handleKeypadClear = () => {
    setActiveQuantity(1);
    setIsNewQuantityInput(true);
  };

  const handleDecreaseQuantity = () => {
    setActiveQuantity((q) => Math.max(1, q - 1));
    setIsNewQuantityInput(false);
  };

  const handleIncreaseQuantity = () => {
    setActiveQuantity((q) => q + 1);
    setIsNewQuantityInput(false);
  };

  // Select a dish from catalog (adds a fresh conflict-safe row or edits matching unserved row if desired)
  const handleSelectDish = (food: FoodItem) => {
    setActiveFood(food);
    // Start a fresh line entry by default so multiple staff can add items conflict-free
    setEditingOrderItemId(null);
    setActiveQuantity(1);
    setActiveNote('');
    setIsNewQuantityInput(true);

    // Auto collapse catalog after choosing a dish
    setIsCatalogCollapsed(true);

    setTimeout(() => {
      salesCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  // Instant 1-tap +1 quick-add straight into the active table bill (0ms optimistic)
  const handleQuickAddOne = (food: FoodItem) => {
    const now = Date.now();
    onAddOrUpdateOrderItem(currentTableId, {
      itemId: food.id,
      name: food.name,
      category: food.category,
      initialLetter: food.initialLetter,
      image: food.image,
      costPrice: food.costPrice,
      sellingPrice: food.sellingPrice,
      quantity: 1,
      status: 'new',
      createdAt: now,
      updatedAt: now,
      deviceName: getDeviceName(),
    });
  };

  const handleSaveActiveToBill = () => {
    if (!activeFood || activeQuantity <= 0) return;

    const trimmedNote = activeNote.trim() || undefined;
    const now = Date.now();

    onAddOrUpdateOrderItem(currentTableId, {
      id: editingOrderItemId || undefined,
      itemId: activeFood.id,
      name: activeFood.name,
      category: activeFood.category,
      initialLetter: activeFood.initialLetter,
      image: activeFood.image,
      costPrice: activeFood.costPrice,
      sellingPrice: activeFood.sellingPrice,
      quantity: activeQuantity,
      note: trimmedNote,
      status: editingOrderItemId ? undefined : 'new',
      createdAt: now,
      updatedAt: now,
      deviceName: getDeviceName(),
    });

    // Reset editing state after saving so next tap adds cleanly
    setEditingOrderItemId(null);
    setActiveQuantity(1);
    setActiveNote('');
    setIsNewQuantityInput(true);
  };

  const handleRemoveActiveFromBill = () => {
    if (!editingOrderItemId) return;
    onDeleteOrderItem(currentTableId, editingOrderItemId);
    setActiveFood(null);
    setEditingOrderItemId(null);
    setActiveQuantity(1);
    setActiveNote('');
    setIsNewQuantityInput(true);
  };

  const handleEditBillItem = (item: OrderItem) => {
    const foundFood = foodItems.find((f) => f.id === item.itemId) || {
      id: item.itemId,
      name: item.name,
      category: item.category,
      initialLetter: item.initialLetter,
      image: item.image,
      costPrice: item.costPrice,
      sellingPrice: item.sellingPrice,
      createdAt: item.createdAt || 0,
    };
    setActiveFood(foundFood);
    setEditingOrderItemId(item.id || null);
    setActiveQuantity(item.quantity);
    setActiveNote(item.note || '');
    setIsNewQuantityInput(true);

    salesCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleOpenItemNoteModal = (item: OrderItem) => {
    setNoteModalItem(item);
    setNoteModalText(item.note || '');
  };

  const handleSaveItemNoteModal = () => {
    if (!noteModalItem?.id) return;
    const trimmed = noteModalText.trim() || undefined;
    onUpdateOrderItemNote(noteModalItem.id, trimmed);
    if (editingOrderItemId === noteModalItem.id) {
      setActiveNote(trimmed || '');
    }
    setNoteModalItem(null);
    setNoteModalText('');
  };

  const handleClearItemNoteModal = () => {
    if (!noteModalItem?.id) return;
    onUpdateOrderItemNote(noteModalItem.id, undefined);
    if (editingOrderItemId === noteModalItem.id) {
      setActiveNote('');
    }
    setNoteModalItem(null);
    setNoteModalText('');
  };

  const handleClearCurrentTableBill = () => {
    if (currentTableOrders.length === 0) return;
    if (confirm(`តើលោកអ្នកពិតជាចង់សំអាតបញ្ជីកុម្ម៉ង់សម្រាប់ "${currentTableName}" នេះមែនទេ?`)) {
      onClearTableOrder(currentTableId);
      setActiveFood(null);
      setEditingOrderItemId(null);
    }
  };

  const handleResetTableNewGuest = (targetTableId: string = currentTableId) => {
    const targetTable = tables.find((t) => t.id === targetTableId);
    const targetName = targetTable?.name || currentTableName;
    const items = ordersByTableId[targetTableId] || [];

    if (items.length === 0) {
      setResetTableSuccessMsg(
        `តុ "${targetName}" ទំនេរស្រាប់ហើយ! លោកអ្នកអាចចាប់ផ្ដើមជ្រើសរើសមុខម្ហូប និងបញ្ចូលការកុម្ម៉ង់សម្រាប់ភ្ញៀវថ្មីនៅតុនេះបានភ្លាមៗ។`
      );
      setTimeout(() => setResetTableSuccessMsg(null), 4000);
      return;
    }

    if (currentTableId !== targetTableId) {
      onSelectTable(targetTableId);
    }

    setIsCheckoutModalOpen(true);
  };

  const handleConfirmCheckout = (payload: CheckoutConfirmPayload) => {
    if (currentTableOrders.length === 0) return;

    const now = Date.now();
    const netProfit = payload.finalTotal - totalCost;

    const receipt: SaleReceipt = {
      id: generateId('rec'),
      invoiceNo: `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
        100 + Math.random() * 900
      )}`,
      timestamp: now,
      tableNo: currentTableName,
      orderId: activeTable?.activeOrderId || undefined,
      items: currentTableOrders.map((it) => ({ ...it })),
      subtotalAmount: payload.subtotalAmount,
      discountType: payload.discountType,
      discountValue: payload.discountValue,
      discountAmount: payload.discountAmount,
      totalAmount: payload.finalTotal,
      totalCost,
      totalProfit: netProfit,
      cashReceived: payload.cashReceived,
      changeAmount: payload.changeAmount,
      paymentMethod: payload.paymentMethod,
      deviceName: getDeviceName(),
      updatedAt: now,
    };

    onCompleteSale(currentTableId, receipt, payload.showReceiptModal);
    setIsCheckoutModalOpen(false);
    setActiveFood(null);
    setEditingOrderItemId(null);

    setResetTableSuccessMsg(
      `តុ "${currentTableName}" បានគិតលុយរួចរាល់ (${formatKHR(
        payload.finalTotal
      )})! តុត្រឡប់ជាទំនេរពណ៌បៃតងភ្លាមសម្រាប់ភ្ញៀវថ្មី។`
    );
    setTimeout(() => setResetTableSuccessMsg(null), 5000);
  };

  const handleTransferWithToast = (fromTableId: string, toTableId: string) => {
    const fromName = tables.find((t) => t.id === fromTableId)?.name || '';
    const toName = tables.find((t) => t.id === toTableId)?.name || '';
    onTransferTable(fromTableId, toTableId);
    setActiveFood(null);
    setEditingOrderItemId(null);
    setResetTableSuccessMsg(`បានផ្ទេរការកុម្ម៉ង់ពី "${fromName}" ទៅ "${toName}" រួចរាល់!`);
    setTimeout(() => setResetTableSuccessMsg(null), 4000);
  };

  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-5 py-2.5 sm:py-4 space-y-3 sm:space-y-4">
      {/* 1. HORIZONTAL TABLE TABS BAR */}
      <TableBar
        tables={tables}
        ordersByTableId={ordersByTableId}
        activeTableId={currentTableId}
        resetTableSuccessMsg={resetTableSuccessMsg}
        onDismissSuccessMsg={() => setResetTableSuccessMsg(null)}
        onSelectTable={(tblId) => {
          onSelectTable(tblId);
          setActiveFood(null);
          setEditingOrderItemId(null);
        }}
        onAddTable={onAddTable}
        onDeleteTable={onDeleteTable}
        onTransferTable={handleTransferWithToast}
        onResetTableNewGuest={handleResetTableNewGuest}
      />

      {/* 2. SCOPE (FOOD/DRINK/POPULAR) + CATEGORIES + COMPACT FAST SEARCH + INITIAL LETTER TOOLBAR */}
      <MenuCatalogToolbar
        foodItems={foodItems}
        menuScope={menuScope}
        selectedCategory={selectedCategory}
        selectedInitialLetter={selectedInitialLetter}
        searchQuery={searchQuery}
        isCatalogCollapsed={isCatalogCollapsed}
        onSelectScope={setMenuScope}
        onSelectCategory={setSelectedCategory}
        onSelectInitialLetter={setSelectedInitialLetter}
        onSearchQueryChange={setSearchQuery}
        onOpenQuickSearch={(scope) => {
          setQuickSearchScope(scope || menuScope);
          setIsQuickSearchOpen(true);
        }}
        onToggleCollapse={() => setIsCatalogCollapsed((prev) => !prev)}
      />

      {/* 3. MAIN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {!isCatalogCollapsed && (
          <MenuCatalog
            foodItems={foodItems}
            currentTableOrders={currentTableOrders}
            activeFoodId={activeFood?.id || null}
            menuScope={menuScope}
            selectedCategory={selectedCategory}
            selectedInitialLetter={selectedInitialLetter}
            searchQuery={searchQuery}
            popularityMap={popularityMap}
            onSelectDish={handleSelectDish}
            onQuickAddOne={handleQuickAddOne}
            onResetFilters={() => {
              setMenuScope('all');
              setSelectedCategory('ទាំងអស់');
              setSelectedInitialLetter('');
              setSearchQuery('');
            }}
          />
        )}

        <div
          className={`${
            isCatalogCollapsed ? 'lg:col-span-12' : 'lg:col-span-5 xl:col-span-5'
          } space-y-4`}
        >
          {/* Active Sales Card */}
          <SalesCard
            salesCardRef={salesCardRef}
            currentTableName={currentTableName}
            activeFood={activeFood}
            activeQuantity={activeQuantity}
            activeNote={activeNote}
            editingOrderItemId={editingOrderItemId}
            isCatalogCollapsed={isCatalogCollapsed}
            onCloseCard={() => {
              setActiveFood(null);
              setEditingOrderItemId(null);
            }}
            onOpenCatalog={() => setIsCatalogCollapsed(false)}
            onQuantityChange={setActiveQuantity}
            onSetIsNewQuantityInput={setIsNewQuantityInput}
            onKeypadPress={handleKeypadPress}
            onKeypadBackspace={handleKeypadBackspace}
            onKeypadClear={handleKeypadClear}
            onDecreaseQuantity={handleDecreaseQuantity}
            onIncreaseQuantity={handleIncreaseQuantity}
            onNoteChange={setActiveNote}
            onSaveToBill={handleSaveActiveToBill}
            onRemoveFromBill={handleRemoveActiveFromBill}
          />

          {/* Bill Table with New/Served badges */}
          <BillTable
            currentTableName={currentTableName}
            orders={currentTableOrders}
            editingOrderItemId={editingOrderItemId}
            totalAmount={totalAmount}
            totalProfit={totalProfit}
            onResetTableNewGuest={() => handleResetTableNewGuest(currentTableId)}
            onClearBill={handleClearCurrentTableBill}
            onToggleItemServed={(item) => item.id && onToggleOrderItemServed(item.id)}
            onMarkAllServed={() => onMarkAllTableItemsServed(currentTableId)}
            onOpenNoteModal={handleOpenItemNoteModal}
            onEditItem={handleEditBillItem}
            onDeleteItem={(orderItemId) => {
              onDeleteOrderItem(currentTableId, orderItemId);
              if (editingOrderItemId === orderItemId) {
                setActiveFood(null);
                setEditingOrderItemId(null);
              }
            }}
            onOpenCheckout={() => {
              if (currentTableOrders.length > 0) {
                setIsCheckoutModalOpen(true);
              }
            }}
          />
        </div>
      </div>

      {/* Checkout Modal with Discount (% / ៛) & Uploaded KHQR */}
      {isCheckoutModalOpen && (
        <CheckoutModal
          isOpen={isCheckoutModalOpen}
          currentTableName={currentTableName}
          subtotalAmount={totalAmount}
          storeSettings={storeSettings}
          onClose={() => setIsCheckoutModalOpen(false)}
          onOpenStoreSettings={() => {
            setIsCheckoutModalOpen(false);
            onOpenStoreSettings();
          }}
          onConfirm={handleConfirmCheckout}
        />
      )}

      {/* Ultra-Fast Quick Search & 1-Tap Order Overlay */}
      {isQuickSearchOpen && (
        <QuickSearchModal
          key={`quick-search-${quickSearchScope}`}
          isOpen={isQuickSearchOpen}
          currentTableName={currentTableName}
          foodItems={foodItems}
          currentTableOrders={currentTableOrders}
          popularityMap={popularityMap}
          initialScope={quickSearchScope}
          onClose={() => setIsQuickSearchOpen(false)}
          onQuickAddOne={handleQuickAddOne}
          onSelectForDetails={handleSelectDish}
        />
      )}

      {/* Quick Item Note Modal */}
      {noteModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 dark:bg-black/85 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="relative w-full max-w-md bg-white dark:bg-neutral-900 border border-stone-200 dark:border-neutral-700 rounded-2xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 my-auto">
            <div className="flex items-center justify-between border-b border-stone-200 dark:border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <StickyNote className="w-5 h-5 text-amber-600 dark:text-amber-500 shrink-0" />
                <div>
                  <h3 className="text-base font-bold text-stone-900 dark:text-neutral-100">
                    កំណត់ចំណាំមុខម្ហូប
                  </h3>
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                    {noteModalItem.name} ({currentTableName})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNoteModalItem(null)}
                className="p-1.5 rounded-xl text-stone-500 hover:text-stone-900 hover:bg-stone-100 dark:text-neutral-400 dark:hover:text-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  autoFocus
                  value={noteModalText}
                  onChange={(e) => setNoteModalText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveItemNoteModal();
                    }
                  }}
                  placeholder="ឧ. មិនហិរ, ថែមបាយ, ផ្អែមតិច..."
                  className="w-full bg-stone-50 dark:bg-neutral-850 border border-stone-300 dark:border-neutral-700 rounded-xl pl-3.5 pr-9 py-3 text-sm text-stone-900 dark:text-neutral-100 placeholder:text-stone-400 dark:placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
                />
                {noteModalText && (
                  <button
                    type="button"
                    onClick={() => setNoteModalText('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 dark:text-neutral-400 dark:hover:text-neutral-200 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {COMMON_ORDER_NOTES.map((chip) => {
                  const isSelected = noteModalText
                    .split(/[,，\n]+/)
                    .map((s) => s.trim().toLowerCase())
                    .includes(chip.toLowerCase());
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setNoteModalText((prev) => toggleNoteChip(prev, chip))}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 border ${
                        isSelected
                          ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                          : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-200 dark:bg-neutral-850 dark:hover:bg-neutral-800 dark:text-neutral-300 dark:border-neutral-700'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 text-neutral-950" />}
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              {noteModalItem.note && (
                <button
                  type="button"
                  onClick={handleClearItemNoteModal}
                  className="px-3.5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 text-xs sm:text-sm font-bold min-h-[44px]"
                >
                  លុបចំណាំ
                </button>
              )}
              <button
                type="button"
                onClick={() => setNoteModalItem(null)}
                className="flex-1 px-4 py-2.5 rounded-xl border border-stone-300 dark:border-neutral-700 text-stone-700 dark:text-neutral-300 hover:bg-stone-100 dark:hover:bg-neutral-800 text-xs sm:text-sm font-semibold min-h-[44px]"
              >
                បោះបង់
              </button>
              <button
                type="button"
                onClick={handleSaveItemNoteModal}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs sm:text-sm font-bold shadow-md min-h-[44px]"
              >
                <Check className="w-4 h-4" />
                <span>រក្សាទុកចំណាំ</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
