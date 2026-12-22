'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FoodItem, OrderItem, SaleReceipt } from '@/lib/types';
import { KHR_PER_USD, formatKHR, formatUSD } from '@/lib/data';
import { getWeeklyBestSellers } from '@/lib/pos-analytics';
import { DEFAULT_FOOD_CATEGORIES, mergeFoodCategories } from '@/lib/food-categories';
import { computeMergedTablesSummary, mergeOrderItems } from '@/lib/table-operations';
import {
  getVacantLevelMeta,
  hasVacantSinceChanged,
  loadVacantSince,
  reconcileVacantSince,
  renameVacantSinceKey,
  saveVacantSince,
} from '@/lib/table-idle';
import ConfirmDialog from './ConfirmDialog';
import {
  Plus,
  Minus,
  Trash2,
  Edit2,
  Check,
  ChevronRight,
  TrendingUp,
  Receipt,
  RotateCcw,
  Coins,
  QrCode,
  DollarSign,
  PlusCircle,
  X,
  CreditCard,
  ArrowRightLeft,
  ArrowRight,
  Delete,
  CheckCircle2,
  Percent,
  ArrowUpDown,
  UtensilsCrossed,
  Armchair,
  ShoppingBag,
  MessageSquareText,
  Flame,
  Trophy,
  ChevronDown,
  ChevronUp,
  CupSoda,
  Soup,
  CakeSlice,
  LayoutGrid,
  Tag,
  Calculator,
  Utensils,
  GitMerge,
  Clock,
} from 'lucide-react';

function getCategoryIcon(category: string, className = 'w-3.5 h-3.5') {
  if (category === 'ទាំងអស់') return <LayoutGrid className={className} />;
  if (category.includes('ភេសជ្ជៈ') || category.includes('ទឹក') || category.includes('កាហ្វេ')) {
    return <CupSoda className={className} />;
  }
  if (category.includes('ស៊ុប') || category.includes('សម្ល') || category.includes('ចំហុយ')) {
    return <Soup className={className} />;
  }
  if (category.includes('បង្អែម') || category.includes('នំ')) {
    return <CakeSlice className={className} />;
  }
  if (category.includes('បាយ') || category.includes('គុយទាវ') || category.includes('មី') || category.includes('ឆា')) {
    return <Utensils className={className} />;
  }
  return <Tag className={className} />;
}

interface POSViewProps {
  branchKey?: string | null;
  foodItems: FoodItem[];
  categoriesList?: string[];
  ordersByTable: Record<string, OrderItem[]>;
  tablesList?: string[];
  activeTable: string;
  onSelectTable: (table: string) => void;
  onAddTable?: (tableName: string) => void;
  onDeleteTable?: (tableName: string) => void;
  onRenameTable?: (oldName: string, newName: string) => void;
  onUpdateTableOrder: (table: string, items: OrderItem[]) => void;
  onTransferTableOrder?: (sourceTable: string, targetTable: string) => void;
  onMergeTables?: (sourceTables: string[], targetTable: string) => void;
  onCompleteSale: (receipt: SaleReceipt) => void;
  salesReceipts?: SaleReceipt[];
}

type FoodSortOption = 'default' | 'price_asc' | 'price_desc' | 'name_asc' | 'name_desc';

type PendingConfirmAction =
  | { type: 'add-table'; tableName: string; selectForTransfer?: boolean; selectForMerge?: boolean }
  | { type: 'delete-table'; tableName: string; itemCount: number }
  | { type: 'clear-table'; tableName: string; itemCount: number };

export default function POSView({
  branchKey = null,
  foodItems,
  categoriesList,
  ordersByTable,
  tablesList: externalTablesList,
  activeTable,
  onSelectTable,
  onAddTable,
  onDeleteTable,
  onRenameTable,
  onUpdateTableOrder,
  onTransferTableOrder,
  onMergeTables,
  onCompleteSale,
  salesReceipts = [],
}: POSViewProps) {
  // Available tables list (uses lifted state from page.tsx if supplied)
  const [localTablesList, setLocalTablesList] = useState<string[]>([]);
  const tablesList = externalTablesList ?? localTablesList;
  const [newTableName, setNewTableName] = useState('');
  const [isAddingTable, setIsAddingTable] = useState(false);

  // Track how long each vacant table has been idle (color-coded for floor turnover)
  const [vacantSince, setVacantSince] = useState<Record<string, number>>({});
  const [nowTs, setNowTs] = useState<number>(() => Date.now());
  const loadedBranchRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const tid = window.setTimeout(() => {
      const branchChanged = loadedBranchRef.current !== branchKey;
      const now = Date.now();
      setNowTs(now);
      setVacantSince((prev) => {
        const base = branchChanged ? loadVacantSince(branchKey) : prev;
        loadedBranchRef.current = branchKey;
        const next = reconcileVacantSince(base, tablesList, ordersByTable, now, salesReceipts);
        if (!branchChanged && !hasVacantSinceChanged(prev, next)) return prev;
        saveVacantSince(next, branchKey);
        return next;
      });
    }, 0);
    return () => window.clearTimeout(tid);
  }, [branchKey, tablesList, ordersByTable, salesReceipts]);

  // Confirm dialog state (for add table, delete table, clear table)
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  // Transfer & Merge Tables modal state
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferModalMode, setTransferModalMode] = useState<'transfer' | 'merge'>('transfer');
  const [transferSourceTable, setTransferSourceTable] = useState<string>('');
  const [targetTableForTransfer, setTargetTableForTransfer] = useState<string>('');
  const [mergeSelectedTables, setMergeSelectedTables] = useState<string[]>([]);
  const [targetTableForMerge, setTargetTableForMerge] = useState<string>('');
  const [newTransferTableName, setNewTransferTableName] = useState('');
  const [isCreatingTransferTable, setIsCreatingTransferTable] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Rename table modal state
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [tableToRename, setTableToRename] = useState('');
  const [renameInputValue, setRenameInputValue] = useState('');
  const [renameError, setRenameError] = useState('');

  // Ensure activeTable is always valid (empty string when no table exists yet)
  const currentTable = tablesList.includes(activeTable)
    ? activeTable
    : tablesList[0] || '';

  // Catalog collapse state (collapses after selecting a dish, re-opens on category pick or after adding)
  const [isCatalogCollapsed, setIsCatalogCollapsed] = useState(false);
  const [isBestSellersExpanded, setIsBestSellersExpanded] = useState(true);

  // Filters (Category, Initial Letter & Sort)
  const [selectedCategory, setSelectedCategory] = useState<string>('ទាំងអស់');
  const [selectedInitialLetter, setSelectedInitialLetter] = useState<string>('');
  const [sortBy, setSortBy] = useState<FoodSortOption>('default');

  // Active Selected Food for the "កាតលក់"
  const [activeFood, setActiveFood] = useState<FoodItem | null>(null);
  const [activeQuantity, setActiveQuantity] = useState<number>(1);
  const [isFreshQty, setIsFreshQty] = useState<boolean>(true);
  const [activeSellingPrice, setActiveSellingPrice] = useState<number>(0);
  const [activeNote, setActiveNote] = useState<string>('');

  // Checkout modal
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [cashReceived, setCashReceived] = useState<number>(0);
  const [cashReceivedUsd, setCashReceivedUsd] = useState<number>(0);
  const [discountType, setDiscountType] = useState<'none' | 'percent' | 'amount'>('none');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'khqr' | 'card'>('cash');
  const [cashCalcMode, setCashCalcMode] = useState<'set' | 'add'>('set');

  const salesCardRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  // Current order items for the active table
  const currentTableOrders: OrderItem[] = useMemo(() => {
    return ordersByTable[currentTable] || [];
  }, [ordersByTable, currentTable]);

  // Overall table statistics
  const overallStats = useMemo(() => {
    let occupied = 0;
    let totalUnpaid = 0;
    tablesList.forEach((tbl) => {
      const items = ordersByTable[tbl] || [];
      if (items.length > 0) {
        occupied++;
        totalUnpaid += items.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0);
      }
    });
    return { occupied, totalUnpaid };
  }, [tablesList, ordersByTable]);

  // Available Categories (synced with FoodManagementView's managed categories)
  const categories = useMemo(() => {
    const base =
      categoriesList && categoriesList.length > 0 ? categoriesList : DEFAULT_FOOD_CATEGORIES;
    return ['ទាំងអស់', ...mergeFoodCategories(base, foodItems)];
  }, [categoriesList, foodItems]);

  // If the previously selected category was deleted/renamed, fall back cleanly to ទាំងអស់
  const activeCategory = categories.includes(selectedCategory) ? selectedCategory : 'ទាំងអស់';

  // Filter available initial letters based on the selected Category!
  const availableInitialLetters = useMemo(() => {
    const relevantItems =
      activeCategory === 'ទាំងអស់'
        ? foodItems
        : foodItems.filter((f) => f.category === activeCategory);

    const letterSet = new Set<string>();
    relevantItems.forEach((item) => {
      if (item.initialLetter) {
        letterSet.add(item.initialLetter.trim());
      } else if (item.name) {
        letterSet.add(item.name.trim().charAt(0));
      }
    });

    return Array.from(letterSet).filter(Boolean).sort();
  }, [foodItems, activeCategory]);

  // Filter and Sort dishes
  const filteredDishes = useMemo(() => {
    let result = [...foodItems];

    if (activeCategory !== 'ទាំងអស់') {
      result = result.filter((item) => item.category === activeCategory);
    }

    if (selectedInitialLetter) {
      const matchStarts: FoodItem[] = [];
      const matchContains: FoodItem[] = [];

      result.forEach((item) => {
        const firstChar = item.initialLetter || item.name.charAt(0);
        if (firstChar === selectedInitialLetter || item.name.startsWith(selectedInitialLetter)) {
          matchStarts.push(item);
        } else if (item.name.includes(selectedInitialLetter)) {
          matchContains.push(item);
        }
      });

      result = [...matchStarts, ...matchContains];
    }

    if (sortBy === 'price_asc') {
      result.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sortBy === 'price_desc') {
      result.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else if (sortBy === 'name_asc') {
      result.sort((a, b) => a.name.localeCompare(b.name, 'km'));
    } else if (sortBy === 'name_desc') {
      result.sort((a, b) => b.name.localeCompare(a.name, 'km'));
    }

    return result;
  }, [foodItems, activeCategory, selectedInitialLetter, sortBy]);

  // Weekly top-selling dishes (last 7 days) for fast 1-tap ordering
  const weeklyBestSellers = useMemo(
    () => getWeeklyBestSellers(salesReceipts, foodItems, 6),
    [salesReceipts, foodItems]
  );

  // Handle dish selection:
  // "ក្រោយចុចរើសម្ហូបរួចលាក់បញ្ជីម្ហូប" -> auto collapse catalog!
  const handleSelectDish = (food: FoodItem) => {
    setActiveFood(food);
    const existing = currentTableOrders.find((it) => it.itemId === food.id);
    if (existing) {
      setActiveQuantity(existing.quantity);
      setActiveSellingPrice(existing.sellingPrice);
      setActiveNote(existing.note || '');
    } else {
      setActiveQuantity(1);
      setActiveSellingPrice(food.sellingPrice);
      setActiveNote('');
    }
    setIsFreshQty(true);

    // ក្រោយចុចរើសម្ហូបរួចលាក់បញ្ជីម្ហូប
    setIsCatalogCollapsed(true);

    setTimeout(() => {
      salesCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
  };

  // Numeric keypad handler for quantity buttons (0-9)
  const handleQuantityDigit = (digit: number) => {
    if (isFreshQty) {
      if (digit === 0) {
        setActiveQuantity(10);
      } else {
        setActiveQuantity(digit);
      }
      setIsFreshQty(false);
      return;
    }
    setActiveQuantity((prev) => {
      const nextStr = `${prev}${digit}`.slice(0, 4);
      const parsed = parseInt(nextStr, 10);
      return isNaN(parsed) || parsed <= 0 ? 1 : parsed;
    });
  };

  const handleQuantityBackspace = () => {
    setActiveQuantity((prev) => {
      const s = String(prev);
      if (s.length <= 1) {
        setIsFreshQty(true);
        return 1;
      }
      const next = parseInt(s.slice(0, -1), 10);
      return isNaN(next) || next <= 0 ? 1 : next;
    });
  };

  // Add / Update item in the current table's order (supports custom edited sellingPrice)
  const handleSaveActiveToBill = () => {
    if (!currentTable) {
      showToast('សូមបន្ថែមតុជាមុនសិន មុននឹងបញ្ចូលមុខម្ហូប!');
      setIsAddingTable(true);
      return;
    }
    if (!activeFood || activeQuantity <= 0) return;

    const effectiveSellingPrice = Math.max(0, Number(activeSellingPrice) || 0);
    const existingIndex = currentTableOrders.findIndex((it) => it.itemId === activeFood.id);
    let updated: OrderItem[];

    if (existingIndex >= 0) {
      updated = [...currentTableOrders];
      updated[existingIndex] = {
        ...updated[existingIndex],
        quantity: activeQuantity,
        sellingPrice: effectiveSellingPrice,
        note: activeNote.trim() || undefined,
      };
    } else {
      const newItem: OrderItem = {
        itemId: activeFood.id,
        name: activeFood.name,
        category: activeFood.category,
        initialLetter: activeFood.initialLetter,
        image: activeFood.image,
        costPrice: activeFood.costPrice,
        sellingPrice: effectiveSellingPrice,
        quantity: activeQuantity,
        note: activeNote.trim() || undefined,
      };
      updated = [...currentTableOrders, newItem];
    }

    onUpdateTableOrder(currentTable, updated);
    // After adding, clear active food and re-show the 3 columns for picking next item
    setActiveFood(null);
    setIsFreshQty(true);
    setIsCatalogCollapsed(false);
  };

  // Remove active item from bill
  const handleRemoveActiveFromBill = () => {
    if (!activeFood) return;
    const updated = currentTableOrders.filter((it) => it.itemId !== activeFood.id);
    onUpdateTableOrder(currentTable, updated);
    setActiveFood(null);
    setActiveQuantity(1);
    setActiveNote('');
    setIsCatalogCollapsed(false);
  };

  // Delete item directly from the Sales Bill table
  const handleDeleteBillItem = (itemId: string) => {
    const updated = currentTableOrders.filter((it) => it.itemId !== itemId);
    onUpdateTableOrder(currentTable, updated);
    if (activeFood?.id === itemId) {
      setActiveFood(null);
      setIsCatalogCollapsed(false);
    }
  };

  // Edit item from Sales Bill: loads into active sales card
  const handleEditBillItem = (item: OrderItem) => {
    const foundFood = foodItems.find((f) => f.id === item.itemId) || {
      id: item.itemId,
      name: item.name,
      category: item.category,
      initialLetter: item.initialLetter,
      image: item.image,
      costPrice: item.costPrice,
      sellingPrice: item.sellingPrice,
      createdAt: 0,
    };
    setActiveFood(foundFood);
    setActiveQuantity(item.quantity);
    setActiveSellingPrice(item.sellingPrice);
    setIsFreshQty(true);
    setActiveNote(item.note || '');
    setIsCatalogCollapsed(true);

    salesCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Clear empty or finished table order directly so status returns to idle (ទំនេរ)
  const handleClearTableToIdle = (targetTable: string = currentTable) => {
    const items = ordersByTable[targetTable] || [];
    if (items.length === 0) {
      // Already idle — still reset local UI state cleanly and notify
      onUpdateTableOrder(targetTable, []);
      if (targetTable === currentTable) {
        setActiveFood(null);
        setIsFreshQty(true);
        setIsCatalogCollapsed(false);
      }
      showToast(`តុ "${targetTable}" ស្ថិតក្នុងស្ថានភាពទំនេរ (Idle) រួចរាល់ហើយ!`);
      return;
    }

    setPendingConfirm({
      type: 'clear-table',
      tableName: targetTable,
      itemCount: items.length,
    });
  };

  // Request adding a new table tab (ALWAYS goes through confirmation dialog)
  const handleAddTableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableName.trim()) return;
    const formatted = newTableName.trim().startsWith('តុ')
      ? newTableName.trim()
      : `តុ ${newTableName.trim()}`;

    if (tablesList.includes(formatted)) {
      showToast(`តុ "${formatted}" មានរួចហើយ!`);
      onSelectTable(formatted);
      setNewTableName('');
      setIsAddingTable(false);
      return;
    }

    setPendingConfirm({
      type: 'add-table',
      tableName: formatted,
      selectForTransfer: false,
    });
  };

  // Request deleting a table (ALWAYS goes through confirmation dialog)
  const handleRequestDeleteTable = (tableName: string) => {
    const items = ordersByTable[tableName] || [];
    setPendingConfirm({
      type: 'delete-table',
      tableName,
      itemCount: items.length,
    });
  };

  // Open rename table modal for a given table (defaults to currentTable)
  const handleOpenRenameModal = (tableName: string) => {
    if (!tableName) return;
    setTableToRename(tableName);
    setRenameInputValue(tableName);
    setRenameError('');
    setIsRenameModalOpen(true);
  };

  // Submit rename table with validation against empty/duplicate names
  const handleRenameTableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const oldName = tableToRename;
    const trimmed = renameInputValue.trim();

    if (!trimmed) {
      setRenameError('សូមបញ្ចូលឈ្មោះតុថ្មី!');
      return;
    }
    if (trimmed.length > 60) {
      setRenameError('ឈ្មោះតុវែងពេក (អតិបរមា ៦០ តួអក្សរ)!');
      return;
    }
    if (trimmed === oldName) {
      setIsRenameModalOpen(false);
      return;
    }
    if (tablesList.includes(trimmed)) {
      setRenameError(`ឈ្មោះតុ "${trimmed}" មានរួចហើយ!`);
      return;
    }

    if (onRenameTable) {
      onRenameTable(oldName, trimmed);
    } else {
      setLocalTablesList((prev) => prev.map((t) => (t === oldName ? trimmed : t)));
      if (currentTable === oldName) {
        onSelectTable(trimmed);
      }
    }

    setVacantSince((prev) => {
      const next = renameVacantSinceKey(prev, oldName, trimmed);
      if (next !== prev) saveVacantSince(next, branchKey);
      return next;
    });
    setIsRenameModalOpen(false);
    setRenameError('');
    showToast(`បានកែប្រែឈ្មោះ "${oldName}" ទៅជា "${trimmed}" រួចរាល់!`);
  };

  // Execute confirmed dialog action
  const handleExecuteConfirm = () => {
    if (!pendingConfirm) return;

    if (pendingConfirm.type === 'add-table') {
      const formatted = pendingConfirm.tableName;
      if (onAddTable) {
        onAddTable(formatted);
      } else {
        setLocalTablesList((prev) => (prev.includes(formatted) ? prev : [...prev, formatted]));
      }

      if (pendingConfirm.selectForTransfer) {
        setTargetTableForTransfer(formatted);
        setNewTransferTableName('');
        setIsCreatingTransferTable(false);
      } else if (pendingConfirm.selectForMerge) {
        setTargetTableForMerge(formatted);
        setNewTransferTableName('');
        setIsCreatingTransferTable(false);
      } else {
        setNewTableName('');
        setIsAddingTable(false);
        onSelectTable(formatted);
      }
      showToast(`បានបន្ថែម "${formatted}" ដោយជោគជ័យ!`);
    } else if (pendingConfirm.type === 'delete-table') {
      const tbl = pendingConfirm.tableName;
      if (onDeleteTable) {
        onDeleteTable(tbl);
      } else {
        setLocalTablesList((prev) => {
          const next = prev.filter((t) => t !== tbl);
          if (currentTable === tbl) {
            onSelectTable(next[0] || '');
          }
          return next;
        });
        onUpdateTableOrder(tbl, []);
      }
      if (tbl === currentTable) {
        setActiveFood(null);
        setIsFreshQty(true);
        setIsCatalogCollapsed(false);
      }
      showToast(`បានលុប "${tbl}" ចេញពីបញ្ជីដោយជោគជ័យ!`);
    } else if (pendingConfirm.type === 'clear-table') {
      const tbl = pendingConfirm.tableName;
      onUpdateTableOrder(tbl, []);
      if (tbl === currentTable) {
        setActiveFood(null);
        setIsFreshQty(true);
        setIsCatalogCollapsed(false);
      }
      showToast(`បានសំអាត "${tbl}" ត្រឡប់ទៅស្ថានភាពទំនេរ (Idle) រួចរាល់!`);
    }

    setPendingConfirm(null);
  };

  // All currently occupied tables (used for Merge Tables tab)
  const occupiedTables = useMemo(
    () => tablesList.filter((tbl) => (ordersByTable[tbl]?.length || 0) > 0),
    [tablesList, ordersByTable]
  );

  const effectiveTransferSource =
    transferSourceTable && (ordersByTable[transferSourceTable]?.length || 0) > 0
      ? transferSourceTable
      : currentTableOrders.length > 0
      ? currentTable
      : occupiedTables[0] || '';

  const effectiveTransferSourceOrders = ordersByTable[effectiveTransferSource] || [];

  const mergePreview = useMemo(
    () => computeMergedTablesSummary(ordersByTable, mergeSelectedTables, targetTableForMerge),
    [ordersByTable, mergeSelectedTables, targetTableForMerge]
  );

  // Open transfer/merge modal with intelligent default selection
  const handleOpenTransferModal = (
    initialMode: 'transfer' | 'merge' = 'transfer',
    explicitSourceTable?: string
  ) => {
    const src =
      explicitSourceTable && (ordersByTable[explicitSourceTable]?.length || 0) > 0
        ? explicitSourceTable
        : currentTableOrders.length > 0
        ? currentTable
        : occupiedTables[0] || '';

    const otherTables = tablesList.filter((tbl) => tbl !== src);
    const emptyTable = otherTables.find((tbl) => !ordersByTable[tbl] || ordersByTable[tbl].length === 0);

    setTransferSourceTable(src);
    setTargetTableForTransfer(emptyTable || otherTables[0] || '');

    const defaultMergeSelection =
      occupiedTables.length >= 2
        ? occupiedTables.slice(0, Math.min(occupiedTables.length, 2))
        : src
        ? [src]
        : [];
    if (src && !defaultMergeSelection.includes(src) && occupiedTables.includes(src)) {
      defaultMergeSelection.unshift(src);
    }
    setMergeSelectedTables(defaultMergeSelection);
    setTargetTableForMerge(
      (defaultMergeSelection.includes(src) ? src : defaultMergeSelection[0]) ||
        emptyTable ||
        tablesList[0] ||
        ''
    );

    setTransferModalMode(initialMode);
    setIsCreatingTransferTable(false);
    setNewTransferTableName('');
    setIsTransferModalOpen(true);
  };

  // Toggle a table in the multi-table merge selection
  const handleToggleMergeSource = (tbl: string) => {
    setMergeSelectedTables((prev) => {
      const exists = prev.includes(tbl);
      const next = exists ? prev.filter((t) => t !== tbl) : [...prev, tbl];
      if (!targetTableForMerge && next.length > 0) {
        setTargetTableForMerge(next[0]);
      }
      return next;
    });
  };

  // Confirm transfer of all items from source table to target table
  const handleConfirmTransfer = () => {
    const fromTable = effectiveTransferSource;
    const toTable = targetTableForTransfer;
    if (!fromTable || !toTable || toTable === fromTable) return;
    if (effectiveTransferSourceOrders.length === 0) return;

    if (onTransferTableOrder) {
      onTransferTableOrder(fromTable, toTable);
    } else {
      const merged = mergeOrderItems(ordersByTable[toTable] || [], [effectiveTransferSourceOrders]);
      onUpdateTableOrder(fromTable, []);
      onUpdateTableOrder(toTable, merged);
      onSelectTable(toTable);
    }

    setIsTransferModalOpen(false);
    setActiveFood(null);
    setIsCatalogCollapsed(false);
    setTargetTableForTransfer('');

    showToast(`បានផ្ទេរមុខម្ហូបទាំងអស់ពី "${fromTable}" ទៅកាន់ "${toTable}" ដោយជោគជ័យ!`);
  };

  // Confirm merging 2 or more selected tables into target table
  const handleConfirmMerge = () => {
    if (!targetTableForMerge || mergePreview.activeSourceTables.length === 0) return;
    if (mergeSelectedTables.length < 2 && !(ordersByTable[targetTableForMerge]?.length || 0)) {
      return;
    }

    const sources = mergePreview.activeSourceTables;
    const target = targetTableForMerge;

    if (onMergeTables) {
      onMergeTables(sources, target);
    } else {
      const merged = mergePreview.mergedItems;
      onUpdateTableOrder(target, merged);
      sources.forEach((src) => onUpdateTableOrder(src, []));
      onSelectTable(target);
    }

    setIsTransferModalOpen(false);
    setActiveFood(null);
    setIsCatalogCollapsed(false);
    setMergeSelectedTables([]);
    setTargetTableForMerge('');

    showToast(
      `បានផ្គួបតុ (${sources.join(', ')}) ចូលទៅ "${target}" សរុប ${formatKHR(mergePreview.mergedTotalKhr)} ដោយជោគជ័យ!`
    );
  };

  // Request adding new table from Transfer/Merge modal
  const handleCreateAndSelectTransferTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTransferTableName.trim()) return;
    const formatted = newTransferTableName.trim().startsWith('តុ')
      ? newTransferTableName.trim()
      : `តុ ${newTransferTableName.trim()}`;

    if (tablesList.includes(formatted)) {
      if (transferModalMode === 'merge') {
        setTargetTableForMerge(formatted);
      } else {
        setTargetTableForTransfer(formatted);
      }
      setNewTransferTableName('');
      setIsCreatingTransferTable(false);
      return;
    }

    setPendingConfirm({
      type: 'add-table',
      tableName: formatted,
      selectForTransfer: transferModalMode === 'transfer',
      selectForMerge: transferModalMode === 'merge',
    });
  };

  // Bill Totals for active table
  const totalAmount = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0),
    [currentTableOrders]
  );

  const totalCost = useMemo(
    () => currentTableOrders.reduce((acc, it) => acc + it.costPrice * it.quantity, 0),
    [currentTableOrders]
  );

  const totalProfit = useMemo(() => totalAmount - totalCost, [totalAmount, totalCost]);

  // Active item calculations (uses editable activeSellingPrice!)
  const activeSubtotal = activeFood ? activeSellingPrice * activeQuantity : 0;
  const activeProfit = activeFood
    ? (activeSellingPrice - activeFood.costPrice) * activeQuantity
    : 0;
  const activeMarginPercent =
    activeFood && activeSellingPrice > 0
      ? Math.round(((activeSellingPrice - activeFood.costPrice) / activeSellingPrice) * 100)
      : 0;
  const isPriceModified = activeFood ? activeSellingPrice !== activeFood.sellingPrice : false;
  const isActiveAlreadyInBill = activeFood
    ? currentTableOrders.some((it) => it.itemId === activeFood.id)
    : false;

  // Discount & Dual USD + KHR cash calculations
  const checkoutDiscountAmount = useMemo(() => {
    if (discountType === 'percent') {
      const pct = Math.min(Math.max(0, discountValue), 100);
      return Math.round((totalAmount * pct) / 100);
    }
    if (discountType === 'amount') {
      return Math.min(Math.max(0, Math.round(discountValue)), totalAmount);
    }
    return 0;
  }, [discountType, discountValue, totalAmount]);

  const netPayableAmount = Math.max(0, totalAmount - checkoutDiscountAmount);
  const netProfitAfterDiscount = netPayableAmount - totalCost;
  const totalCashTenderedKhr = Math.round(cashReceivedUsd * KHR_PER_USD + cashReceived);
  const cashChangeKhr = totalCashTenderedKhr - netPayableAmount;

  // Checkout submission
  const handleOpenCheckout = () => {
    if (currentTableOrders.length === 0) return;
    setDiscountType('none');
    setDiscountValue(0);
    setCashReceivedUsd(0);
    setCashReceived(totalAmount);
    setIsCheckoutModalOpen(true);
  };

  const handleConfirmCheckout = () => {
    if (currentTableOrders.length === 0) return;
    if (paymentMethod === 'cash' && totalCashTenderedKhr < netPayableAmount) return;

    const finalCashReceived =
      paymentMethod === 'cash' ? Math.max(totalCashTenderedKhr, netPayableAmount) : netPayableAmount;

    const receipt: SaleReceipt = {
      id: 'rec-' + Date.now(),
      invoiceNo: `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(
        100 + Math.random() * 900
      )}`,
      timestamp: Date.now(),
      tableNo: currentTable,
      items: [...currentTableOrders],
      subtotalAmount: totalAmount,
      ...(checkoutDiscountAmount > 0 && discountType !== 'none'
        ? {
            discountType,
            discountValue: discountType === 'percent' ? Math.min(Math.max(0, discountValue), 100) : checkoutDiscountAmount,
            discountAmount: checkoutDiscountAmount,
          }
        : { discountAmount: 0 }),
      totalAmount: netPayableAmount,
      totalCost,
      totalProfit: netProfitAfterDiscount,
      cashReceived: finalCashReceived,
      ...(paymentMethod === 'cash' && (cashReceivedUsd > 0 || cashReceived > 0)
        ? { cashReceivedUsd, cashReceivedKhr: Math.round(cashReceived) }
        : {}),
      changeAmount: paymentMethod === 'cash' ? Math.max(0, finalCashReceived - netPayableAmount) : 0,
      paymentMethod,
    };

    onCompleteSale(receipt);
    setIsCheckoutModalOpen(false);
    setDiscountType('none');
    setDiscountValue(0);
    setCashReceivedUsd(0);
    setCashReceived(0);
    onUpdateTableOrder(currentTable, []);
    setActiveFood(null);
    setIsCatalogCollapsed(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-3 space-y-3">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className="border rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs shadow-lg animate-in fade-in duration-200"
          style={{
            backgroundColor: 'var(--t-emerald-soft)',
            borderColor: 'var(--t-emerald-border)',
            color: 'var(--t-emerald-text)',
          }}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-semibold">{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="p-1 rounded-lg hover:opacity-80 transition-opacity"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ========================================================= */}
      {/* 1. HORIZONTAL TABLE TABS (តុ១, តុ២, តុ៣,...)               */}
      {/* ========================================================= */}
      <div className="bg-neutral-850 border border-neutral-800 rounded-2xl p-2 shadow-sm space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-neutral-200 mr-0.5">តុ:</span>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--t-amber-soft)',
                borderColor: 'var(--t-amber-border)',
                color: 'var(--t-amber-text)',
              }}
            >
              <UtensilsCrossed className="w-3 h-3" />
              <span>កំពុងលក់ {overallStats.occupied}</span>
            </span>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border"
              style={{
                backgroundColor: 'var(--t-emerald-soft)',
                borderColor: 'var(--t-emerald-border)',
                color: 'var(--t-emerald-text)',
              }}
            >
              <Armchair className="w-3 h-3" />
              <span>ទំនេរ {Math.max(0, tablesList.length - overallStats.occupied)}</span>
            </span>
            <span
              className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-lg border tabular-nums"
              style={{
                backgroundColor: 'var(--t-surface-elevated)',
                borderColor: 'var(--t-border-strong)',
                color: 'var(--t-accent)',
              }}
            >
              <Coins className="w-3 h-3" />
              <span>{formatKHR(overallStats.totalUnpaid)}</span>
            </span>
          </div>

          <div className="flex items-center flex-wrap gap-1.5">
            {currentTableOrders.length > 0 && (
              <button
                type="button"
                onClick={() => handleOpenTransferModal('transfer', currentTable)}
                className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title={`ផ្ទេរមុខម្ហូបទាំងអស់ពី ${currentTable} ទៅតុផ្សេង`}
              >
                <ArrowRightLeft className="w-3 h-3" />
                <span>ផ្ទេរតុ</span>
              </button>
            )}

            {occupiedTables.length >= 2 && (
              <button
                type="button"
                onClick={() => handleOpenTransferModal('merge', currentTable)}
                className="px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors"
                style={{
                  backgroundColor: 'var(--t-accent-soft)',
                  borderColor: 'var(--t-accent-soft-border)',
                  color: 'var(--t-accent)',
                }}
                title="ផ្គួបតុ ២ ឬច្រើនតុចូលគ្នា"
              >
                <GitMerge className="w-3 h-3" />
                <span>ផ្គួបតុ ({occupiedTables.length})</span>
              </button>
            )}

            {/* Direct Clear / Reset Table to Idle */}
            {currentTable && (
              <button
                type="button"
                onClick={() => handleClearTableToIdle(currentTable)}
                className="px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 border border-neutral-700 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title={`សំអាត "${currentTable}" ឱ្យត្រឡប់ទៅស្ថានភាពទំនេរ (Idle)`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>សំអាតតុ</span>
              </button>
            )}

            {/* Edit Active Table (Rename or Delete safely inside modal) */}
            {currentTable && (
              <button
                type="button"
                onClick={() => handleOpenRenameModal(currentTable)}
                className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 border border-neutral-700 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                title={`កែប្រែ ឬលុប "${currentTable}"`}
              >
                <Edit2 className="w-3 h-3" />
                <span>កែប្រែតុ</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsAddingTable(!isAddingTable)}
              className="px-2 py-1 rounded-lg theme-cta font-bold text-[11px] flex items-center gap-1 transition-all"
            >
              <PlusCircle className="w-3 h-3" />
              <span>បន្ថែមតុ</span>
            </button>
          </div>
        </div>

        {/* Compact Idle-Time Color Legend for Vacant Tables */}
        {tablesList.length > 0 && tablesList.length - overallStats.occupied > 0 && (
          <div
            className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1.5 text-[10px] font-semibold"
            style={{ color: 'var(--t-text-muted)' }}
          >
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3 opacity-80" />
              <span>រយៈពេលតុទំនេរ៖</span>
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--t-emerald-text)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--t-emerald)' }} />
              <span>&lt;15 នាទី (ថ្មី)</span>
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--t-sky-text)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--t-sky)' }} />
              <span>15–44 នាទី</span>
            </span>
            <span className="inline-flex items-center gap-1" style={{ color: 'var(--t-rose-text)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--t-rose)' }} />
              <span>45+ នាទី (យូរពេក)</span>
            </span>
          </div>
        )}

        {/* Enhanced Interactive Table Cards Strip */}
        <div className="flex items-stretch gap-2.5 overflow-x-auto py-2 px-1.5 scrollbar-thin">
          {tablesList.length === 0 ? (
            <div className="w-full py-2.5 px-3 rounded-xl border border-dashed border-neutral-700 text-[11px] text-neutral-400 flex items-center justify-between gap-2">
              <span>មិនទាន់មានតុនៅឡើយទេ — សូមចុច «បន្ថែមតុ» ដើម្បីបង្កើតតុជាក់ស្ដែង។</span>
            </div>
          ) : (
            tablesList.map((tbl, idx) => {
              const items = ordersByTable[tbl] || [];
              const isOccupied = items.length > 0;
              const isSelected = tbl === currentTable;
              const tableTotal = items.reduce((acc, it) => acc + it.sellingPrice * it.quantity, 0);
              const totalDishes = items.reduce((acc, it) => acc + it.quantity, 0);
              const hasNotes = items.some((it) => Boolean(it.note && it.note.trim()));
              const staggerDelay = `${(idx % 5) * 0.45}s`;
              const vacantMeta = !isOccupied ? getVacantLevelMeta(vacantSince[tbl], nowTs) : null;
              const isVacantLong = vacantMeta?.level === 'long';
              const isVacantWaiting = vacantMeta?.level === 'waiting';

              const vacantCardStyle = isVacantLong
                ? {
                    backgroundColor: 'var(--t-rose-soft)',
                    borderColor: 'var(--t-rose-border)',
                    color: 'var(--t-text-primary)',
                  }
                : isVacantWaiting
                ? {
                    backgroundColor: 'var(--t-sky-soft)',
                    borderColor: 'var(--t-sky-border)',
                    color: 'var(--t-text-primary)',
                  }
                : {
                    backgroundColor: 'var(--t-emerald-soft)',
                    borderColor: 'var(--t-emerald-border)',
                    color: 'var(--t-text-primary)',
                  };

              const vacantBadgeStyle = isVacantLong
                ? {
                    backgroundColor: 'var(--t-surface-card)',
                    borderColor: 'var(--t-rose-border)',
                    color: 'var(--t-rose-text)',
                  }
                : isVacantWaiting
                ? {
                    backgroundColor: 'var(--t-surface-card)',
                    borderColor: 'var(--t-sky-border)',
                    color: 'var(--t-sky-text)',
                  }
                : {
                    backgroundColor: 'var(--t-surface-card)',
                    borderColor: 'var(--t-emerald-border)',
                    color: 'var(--t-emerald-text)',
                  };

              const vacantTextColor = isSelected
                ? 'var(--t-accent-on-solid)'
                : isVacantLong
                ? 'var(--t-rose-text)'
                : isVacantWaiting
                ? 'var(--t-sky-text)'
                : 'var(--t-emerald-text)';

              return (
                <div
                  key={tbl}
                  className={`theme-card table-card-interactive group relative flex items-stretch rounded-xl whitespace-nowrap shrink-0 border transition-all duration-150 ${
                    isOccupied
                      ? isSelected
                        ? 'table-card-occupied-selected'
                        : 'table-card-occupied'
                      : ''
                  }`}
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--t-accent)',
                          borderColor: 'var(--t-accent)',
                          color: 'var(--t-accent-on-solid)',
                          boxShadow: 'var(--t-focus-ring)',
                          animationDelay: isOccupied ? staggerDelay : undefined,
                        }
                      : isOccupied
                      ? {
                          backgroundColor: 'var(--t-amber-soft)',
                          borderColor: 'var(--t-amber-border)',
                          color: 'var(--t-text-primary)',
                          animationDelay: staggerDelay,
                        }
                      : vacantCardStyle
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTable(tbl);
                      setActiveFood(null);
                      setIsFreshQty(true);
                      setIsCatalogCollapsed(false);
                    }}
                    title={`${tbl}${
                      isOccupied
                        ? ` · កំពុងមានភ្ញៀវ · ${items.length} មុខ (${totalDishes} ចាន) · ${formatKHR(tableTotal)}${hasNotes ? ' · មានកំណត់ចំណាំ' : ''}`
                        : ` · ${vacantMeta?.descriptionKh || 'ទំនេរ (រួចរាល់ទទួលភ្ញៀវ)'}`
                    }`}
                    className="flex items-center gap-2.5 pl-2.5 pr-1.5 py-2 text-left min-w-[126px]"
                  >
                    {/* Leading Status Icon Badge */}
                    <div
                      className="relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border"
                      style={
                        isSelected
                          ? {
                              backgroundColor: 'rgba(0,0,0,0.14)',
                              borderColor: 'rgba(0,0,0,0.12)',
                              color: 'var(--t-accent-on-solid)',
                            }
                          : isOccupied
                          ? {
                              backgroundColor: 'var(--t-surface-card)',
                              borderColor: 'var(--t-amber-border)',
                              color: 'var(--t-amber-text)',
                            }
                          : vacantBadgeStyle
                      }
                    >
                      {isOccupied ? (
                        <UtensilsCrossed className="w-4 h-4" />
                      ) : isVacantLong ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        <Armchair className="w-4 h-4" />
                      )}
                      {isOccupied && (
                        <span
                          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full animate-pulse border-2"
                          style={{
                            backgroundColor: isSelected ? 'var(--t-accent-on-solid)' : 'var(--t-amber)',
                            borderColor: isSelected ? 'var(--t-accent)' : 'var(--t-surface-card)',
                          }}
                        />
                      )}
                      {!isOccupied && isVacantLong && (
                        <span
                          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full animate-pulse border-2"
                          style={{
                            backgroundColor: isSelected ? 'var(--t-accent-on-solid)' : 'var(--t-rose)',
                            borderColor: isSelected ? 'var(--t-accent)' : 'var(--t-surface-card)',
                          }}
                        />
                      )}
                    </div>

                    {/* Table Name + Status / Bill Details */}
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-xs leading-none">{tbl}</span>
                        {hasNotes && (
                          <span
                            title="មានកំណត់ចំណាំម្ហូប"
                            className="inline-flex items-center justify-center"
                            style={{
                              color: isSelected ? 'var(--t-accent-on-solid)' : 'var(--t-amber-text)',
                            }}
                          >
                            <MessageSquareText className="w-3 h-3" />
                          </span>
                        )}
                      </div>

                      {isOccupied ? (
                        <div className="flex items-center gap-1 text-[10px] leading-none font-bold tabular-nums">
                          <span className="inline-flex items-center gap-0.5 opacity-85">
                            <ShoppingBag className="w-2.5 h-2.5" />
                            {totalDishes}
                          </span>
                          <span className="opacity-50">·</span>
                          <span
                            style={{
                              color: isSelected ? 'var(--t-accent-on-solid)' : 'var(--t-amber-text)',
                            }}
                          >
                            {formatKHR(tableTotal)}
                          </span>
                        </div>
                      ) : (
                        <div
                          className="flex items-center gap-1 text-[10px] font-semibold leading-none tabular-nums"
                          style={{ color: vacantTextColor }}
                        >
                          {isVacantLong || isVacantWaiting ? (
                            <Clock className="w-2.5 h-2.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                          )}
                          <span>{vacantMeta?.shortLabel || 'ទំនេរ'}</span>
                        </div>
                      )}
                    </div>
                  </button>

                  {/* Quick Transfer Action Icon (Delete moved inside កែប្រែតុ modal to prevent accidental taps) */}
                  {isOccupied && (
                    <div
                      className="flex items-center justify-center pr-1.5 pl-1 border-l"
                      style={{
                        borderColor: isSelected
                          ? 'rgba(0,0,0,0.12)'
                          : 'var(--t-amber-border)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTable(tbl);
                          setActiveFood(null);
                          setIsFreshQty(true);
                          setIsCatalogCollapsed(false);
                          handleOpenTransferModal('transfer', tbl);
                        }}
                        className="p-1.5 rounded-md opacity-80 hover:opacity-100 transition-opacity"
                        style={{
                          color: isSelected ? 'var(--t-accent-on-solid)' : 'var(--t-amber-text)',
                        }}
                        title={`ផ្ទេរ / ផ្គួប ${tbl}`}
                        aria-label={`ផ្ទេរ ${tbl}`}
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add Table inline form (submits to confirmation dialog) */}
        {isAddingTable && (
          <form
            onSubmit={handleAddTableSubmit}
            className="flex items-center gap-2 p-2 bg-neutral-900 rounded-xl border border-amber-500/40"
          >
            <input
              type="text"
              required
              autoFocus
              value={newTableName}
              onChange={(e) => setNewTableName(e.target.value)}
              placeholder="វាយបញ្ចូលឈ្មោះតុ (ឧ. តុ ១១, តុ សួនច្បារ)..."
              className="flex-1 bg-neutral-850 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs rounded-lg transition-colors whitespace-nowrap"
            >
              បង្កើតតុ
            </button>
            <button
              type="button"
              onClick={() => setIsAddingTable(false)}
              className="p-1 text-neutral-400 hover:text-neutral-200 text-xs"
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* ========================================================= */}
      {/* 1.5 WEEKLY BEST-SELLING DISHES (QUICK 1-TAP ORDER BAR)    */}
      {/* ========================================================= */}
      <div
        className="rounded-2xl border p-2.5 shadow-sm space-y-2"
        style={{
          backgroundColor: 'var(--t-surface-card)',
          borderColor: 'var(--t-border-card)',
        }}
      >
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border"
              style={{
                backgroundColor: 'var(--t-amber-soft)',
                borderColor: 'var(--t-amber-border)',
                color: 'var(--t-amber-text)',
              }}
            >
              <Flame className="w-3.5 h-3.5" />
            </span>
            <span
              className="text-xs font-bold truncate"
              style={{ color: 'var(--t-text-primary)' }}
            >
              មុខម្ហូបលក់ដាច់ជាងគេប្រចាំសប្តាហ៍
            </span>
            {weeklyBestSellers.length > 0 && (
              <span
                className="hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0"
                style={{
                  backgroundColor: 'var(--t-accent-soft)',
                  borderColor: 'var(--t-accent-soft-border)',
                  color: 'var(--t-accent)',
                }}
              >
                <Trophy className="w-2.5 h-2.5" />
                <span>កំពូល {weeklyBestSellers.length}</span>
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIsBestSellersExpanded((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors shrink-0"
            style={{
              backgroundColor: 'var(--t-surface-nested)',
              borderColor: 'var(--t-border-strong)',
              color: 'var(--t-text-muted)',
            }}
            aria-label={isBestSellersExpanded ? 'លាក់បញ្ជីលក់ដាច់' : 'បង្ហាញបញ្ជីលក់ដាច់'}
          >
            <span>{isBestSellersExpanded ? 'លាក់' : 'បង្ហាញ'}</span>
            {isBestSellersExpanded ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>
        </div>

        {isBestSellersExpanded && (
          weeklyBestSellers.length === 0 ? (
            <div
              className="px-3 py-2 rounded-xl border border-dashed text-[11px] flex items-center gap-2"
              style={{
                borderColor: 'var(--t-border-strong)',
                color: 'var(--t-text-muted)',
              }}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0 opacity-70" />
              <span>
                មិនទាន់មានទិន្នន័យលក់ក្នុងរយៈពេល ៧ ថ្ងៃចុងក្រោយទេ — ក្រោយគិតលុយរួច មុខម្ហូបលក់ដាច់នឹងបង្ហាញនៅទីនេះដោយស្វ័យប្រវត្តិ។
              </span>
            </div>
          ) : (
            <div className="flex items-stretch gap-2 overflow-x-auto pb-0.5 scrollbar-thin">
              {weeklyBestSellers.map(({ food, soldQty, rank }) => {
                const isSelected = activeFood?.id === food.id;
                const inBill = currentTableOrders.find((it) => it.itemId === food.id);

                return (
                  <button
                    key={food.id}
                    type="button"
                    onClick={() => handleSelectDish(food)}
                    className="group flex items-center gap-2 p-1.5 pr-2.5 rounded-xl border text-left shrink-0 min-w-[168px] max-w-[215px] transition-all duration-150 hover:-translate-y-0.5"
                    style={
                      isSelected
                        ? {
                            backgroundColor: 'var(--t-accent-soft)',
                            borderColor: 'var(--t-accent)',
                            boxShadow: 'var(--t-focus-ring)',
                          }
                        : {
                            backgroundColor: 'var(--t-surface-nested)',
                            borderColor: rank === 1 ? 'var(--t-amber-border)' : 'var(--t-border-strong)',
                          }
                    }
                    title={`ចុចដើម្បីកុម្ម៉ង់ ${food.name} · លក់បាន ${soldQty} ចានក្នុង ៧ ថ្ងៃ`}
                  >
                    {/* Thumbnail with Rank Badge */}
                    <div
                      className="relative w-11 h-11 rounded-lg overflow-hidden shrink-0 border"
                      style={{ borderColor: 'var(--t-border)' }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={food.image}
                        alt={food.name}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <span
                        className="absolute top-0.5 left-0.5 px-1 py-0.2 rounded text-[9px] font-extrabold leading-tight"
                        style={
                          rank === 1
                            ? {
                                backgroundColor: 'var(--t-amber)',
                                color: '#111827',
                              }
                            : {
                                backgroundColor: 'rgba(15, 23, 42, 0.8)',
                                color: '#f8fafc',
                              }
                        }
                      >
                        #{rank}
                      </span>
                      {inBill && (
                        <span
                          className="absolute bottom-0.5 right-0.5 px-1 py-0.2 rounded text-[9px] font-extrabold leading-tight"
                          style={{
                            backgroundColor: 'var(--t-accent)',
                            color: 'var(--t-accent-on-solid)',
                          }}
                        >
                          x{inBill.quantity}
                        </span>
                      )}
                    </div>

                    {/* Dish Info */}
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className="text-xs font-bold truncate leading-snug"
                        style={{ color: 'var(--t-text-primary)' }}
                      >
                        {food.name}
                      </div>
                      <div className="flex items-center justify-between gap-1.5 text-[10px] leading-none">
                        <span
                          className="font-bold tabular-nums"
                          style={{ color: 'var(--t-accent)' }}
                        >
                          {formatKHR(food.sellingPrice)}
                        </span>
                        <span
                          className="inline-flex items-center gap-0.5 font-semibold tabular-nums shrink-0"
                          style={{ color: 'var(--t-amber-text)' }}
                        >
                          <Flame className="w-2.5 h-2.5" />
                          {soldQty}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        )}
      </div>

      {/* ========================================================= */}
      {/* 2. CATEGORY & INITIAL LETTER QUICK FILTERS                */}
      {/* (Clean horizontal toolbar without redundant table pill    */}
      {/*  or search box)                                          */}
      {/* ========================================================= */}
      <div className="bg-neutral-850 border border-neutral-800 rounded-2xl p-2.5 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
        {/* Categories with icons & item counts */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-thin">
          {categories.map((cat) => {
            const count =
              cat === 'ទាំងអស់'
                ? foodItems.length
                : foodItems.filter((f) => f.category === cat).length;
            const isActive = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setSelectedInitialLetter('');
                  setIsCatalogCollapsed(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all border shrink-0"
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--t-accent)',
                        borderColor: 'var(--t-accent)',
                        color: 'var(--t-accent-on-solid)',
                      }
                    : {
                        backgroundColor: 'var(--t-surface-nested)',
                        borderColor: 'var(--t-border-strong)',
                        color: 'var(--t-text-primary)',
                      }
                }
              >
                {getCategoryIcon(cat, 'w-3.5 h-3.5 shrink-0')}
                <span>{cat}</span>
                <span
                  className="text-[10px] font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none"
                  style={
                    isActive
                      ? {
                          backgroundColor: 'rgba(0,0,0,0.16)',
                          color: 'var(--t-accent-on-solid)',
                        }
                      : {
                          backgroundColor: 'var(--t-surface-elevated)',
                          color: 'var(--t-text-muted)',
                        }
                  }
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sort Selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          <ArrowUpDown className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <select
            aria-label="តម្រៀបមុខម្ហូប"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as FoodSortOption);
              setIsCatalogCollapsed(false);
            }}
            className="bg-neutral-900 border border-neutral-700 rounded-xl px-2.5 py-1.5 text-xs font-medium text-neutral-200 focus:outline-none focus:border-amber-500 cursor-pointer min-h-[34px] w-full sm:w-auto"
          >
            <option value="default">តម្រៀប: លំនាំដើម</option>
            <option value="price_asc">តម្លៃ: ទាប → ខ្ពស់</option>
            <option value="price_desc">តម្លៃ: ខ្ពស់ → ទាប</option>
            <option value="name_asc">អក្ខរក្រម: ក → អ</option>
            <option value="name_desc">អក្ខរក្រម: អ → ក</option>
          </select>
        </div>

        {/* Initial Letter quick filter */}
        {availableInitialLetters.length > 0 && (
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 shrink-0">
            <span className="text-[10px] text-neutral-500 mr-1">អក្សរ:</span>
            <button
              type="button"
              onClick={() => {
                setSelectedInitialLetter('');
                setIsCatalogCollapsed(false);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                selectedInitialLetter === ''
                  ? 'bg-neutral-200 text-neutral-900 font-bold'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              ទាំងអស់
            </button>
            {availableInitialLetters.map((letter) => (
              <button
                key={letter}
                type="button"
                onClick={() => {
                  setSelectedInitialLetter(selectedInitialLetter === letter ? '' : letter);
                  setIsCatalogCollapsed(false);
                }}
                className={`w-6 h-6 flex items-center justify-center rounded text-xs font-bold transition-all ${
                  selectedInitialLetter === letter
                    ? 'bg-amber-500 text-neutral-950 shadow-sm'
                    : 'bg-neutral-900 text-neutral-300 hover:bg-neutral-800 border border-neutral-800'
                }`}
              >
                {letter}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 3. MAIN WORKSPACE (HORIZONTAL LAYOUT)                     */}
      {/* ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* ======================================================= */}
        {/* LEFT SECTION: FOOD CATALOG IN 3 VERTICAL COLUMNS        */}
        {/* "បញ្ជីម្ហូប រៀបជាបីជួរឈរ"                               */}
        {/* ======================================================= */}
        {!isCatalogCollapsed && (
          <div className="lg:col-span-7 xl:col-span-7 space-y-2">
            {filteredDishes.length === 0 ? (
              <div className="bg-neutral-850 border border-neutral-800 rounded-2xl p-8 text-center text-xs text-neutral-400 space-y-2">
                {foodItems.length === 0 ? (
                  <p>
                    មិនទាន់មានមុខម្ហូបនៅឡើយទេ — សូមចូលទៅទំព័រ «មុខម្ហូប» ខាងក្រោមដើម្បីបញ្ចូលមុខម្ហូបជាក់ស្ដែង។
                  </p>
                ) : (
                  <>
                    <p>មិនមានមុខម្ហូបត្រូវនឹងប្រភេទនេះទេ។</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('ទាំងអស់');
                        setSelectedInitialLetter('');
                      }}
                      className="px-3 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs rounded-lg transition-colors"
                    >
                      កំណត់តម្រងឡើងវិញ
                    </button>
                  </>
                )}
              </div>
            ) : (
              /* ៣ ជួរឈរ (3 VERTICAL COLUMNS GRID) */
              <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
                {filteredDishes.map((food) => {
                  const isSelected = activeFood?.id === food.id;
                  const inBill = currentTableOrders.find((it) => it.itemId === food.id);

                  return (
                    <div
                      key={food.id}
                      onClick={() => handleSelectDish(food)}
                      className={`group relative bg-neutral-850 border rounded-xl overflow-hidden cursor-pointer transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between ${
                        isSelected
                          ? 'border-amber-500 ring-2 ring-amber-500/30 bg-neutral-800'
                          : 'border-neutral-800 hover:border-neutral-700'
                      }`}
                    >
                      {/* Image Box */}
                      <div className="relative aspect-4/3 w-full bg-neutral-900 overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={food.image}
                          alt={food.name}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        {/* Initial Letter Badge */}
                        <div className="absolute top-1.5 left-1.5 w-5 h-5 rounded bg-neutral-950/85 text-amber-400 text-[10px] font-bold flex items-center justify-center border border-neutral-700">
                          {food.initialLetter || food.name.charAt(0)}
                        </div>

                        {/* In-Bill count badge */}
                        {inBill && (
                          <div className="absolute top-1.5 right-1.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-neutral-950 text-[10px] font-bold shadow-md">
                            x{inBill.quantity}
                          </div>
                        )}
                      </div>

                      {/* Content */}
                      <div className="p-2 space-y-0.5">
                        <h4 className="text-xs font-semibold text-neutral-100 line-clamp-1 group-hover:text-amber-400 transition-colors">
                          {food.name}
                        </h4>
                        <div className="flex items-baseline justify-between pt-0.5">
                          <span className="text-xs font-bold text-amber-400 tabular-nums">
                            {formatKHR(food.sellingPrice)}
                          </span>
                          <span className="text-[10px] text-neutral-500 tabular-nums">
                            {formatUSD(food.sellingPrice)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================================================= */}
        {/* RIGHT (OR EXPANDED) SECTION: SALES CARD & SALES BILL    */}
        {/* ======================================================= */}
        <div
          className={`${
            isCatalogCollapsed ? 'lg:col-span-12' : 'lg:col-span-5 xl:col-span-5'
          } space-y-3`}
        >
          {/* 1. កាតលក់ (Ultra-Compact Active Sales Card with Add-to-Table inside Numpad) */}
          <div
            ref={salesCardRef}
            className={`border rounded-2xl p-2.5 shadow-md transition-all ${
              activeFood
                ? 'bg-neutral-850 border-amber-500/60 ring-1 ring-amber-500/20'
                : 'bg-neutral-850/60 border-neutral-800'
            }`}
          >
            {activeFood ? (
              <div className="space-y-2">
                {/* Row 1: Combined Header + Dish Info + Table Badge + Delete + Close */}
                <div className="flex items-center gap-2 pb-1.5 border-b border-neutral-800">
                  <div className="w-9 h-9 rounded-lg bg-neutral-900 overflow-hidden shrink-0 border border-neutral-700">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={activeFood.image}
                      alt={activeFood.name}
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs sm:text-sm font-bold text-neutral-100 truncate leading-tight">
                        {activeFood.name}
                      </h4>
                      <span
                        className="text-[10px] px-1.5 py-0.5 rounded-md font-bold border shrink-0 leading-none"
                        style={{
                          backgroundColor: 'var(--t-accent-soft)',
                          borderColor: 'var(--t-accent-soft-border)',
                          color: 'var(--t-accent)',
                        }}
                      >
                        {currentTable}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 leading-tight mt-0.5">
                      <span className="truncate">{activeFood.category}</span>
                      <span>·</span>
                      <span className="font-bold text-amber-400 tabular-nums">
                        {formatKHR(activeFood.sellingPrice)}
                      </span>
                      <span className="text-[10px] tabular-nums">
                        ({formatUSD(activeSellingPrice)})
                      </span>
                    </div>
                  </div>
                  {isActiveAlreadyInBill && (
                    <button
                      type="button"
                      onClick={handleRemoveActiveFromBill}
                      className="w-7 h-7 rounded-lg border border-red-500/40 text-red-400 hover:bg-red-500/10 flex items-center justify-center shrink-0 transition-colors"
                      title="លុបចេញពីបុង"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFood(null);
                      setIsCatalogCollapsed(false);
                    }}
                    className="w-7 h-7 rounded-lg border border-neutral-700 bg-neutral-900 text-neutral-300 hover:text-neutral-100 flex items-center justify-center shrink-0 transition-colors"
                    title="បិទកាត"
                    aria-label="បិទកាត"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Row 2: Qty Controls & Editable Selling Price side-by-side */}
                <div className="grid grid-cols-2 gap-1.5">
                  {/* Qty Box */}
                  <div className="bg-neutral-900 px-2 py-1.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-1">
                    <span className="text-[11px] font-bold text-neutral-300 shrink-0 hidden sm:inline">
                      ចំនួន:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsFreshQty(false);
                        setActiveQuantity((q) => Math.max(1, q - 1));
                      }}
                      className="w-7 h-7 rounded-lg bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-200 hover:bg-neutral-700 shrink-0 transition-colors"
                      aria-label="បន្ថយចំនួន"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      value={activeQuantity}
                      onChange={(e) => {
                        setIsFreshQty(false);
                        setActiveQuantity(Math.max(1, parseInt(e.target.value) || 1));
                      }}
                      className="w-full min-w-0 text-center bg-transparent text-sm font-extrabold text-neutral-100 tabular-nums focus:outline-none"
                      aria-label="ចំនួន"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setIsFreshQty(false);
                        setActiveQuantity((q) => q + 1);
                      }}
                      className="w-7 h-7 rounded-lg bg-neutral-800 border border-neutral-700 flex items-center justify-center text-neutral-200 hover:bg-neutral-700 shrink-0 transition-colors"
                      aria-label="បន្ថែមចំនួន"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuantity(1);
                        setIsFreshQty(true);
                      }}
                      className="w-6 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-[11px] font-bold text-neutral-300 border border-neutral-700 shrink-0 transition-colors"
                      title="កំណត់ចំនួនឡើងវិញ"
                    >
                      C
                    </button>
                  </div>

                  {/* Selling Price Box */}
                  <div className="bg-neutral-900 px-2 py-1.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveSellingPrice((p) => Math.max(0, p - 500))}
                      className="w-7 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[11px] font-bold text-neutral-200 shrink-0 transition-colors"
                      title="-500៛"
                    >
                      −
                    </button>
                    <div className="flex-1 min-w-0 flex items-center justify-center gap-0.5">
                      <input
                        type="number"
                        step="500"
                        min="0"
                        value={activeSellingPrice}
                        onChange={(e) =>
                          setActiveSellingPrice(Math.max(0, parseFloat(e.target.value) || 0))
                        }
                        className="w-full min-w-0 bg-transparent text-center text-sm font-extrabold text-amber-400 tabular-nums focus:outline-none"
                        aria-label="ថ្លៃលក់"
                      />
                      <span className="text-[10px] font-bold text-amber-400 shrink-0">៛</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSellingPrice((p) => p + 500)}
                      className="w-7 h-7 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-[11px] font-bold text-neutral-200 shrink-0 transition-colors"
                      title="+500៛"
                    >
                      +
                    </button>
                    {isPriceModified && (
                      <button
                        type="button"
                        onClick={() => setActiveSellingPrice(activeFood.sellingPrice)}
                        className="w-6 h-7 rounded-lg border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0 hover:bg-amber-500/10 transition-colors"
                        title={`ត្រឡប់តម្លៃដើម (${formatKHR(activeFood.sellingPrice)})`}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Row 3: Ultra-Compact Numpad (0-9, ⌫) WITH Add-to-Table Button INSIDE! */}
                <div className="grid grid-cols-7 gap-1">
                  {[1, 2, 3, 4, 5, 6].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleQuantityDigit(num)}
                      className={`h-8 rounded-lg text-xs font-extrabold tabular-nums border transition-all ${
                        activeQuantity === num
                          ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                          : 'bg-neutral-900 text-neutral-100 border-neutral-700 hover:border-amber-500/60 hover:text-amber-400'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleQuantityBackspace}
                    className="h-8 rounded-lg text-xs font-bold border border-neutral-700 bg-neutral-900 text-neutral-200 hover:border-red-500/50 hover:text-red-400 flex items-center justify-center transition-colors"
                    title="លុបលេខចុងក្រោយ"
                    aria-label="លុបលេខចុងក្រោយ"
                  >
                    <Delete className="w-4 h-4" />
                  </button>

                  {[7, 8, 9, 0].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleQuantityDigit(num)}
                      className={`h-8 rounded-lg text-xs font-extrabold tabular-nums border transition-all ${
                        activeQuantity === num
                          ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                          : 'bg-neutral-900 text-neutral-100 border-neutral-700 hover:border-amber-500/60 hover:text-amber-400'
                      }`}
                    >
                      {num}
                    </button>
                  ))}

                  {/* Integrated Add/Update Table Button inside Numpad */}
                  <button
                    type="button"
                    onClick={handleSaveActiveToBill}
                    className="col-span-3 h-8 rounded-lg theme-cta text-xs font-extrabold flex items-center justify-center gap-1 px-2 transition-all whitespace-nowrap overflow-hidden"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                    <span className="truncate">
                      {isActiveAlreadyInBill
                        ? `កែប្រែ ${currentTable}`
                        : `បញ្ចូល ${currentTable}`}
                    </span>
                  </button>
                </div>

                {/* Row 4: Single-line Note + Subtotal + Profit */}
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="text"
                    value={activeNote}
                    onChange={(e) => setActiveNote(e.target.value)}
                    placeholder="ចំណាំ (មិនម្ទេស, ផ្អែមតិច...)"
                    className="flex-1 min-w-0 bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1 text-[11px] font-medium text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-500"
                  />
                  <div className="shrink-0 flex items-center gap-2 px-2 py-1 rounded-lg bg-neutral-900 border border-neutral-800 text-[11px]">
                    <span className="font-extrabold text-neutral-100 tabular-nums">
                      {formatKHR(activeSubtotal)}
                    </span>
                    <span
                      className="font-extrabold tabular-nums"
                      style={{
                        color: activeProfit >= 0 ? 'var(--t-emerald-text)' : 'var(--t-rose-text)',
                      }}
                    >
                      {activeProfit >= 0 ? '+' : ''}
                      {formatKHR(activeProfit)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between py-1 px-1 text-xs">
                <span className="font-bold text-neutral-200">
                  កាតលក់: <span className="text-amber-400">{currentTable || 'មិនទាន់មានតុ'}</span>
                </span>
                <span className="font-medium text-neutral-400">
                  {foodItems.length === 0 ? 'សូមបញ្ចូលមុខម្ហូបជាមុន' : 'ជ្រើសរើសម្ហូបពីបញ្ជី ៣ ជួរ'}
                </span>
              </div>
            )}
          </div>

          {/* 2. បញ្ជីលក់សម្រាប់តុនេះ (Sales Bill Table) */}
          <div className="bg-neutral-850 border border-neutral-800 rounded-2xl shadow-sm flex flex-col overflow-hidden">
            {/* Header */}
            <div className="p-2.5 border-b border-neutral-800 flex items-center justify-between bg-neutral-900/50">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-amber-500" />
                <span className="text-xs font-bold text-neutral-100">
                  បញ្ជីលក់: <span className="text-amber-400">{currentTable || 'មិនទាន់មានតុ'}</span>
                </span>
                <span className="text-[11px] px-2 py-0.2 rounded-full bg-neutral-800 text-neutral-300 font-mono">
                  {currentTableOrders.length} មុខ
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {currentTable && currentTableOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleOpenTransferModal('transfer', currentTable)}
                    className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-amber-400 hover:text-amber-300 transition-colors text-xs font-semibold flex items-center gap-1 border border-neutral-700/80 shadow-sm"
                    title={`ផ្ទេរ ឬផ្គួបតុ ${currentTable}`}
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>ផ្ទេរ / ផ្គួបតុ</span>
                  </button>
                )}
                {currentTable && (
                  <button
                    type="button"
                    onClick={() => handleClearTableToIdle(currentTable)}
                    className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors text-xs flex items-center gap-1"
                    title="សំអាតតុឱ្យត្រឡប់ទៅស្ថានភាពទំនេរ"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{currentTableOrders.length > 0 ? 'សំអាត' : 'ទំនេរ'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Bill Table */}
            <div className="overflow-x-auto max-h-72 overflow-y-auto scrollbar-thin">
              {currentTableOrders.length === 0 ? (
                <div className="py-8 text-center text-xs text-neutral-500 space-y-1">
                  <p>
                    {currentTable
                      ? `មិនទាន់មានមុខម្ហូបក្នុង ${currentTable} នៅឡើយទេ។`
                      : 'សូមបន្ថែមតុ និងមុខម្ហូបដើម្បីចាប់ផ្ដើមលក់។'}
                  </p>
                </div>
              ) : (
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-800 text-[11px] text-neutral-400 bg-neutral-900/40">
                      <th className="py-2 px-2.5 font-medium">ល.រ</th>
                      <th className="py-2 px-2 font-medium">ឈ្មោះម្ហូប</th>
                      <th className="py-2 px-2 font-medium text-center">ចំនួន</th>
                      <th className="py-2 px-2 font-medium text-right">តម្លៃ</th>
                      <th className="py-2 px-2 font-medium text-right">សរុប</th>
                      <th className="py-2 px-2.5 font-medium text-center">សកម្មភាព</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-800/80">
                    <AnimatePresence initial={false}>
                      {currentTableOrders.map((item, idx) => (
                        <motion.tr
                          key={`${currentTable}-${item.itemId}-${item.sellingPrice}-${(item.note || '').trim()}-${idx}`}
                          layout="position"
                          initial={{ opacity: 0, y: -10, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, x: 18, transition: { duration: 0.16, ease: 'easeIn' } }}
                          transition={{
                            opacity: { duration: 0.2, ease: 'easeOut' },
                            y: { type: 'spring', stiffness: 460, damping: 32 },
                            scale: { duration: 0.18, ease: 'easeOut' },
                            layout: { duration: 0.18, ease: 'easeOut' },
                          }}
                          className={`hover:bg-neutral-800/40 transition-colors ${
                            activeFood?.id === item.itemId ? 'bg-amber-500/10' : ''
                          }`}
                        >
                          <td className="py-2 px-2.5 text-neutral-500 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-2">
                            <div className="font-medium text-neutral-200">{item.name}</div>
                            {item.note && (
                              <div className="text-[10px] text-amber-400/90">*{item.note}</div>
                            )}
                          </td>
                          <td className="py-2 px-2 text-center font-bold tabular-nums text-neutral-100">
                            <motion.span
                              key={item.quantity}
                              initial={{ scale: 1.3, opacity: 0.7 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ duration: 0.22, ease: 'easeOut' }}
                              className="inline-block"
                            >
                              {item.quantity}
                            </motion.span>
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-neutral-400">
                            <div>{formatKHR(item.sellingPrice)}</div>
                            {(() => {
                              const orig = foodItems.find((f) => f.id === item.itemId);
                              if (orig && orig.sellingPrice !== item.sellingPrice) {
                                return (
                                  <span className="text-[9px] text-amber-400 font-semibold">
                                    កែតម្លៃ
                                  </span>
                                );
                              }
                              return null;
                            })()}
                          </td>
                          <td className="py-2 px-2 text-right font-semibold tabular-nums text-neutral-100">
                            <motion.span
                              key={item.sellingPrice * item.quantity}
                              initial={{ opacity: 0.65, y: -3 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.18, ease: 'easeOut' }}
                              className="inline-block"
                            >
                              {formatKHR(item.sellingPrice * item.quantity)}
                            </motion.span>
                          </td>
                          <td className="py-2 px-2.5 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleEditBillItem(item)}
                                className="p-1 rounded text-neutral-400 hover:text-amber-400 hover:bg-neutral-800 transition-colors"
                                title="កែប្រែ"
                              >
                                <Edit2 className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteBillItem(item.itemId)}
                                className="p-1 rounded text-neutral-400 hover:text-red-400 hover:bg-neutral-800 transition-colors"
                                title="លុប"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </AnimatePresence>
                  </tbody>
                </table>
              )}
            </div>

            {/* Bill Summary Footer */}
            {currentTableOrders.length > 0 && (
              <div className="p-3 bg-neutral-900 border-t border-neutral-800 space-y-2">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center justify-between text-emerald-400">
                    <span className="flex items-center gap-1 font-medium text-[11px]">
                      <TrendingUp className="w-3 h-3" />
                      សរុបចំណេញ:
                    </span>
                    <span className="tabular-nums font-bold font-mono">
                      +{formatKHR(totalProfit)} ({((totalProfit / (totalAmount || 1)) * 100).toFixed(0)}%)
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between border-t border-neutral-800 pt-1.5 text-neutral-100">
                    <div>
                      <span className="text-sm font-bold">សរុបបុង {currentTable}:</span>
                      <span className="text-[11px] text-neutral-400 ml-1.5">
                        ({formatUSD(totalAmount)})
                      </span>
                    </div>
                    <span className="text-base font-bold text-amber-400 tabular-nums">
                      {formatKHR(totalAmount)}
                    </span>
                  </div>
                </div>

                {/* Checkout Button */}
                <button
                  type="button"
                  onClick={handleOpenCheckout}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs sm:text-sm transition-colors shadow-md shadow-amber-500/20"
                >
                  <Receipt className="w-4 h-4" />
                  <span>គិតលុយ {currentTable} & បោះពុម្ពបុង</span>
                  <ChevronRight className="w-4 h-4 ml-auto" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Checkout Modal (Discounts + Dual USD/KHR Quick Cash Calculator) */}
      {isCheckoutModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain">
          <div className="relative w-full max-w-md max-h-[92dvh] overflow-y-auto scrollbar-thin bg-neutral-900 border border-neutral-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-3.5 my-2 sm:my-auto">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
              <div className="flex items-center gap-2">
                <Coins className="w-4 h-4 text-amber-500" />
                <h3 className="text-sm font-bold text-neutral-100">
                  ទូទាត់ប្រាក់ {currentTable}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCheckoutModalOpen(false)}
                className="text-xs text-neutral-400 hover:text-neutral-200 px-2 py-1 rounded-lg hover:bg-neutral-800"
              >
                បិទ
              </button>
            </div>

            {/* Discount Controls (គ្មាន / % / ៛) */}
            <div className="p-2.5 bg-neutral-850 rounded-xl border border-neutral-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-neutral-300 flex items-center gap-1">
                  <Percent className="w-3.5 h-3.5 text-amber-400" />
                  <span>បញ្ចុះតម្លៃ (Discount)</span>
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-neutral-900 border border-neutral-800">
                  {(
                    [
                      { id: 'none', label: 'គ្មាន' },
                      { id: 'percent', label: '%' },
                      { id: 'amount', label: '៛' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setDiscountType(opt.id);
                        setDiscountValue(0);
                        if (opt.id === 'none' && cashReceivedUsd === 0) {
                          setCashReceived(totalAmount);
                        }
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                        discountType === opt.id
                          ? 'bg-amber-500 text-neutral-950'
                          : 'text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {discountType !== 'none' && (
                <div className="space-y-1.5">
                  <input
                    type="number"
                    min="0"
                    max={discountType === 'percent' ? 100 : totalAmount}
                    step={discountType === 'percent' ? '1' : '500'}
                    value={discountValue || ''}
                    onChange={(e) => {
                      const raw = parseFloat(e.target.value) || 0;
                      const clamped =
                        discountType === 'percent'
                          ? Math.min(Math.max(0, raw), 100)
                          : Math.min(Math.max(0, raw), totalAmount);
                      setDiscountValue(clamped);
                      const disc =
                        discountType === 'percent'
                          ? Math.round((totalAmount * clamped) / 100)
                          : Math.round(clamped);
                      if (cashReceivedUsd === 0) {
                        setCashReceived(Math.max(0, totalAmount - disc));
                      }
                    }}
                    placeholder={
                      discountType === 'percent'
                        ? 'បញ្ចូល % (ឧ. 10)'
                        : 'បញ្ចូលទឹកប្រាក់បញ្ចុះ (៛)'
                    }
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs font-bold text-neutral-100 focus:outline-none focus:border-amber-500 tabular-nums"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {(discountType === 'percent' ? [5, 10, 15, 20] : [1000, 2000, 5000, 10000]).map(
                      (preset) => {
                        const capped =
                          discountType === 'percent' ? preset : Math.min(preset, totalAmount);
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setDiscountValue(capped);
                              const disc =
                                discountType === 'percent'
                                  ? Math.round((totalAmount * capped) / 100)
                                  : Math.round(capped);
                              if (cashReceivedUsd === 0) {
                                setCashReceived(Math.max(0, totalAmount - disc));
                              }
                            }}
                            className="px-2 py-0.5 rounded-md bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-[10px] font-semibold text-neutral-300 tabular-nums"
                          >
                            {discountType === 'percent' ? `${preset}%` : formatKHR(preset)}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Total due */}
            <div className="p-3 bg-neutral-850 rounded-xl border border-neutral-800 text-center space-y-0.5">
              {checkoutDiscountAmount > 0 && (
                <div className="flex items-center justify-center gap-2 text-[11px] text-neutral-400 tabular-nums">
                  <span className="line-through">{formatKHR(totalAmount)}</span>
                  <span className="text-emerald-400 font-bold">
                    -{formatKHR(checkoutDiscountAmount)}
                    {discountType === 'percent' ? ` (${discountValue}%)` : ''}
                  </span>
                </div>
              )}
              <div className="text-[11px] text-neutral-400">
                ទឹកប្រាក់ត្រូវទូទាត់ ({currentTable})
              </div>
              <div className="text-xl font-bold text-amber-400 tabular-nums">
                {formatKHR(netPayableAmount)}
              </div>
              <div className="text-xs text-neutral-400 tabular-nums">
                {formatUSD(netPayableAmount)} · អត្រា 1$ = {KHR_PER_USD.toLocaleString('en-US')}៛
              </div>
            </div>

            {/* Payment Method Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-neutral-300">វិធីទូទាត់:</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    paymentMethod === 'cash'
                      ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                      : 'bg-neutral-850 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
                  }`}
                >
                  <DollarSign className="w-4 h-4 mb-1" />
                  <span>សាច់ប្រាក់សុទ្ធ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('khqr')}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    paymentMethod === 'khqr'
                      ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                      : 'bg-neutral-850 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
                  }`}
                >
                  <QrCode className="w-4 h-4 mb-1" />
                  <span>ស្កេន KHQR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('card')}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    paymentMethod === 'card'
                      ? 'bg-amber-500 text-neutral-950 border-amber-500 shadow-sm'
                      : 'bg-neutral-850 text-neutral-300 border-neutral-800 hover:bg-neutral-800'
                  }`}
                >
                  <CreditCard className="w-4 h-4 mb-1" />
                  <span>កាតធនាគារ</span>
                </button>
              </div>
            </div>

            {/* Dual USD + KHR Quick Cash Calculator */}
            {paymentMethod === 'cash' ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-neutral-300 block mb-1 font-semibold">
                      ប្រាក់រៀល (KHR ៛)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="500"
                      value={cashReceived || ''}
                      onChange={(e) => setCashReceived(Math.max(0, parseFloat(e.target.value) || 0))}
                      placeholder="0"
                      className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3 py-2 text-sm text-neutral-100 font-bold focus:outline-none focus:border-amber-500 tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-neutral-300 block mb-1 font-semibold">
                      ប្រាក់ដុល្លារ (USD $)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={cashReceivedUsd || ''}
                      onChange={(e) =>
                        setCashReceivedUsd(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      placeholder="0"
                      className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3 py-2 text-sm text-neutral-100 font-bold focus:outline-none focus:border-amber-500 tabular-nums"
                    />
                  </div>
                </div>

                {/* Quick Cash Calculation Module */}
                <div
                  className="rounded-xl border p-2.5 space-y-2"
                  style={{
                    backgroundColor: 'var(--t-surface-nested)',
                    borderColor: 'var(--t-border-strong)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                      style={{ color: 'var(--t-text-primary)' }}
                    >
                      <Calculator className="w-3.5 h-3.5" style={{ color: 'var(--t-accent)' }} />
                      <span>គណនាប្រាក់អាប់រហ័ស</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCashCalcMode('set')}
                        className="px-2 py-0.5 rounded-md border text-[10px] font-bold transition-colors"
                        style={
                          cashCalcMode === 'set'
                            ? {
                                backgroundColor: 'var(--t-accent)',
                                borderColor: 'var(--t-accent)',
                                color: 'var(--t-accent-on-solid)',
                              }
                            : {
                                backgroundColor: 'var(--t-surface-card)',
                                borderColor: 'var(--t-border)',
                                color: 'var(--t-text-muted)',
                              }
                        }
                      >
                        ជំនួស (=)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCashCalcMode('add')}
                        className="px-2 py-0.5 rounded-md border text-[10px] font-bold transition-colors"
                        style={
                          cashCalcMode === 'add'
                            ? {
                                backgroundColor: 'var(--t-emerald)',
                                borderColor: 'var(--t-emerald)',
                                color: '#052e16',
                              }
                            : {
                                backgroundColor: 'var(--t-surface-card)',
                                borderColor: 'var(--t-border)',
                                color: 'var(--t-text-muted)',
                              }
                        }
                      >
                        បូកបន្ថែម (+)
                      </button>
                    </div>
                  </div>

                  {/* Quick KHR Bills */}
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setCashReceivedUsd(0);
                        setCashReceived(netPayableAmount);
                      }}
                      className="px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors"
                      style={{
                        backgroundColor: 'var(--t-accent-soft)',
                        borderColor: 'var(--t-accent-soft-border)',
                        color: 'var(--t-accent)',
                      }}
                    >
                      គ្រប់លុយ
                    </button>
                    {[10000, 20000, 50000, 100000, 200000].map((val) => (
                      <button
                        key={`khr-${val}`}
                        type="button"
                        onClick={() => {
                          if (cashCalcMode === 'add') {
                            setCashReceived((prev) => prev + val);
                          } else {
                            setCashReceivedUsd(0);
                            setCashReceived(val);
                          }
                        }}
                        className="px-2 py-1 rounded-lg border text-[10px] font-bold tabular-nums transition-colors"
                        style={{
                          backgroundColor: 'var(--t-surface-card)',
                          borderColor: 'var(--t-border-strong)',
                          color: 'var(--t-text-primary)',
                        }}
                      >
                        {cashCalcMode === 'add' ? `+${formatKHR(val)}` : formatKHR(val)}
                      </button>
                    ))}
                  </div>

                  {/* Quick USD Bills */}
                  <div className="flex items-center gap-1 flex-wrap">
                    {[1, 5, 10, 20, 50, 100].map((usd) => (
                      <button
                        key={`usd-${usd}`}
                        type="button"
                        onClick={() => {
                          if (cashCalcMode === 'add') {
                            setCashReceivedUsd((prev) => prev + usd);
                          } else {
                            setCashReceived(0);
                            setCashReceivedUsd(usd);
                          }
                        }}
                        className="px-2.5 py-1 rounded-lg border text-[10px] font-bold tabular-nums transition-colors"
                        style={{
                          backgroundColor: 'var(--t-emerald-soft)',
                          borderColor: 'var(--t-emerald-border)',
                          color: 'var(--t-emerald-text)',
                        }}
                      >
                        {cashCalcMode === 'add' ? `+$${usd}` : `$${usd}`}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setCashReceived(0);
                        setCashReceivedUsd(0);
                      }}
                      className="ml-auto px-2 py-1 rounded-lg border text-[10px] font-bold transition-colors"
                      style={{
                        backgroundColor: 'var(--t-rose-soft)',
                        borderColor: 'var(--t-rose-border)',
                        color: 'var(--t-rose-text)',
                      }}
                    >
                      សម្អាត (0)
                    </button>
                  </div>
                </div>

                {/* Combined received & smart change breakdown in BOTH KHR and USD */}
                {(() => {
                  const wholeUsdChange =
                    cashChangeKhr >= KHR_PER_USD ? Math.floor(cashChangeKhr / KHR_PER_USD) : 0;
                  const remKhrChange =
                    wholeUsdChange > 0
                      ? Math.round((cashChangeKhr - wholeUsdChange * KHR_PER_USD) / 100) * 100
                      : 0;

                  return (
                    <div
                      className="p-2.5 rounded-xl border space-y-1.5 text-xs"
                      style={{
                        backgroundColor: 'var(--t-surface-nested)',
                        borderColor: 'var(--t-border-strong)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span style={{ color: 'var(--t-text-muted)' }}>
                          ទទួលសរុប (រៀល + ដុល្លារ):
                        </span>
                        <span
                          className="font-bold tabular-nums"
                          style={{ color: 'var(--t-text-primary)' }}
                        >
                          {formatKHR(totalCashTenderedKhr)} ({formatUSD(totalCashTenderedKhr)})
                        </span>
                      </div>
                      <div
                        className="flex items-center justify-between gap-2 pt-1.5 border-t"
                        style={{ borderColor: 'var(--t-border)' }}
                      >
                        <span className="font-bold" style={{ color: 'var(--t-text-primary)' }}>
                          ប្រាក់អាប់ជូន:
                        </span>
                        <span
                          className="font-extrabold tabular-nums text-right"
                          style={{
                            color:
                              cashChangeKhr >= 0 ? 'var(--t-emerald-text)' : 'var(--t-rose-text)',
                          }}
                        >
                          {cashChangeKhr >= 0
                            ? `${formatKHR(cashChangeKhr)} (${formatUSD(cashChangeKhr)})`
                            : `នៅខ្វះ ${formatKHR(-cashChangeKhr)} (${formatUSD(-cashChangeKhr)})`}
                        </span>
                      </div>
                      {cashChangeKhr >= KHR_PER_USD && (
                        <div
                          className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg border text-[11px] font-bold tabular-nums"
                          style={{
                            backgroundColor: 'var(--t-emerald-soft)',
                            borderColor: 'var(--t-emerald-border)',
                            color: 'var(--t-emerald-text)',
                          }}
                        >
                          <span>ណែនាំអាប់លុយ ($ + ៛):</span>
                          <span>
                            ${wholeUsdChange}
                            {remKhrChange > 0 ? ` + ${formatKHR(remKhrChange)}` : ''}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            ) : paymentMethod === 'khqr' ? (
              <div className="p-3 bg-neutral-850 rounded-xl border border-neutral-800 text-center space-y-1.5">
                <div className="w-32 h-32 mx-auto bg-white p-2 rounded-xl flex items-center justify-center">
                  <div className="text-center">
                    <QrCode className="w-24 h-24 text-neutral-900 mx-auto" />
                    <div className="text-[8px] font-bold text-red-600">KHQR PAY</div>
                  </div>
                </div>
                <p className="text-xs text-neutral-300 font-medium">
                  ស្កេនទូទាត់ {formatKHR(netPayableAmount)} ({formatUSD(netPayableAmount)})
                </p>
              </div>
            ) : (
              <div className="p-3 bg-neutral-850 rounded-xl border border-neutral-800 text-center text-xs text-neutral-300">
                សូមរៀបចំម៉ាស៊ីន POS ឬប៉ះកាត (Tap to Pay) · {formatKHR(netPayableAmount)}
              </div>
            )}

            {/* Confirm Checkout Button */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsCheckoutModalOpen(false)}
                className="flex-1 px-3 py-2 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold transition-colors"
              >
                ត្រឡប់ក្រោយ
              </button>
              <button
                type="button"
                onClick={handleConfirmCheckout}
                disabled={paymentMethod === 'cash' && totalCashTenderedKhr < netPayableAmount}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-neutral-950 text-xs font-bold transition-colors shadow-md shadow-amber-500/20"
              >
                <Check className="w-3.5 h-3.5" />
                <span>បញ្ចប់ការលក់ & បោះពុម្ព</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* 4. TRANSFER & MERGE TABLES MODAL (ផ្ទេរតុ / ផ្គួបតុ 2+)     */}
      {/* ========================================================= */}
      {isTransferModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain animate-in fade-in duration-150"
          onClick={() => setIsTransferModalOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsTransferModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-lg bg-neutral-900 border border-neutral-700 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4 my-4 sm:my-auto max-h-[90dvh] overflow-y-auto scrollbar-thin"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  {transferModalMode === 'merge' ? (
                    <GitMerge className="w-4 h-4" />
                  ) : (
                    <ArrowRightLeft className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-neutral-100">
                    {transferModalMode === 'merge'
                      ? 'ផ្គួបតុ (Merge Tables)'
                      : 'ផ្ទេរមុខម្ហូប / ប្តូរតុ (Transfer Table)'}
                  </h3>
                  <p className="text-[11px] text-neutral-400">
                    {transferModalMode === 'merge'
                      ? 'ជ្រើសរើសតុ ២ ឬច្រើនតុដែលមានភ្ញៀវ ដើម្បីផ្គួបបញ្ចូលគ្នាជាវិក្កយបត្រតែមួយ'
                      : `រើភ្ញៀវពី ${effectiveTransferSource} ទៅតុផ្សេងទៀត`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTransferModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-200 hover:bg-neutral-800 transition-colors"
                aria-label="បិទ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-neutral-850 border border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setTransferModalMode('transfer');
                  setIsCreatingTransferTable(false);
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  transferModalMode === 'transfer'
                    ? 'theme-cta shadow-sm'
                    : 'text-neutral-300 hover:text-neutral-100 hover:bg-neutral-800'
                }`}
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>ផ្ទេរតុ (1 → 1)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTransferModalMode('merge');
                  setIsCreatingTransferTable(false);
                  if (mergeSelectedTables.length === 0 && occupiedTables.length >= 2) {
                    setMergeSelectedTables(occupiedTables.slice(0, 2));
                    if (!targetTableForMerge) setTargetTableForMerge(occupiedTables[0]);
                  }
                }}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                  transferModalMode === 'merge'
                    ? 'theme-cta shadow-sm'
                    : 'text-neutral-300 hover:text-neutral-100 hover:bg-neutral-800'
                }`}
              >
                <GitMerge className="w-3.5 h-3.5" />
                <span>ផ្គួបតុ (2+ → 1)</span>
              </button>
            </div>

            {transferModalMode === 'transfer' ? (
              <>
                <div className="p-3 bg-neutral-850 rounded-xl border border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">តុដើមដែលត្រូវផ្ទេរ:</span>
                    <span className="font-bold text-amber-400 px-2 py-0.5 rounded-lg bg-neutral-900 border border-neutral-700">
                      {effectiveTransferSource}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-400">ចំនួនកុម្ម៉ង់:</span>
                    <span className="font-semibold text-neutral-200 tabular-nums">
                      {effectiveTransferSourceOrders.length} មុខ · សរុប{' '}
                      {formatKHR(
                        effectiveTransferSourceOrders.reduce(
                          (acc, it) => acc + it.sellingPrice * it.quantity,
                          0
                        )
                      )}
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-neutral-800/80 text-[11px] text-neutral-400 flex flex-wrap gap-1.5">
                    {effectiveTransferSourceOrders.slice(0, 4).map((it, i) => (
                      <span
                        key={`${it.itemId}-${i}`}
                        className="px-2 py-0.5 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-300"
                      >
                        {it.name} x{it.quantity}
                      </span>
                    ))}
                    {effectiveTransferSourceOrders.length > 4 && (
                      <span className="px-2 py-0.5 rounded-md bg-neutral-900 text-amber-400 font-medium">
                        +{effectiveTransferSourceOrders.length - 4} មុខទៀត
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-neutral-200">
                      ជ្រើសរើសតុគោលដៅ (តុដែលត្រូវរើទៅ):
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCreatingTransferTable(!isCreatingTransferTable)}
                      className="text-amber-400 hover:text-amber-300 text-xs font-semibold flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>បង្កើតតុថ្មី</span>
                    </button>
                  </div>

                  {isCreatingTransferTable && (
                    <form
                      onSubmit={handleCreateAndSelectTransferTable}
                      className="flex items-center gap-2 p-2 bg-neutral-850 rounded-xl border border-amber-500/40"
                    >
                      <input
                        type="text"
                        required
                        autoFocus
                        value={newTransferTableName}
                        onChange={(e) => setNewTransferTableName(e.target.value)}
                        placeholder="វាយឈ្មោះតុ (ឧ. តុ ៦, តុ ធំ ១)..."
                        className="flex-1 bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs rounded-lg transition-colors whitespace-nowrap"
                      >
                        បង្កើត
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreatingTransferTable(false)}
                        className="p-1 text-neutral-400 hover:text-neutral-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-56 overflow-y-auto scrollbar-thin p-1">
                    {tablesList
                      .filter((tbl) => tbl !== effectiveTransferSource)
                      .map((tbl) => {
                        const items = ordersByTable[tbl] || [];
                        const isOccupied = items.length > 0;
                        const isSelected = targetTableForTransfer === tbl;
                        const tblTotal = items.reduce(
                          (acc, it) => acc + it.sellingPrice * it.quantity,
                          0
                        );
                        return (
                          <button
                            key={tbl}
                            type="button"
                            onClick={() => setTargetTableForTransfer(tbl)}
                            className={`px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-1.5 min-w-0 transition-all ${
                              isSelected
                                ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-md ring-2 ring-amber-400/40 font-bold'
                                : isOccupied
                                ? 'bg-neutral-850 text-neutral-200 border-amber-500/40 hover:bg-neutral-800'
                                : 'bg-neutral-850 text-neutral-200 border-neutral-800 hover:border-neutral-700 hover:bg-neutral-800'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{
                                  backgroundColor: isSelected
                                    ? 'var(--t-accent-on-solid)'
                                    : isOccupied
                                    ? 'var(--t-amber)'
                                    : 'var(--t-emerald)',
                                }}
                              />
                              <span className="text-xs font-bold truncate leading-none">{tbl}</span>
                            </div>
                            <span
                              className={`text-[10px] font-bold tabular-nums shrink-0 ${
                                isSelected
                                  ? 'text-neutral-950'
                                  : isOccupied
                                  ? 'text-amber-400'
                                  : 'text-emerald-400'
                              }`}
                            >
                              {isOccupied ? formatKHR(tblTotal) : 'ទំនេរ'}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                {targetTableForTransfer && (
                  <div
                    className={`p-3 rounded-xl border text-xs space-y-1 ${
                      (ordersByTable[targetTableForTransfer]?.length || 0) > 0
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    }`}
                  >
                    <div className="font-semibold flex items-center gap-1.5">
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>
                        {(ordersByTable[targetTableForTransfer]?.length || 0) > 0
                          ? `តុ "${targetTableForTransfer}" មានកុម្ម៉ង់ស្រាប់ (${ordersByTable[targetTableForTransfer]?.length} មុខ)៖`
                          : `តុ "${targetTableForTransfer}" កំពុងទំនេរ៖`}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-neutral-300">
                      {(ordersByTable[targetTableForTransfer]?.length || 0) > 0
                        ? `មុខម្ហូប ${effectiveTransferSourceOrders.length} មុខពី "${effectiveTransferSource}" នឹងបូកបញ្ចូលគ្នាជាមួយ "${targetTableForTransfer}" ហើយ "${effectiveTransferSource}" នឹងទំនេរវិញ។`
                        : `មុខម្ហូប ${effectiveTransferSourceOrders.length} មុខ នឹងផ្ទេរទៅ "${targetTableForTransfer}" ហើយ "${effectiveTransferSource}" នឹងទំនេរវិញ។`}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2 border-t border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setIsTransferModalOpen(false)}
                    className="flex-1 px-3 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold transition-colors"
                  >
                    បោះបង់
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmTransfer}
                    disabled={
                      !effectiveTransferSource ||
                      !targetTableForTransfer ||
                      targetTableForTransfer === effectiveTransferSource
                    }
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-neutral-950 text-xs font-bold transition-colors shadow-md shadow-amber-500/20"
                  >
                    <ArrowRightLeft className="w-3.5 h-3.5" />
                    <span>
                      {targetTableForTransfer
                        ? `ផ្ទេរទៅ ${targetTableForTransfer}`
                        : 'សូមជ្រើសរើសតុ'}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-neutral-200">
                      ១. ជ្រើសរើសតុដែលត្រូវផ្គួប ({mergeSelectedTables.length} តុ):
                    </label>
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => {
                          setMergeSelectedTables([...occupiedTables]);
                          if (!targetTableForMerge && occupiedTables[0]) {
                            setTargetTableForMerge(occupiedTables[0]);
                          }
                        }}
                        className="text-amber-400 hover:underline"
                      >
                        ជ្រើសទាំងអស់
                      </button>
                      <span className="text-neutral-600">·</span>
                      <button
                        type="button"
                        onClick={() => setMergeSelectedTables([])}
                        className="text-neutral-400 hover:text-neutral-200"
                      >
                        សម្អាត
                      </button>
                    </div>
                  </div>

                  {occupiedTables.length < 2 ? (
                    <div className="p-3 rounded-xl border border-dashed border-neutral-700 text-xs text-neutral-400 text-center">
                      ត្រូវមានតុដែលកំពុងលក់យ៉ាងតិច ២ តុដើម្បីផ្គួបបញ្ចូលគ្នា។
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto scrollbar-thin p-0.5">
                      {occupiedTables.map((tbl) => {
                        const items = ordersByTable[tbl] || [];
                        const tblTotal = items.reduce(
                          (acc, it) => acc + it.sellingPrice * it.quantity,
                          0
                        );
                        const checked = mergeSelectedTables.includes(tbl);
                        return (
                          <button
                            key={tbl}
                            type="button"
                            aria-pressed={checked}
                            onClick={() => handleToggleMergeSource(tbl)}
                            className={`p-2 rounded-xl border text-left transition-all flex items-start justify-between gap-1.5 ${
                              checked
                                ? 'bg-amber-500/15 border-amber-500 text-neutral-100 ring-1 ring-amber-500/40'
                                : 'bg-neutral-850 border-neutral-800 text-neutral-300 hover:border-neutral-700'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold truncate">{tbl}</div>
                              <div className="text-[10px] text-amber-400 font-semibold tabular-nums mt-0.5">
                                {items.length} មុខ · {formatKHR(tblTotal)}
                              </div>
                            </div>
                            <span
                              className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                                checked
                                  ? 'bg-amber-500 border-amber-500 text-neutral-950'
                                  : 'border-neutral-600 bg-neutral-900'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-neutral-200">
                      ២. ដាក់ចូលតុគោលដៅ:
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCreatingTransferTable(!isCreatingTransferTable)}
                      className="text-amber-400 hover:text-amber-300 text-xs font-semibold flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>បង្កើតតុថ្មី</span>
                    </button>
                  </div>

                  {isCreatingTransferTable && (
                    <form
                      onSubmit={handleCreateAndSelectTransferTable}
                      className="flex items-center gap-2 p-2 bg-neutral-850 rounded-xl border border-amber-500/40"
                    >
                      <input
                        type="text"
                        required
                        autoFocus
                        value={newTransferTableName}
                        onChange={(e) => setNewTransferTableName(e.target.value)}
                        placeholder="វាយឈ្មោះតុថ្មី (ឧ. តុ VIP ធំ)..."
                        className="flex-1 bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-amber-500"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-neutral-950 font-bold text-xs rounded-lg whitespace-nowrap"
                      >
                        បង្កើត
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsCreatingTransferTable(false)}
                        className="p-1 text-neutral-400 hover:text-neutral-200"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </form>
                  )}

                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto scrollbar-thin">
                    {tablesList.map((tbl) => {
                      const isTarget = targetTableForMerge === tbl;
                      const isOccupied = (ordersByTable[tbl]?.length || 0) > 0;
                      return (
                        <button
                          key={tbl}
                          type="button"
                          onClick={() => setTargetTableForMerge(tbl)}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all ${
                            isTarget
                              ? 'bg-amber-500 text-neutral-950 border-amber-400 shadow-sm'
                              : isOccupied
                              ? 'bg-neutral-850 text-amber-300 border-amber-500/40 hover:bg-neutral-800'
                              : 'bg-neutral-850 text-emerald-300 border-neutral-800 hover:border-neutral-700'
                          }`}
                        >
                          {tbl}
                          {!isOccupied && ' (ទំនេរ)'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {targetTableForMerge && mergePreview.activeSourceTables.length > 0 && (
                  <div className="p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between font-bold text-emerald-300">
                      <span className="flex items-center gap-1.5">
                        <GitMerge className="w-3.5 h-3.5" />
                        <span>សង្ខេបក្រោយផ្គួប → {targetTableForMerge}</span>
                      </span>
                      <span className="tabular-nums text-emerald-200">
                        {formatKHR(mergePreview.mergedTotalKhr)} ({formatUSD(mergePreview.mergedTotalKhr)})
                      </span>
                    </div>
                    <p className="text-[11px] text-neutral-300 leading-relaxed">
                      ផ្គួបពីតុ៖ <span className="font-semibold text-neutral-100">{mergePreview.activeSourceTables.join(', ')}</span> → ចូលទៅ{' '}
                      <span className="font-semibold text-amber-300">{targetTableForMerge}</span> · សរុប {mergePreview.mergedLineCount} មុខ ({mergePreview.mergedDishQty} ចាន)។ តុដើមនឹងត្រឡប់ទៅទំនេរវិញ។
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2 border-t border-neutral-800">
                  <button
                    type="button"
                    onClick={() => setIsTransferModalOpen(false)}
                    className="flex-1 px-3 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold transition-colors"
                  >
                    បោះបង់
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmMerge}
                    disabled={
                      !targetTableForMerge ||
                      mergePreview.activeSourceTables.length === 0 ||
                      (mergeSelectedTables.length < 2 &&
                        !(ordersByTable[targetTableForMerge]?.length || 0))
                    }
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-neutral-950 text-xs font-bold transition-colors shadow-md shadow-amber-500/20"
                  >
                    <GitMerge className="w-3.5 h-3.5" />
                    <span>
                      {targetTableForMerge && mergePreview.activeSourceTables.length > 0
                        ? `ផ្គួប ${mergePreview.activeSourceTables.length} តុ → ${targetTableForMerge}`
                        : 'ជ្រើសយ៉ាងតិច ២ តុ'}
                    </span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {/* Edit Table Modal (Rename + Safe Delete inside) */}
      {isRenameModalOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-start sm:items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto overscroll-contain"
          onClick={() => setIsRenameModalOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsRenameModalOpen(false);
          }}
        >
          <div
            className="relative w-full max-w-sm bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl p-5 space-y-4 my-4 sm:my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
              <h3 className="text-base font-bold text-neutral-100 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-amber-400" />
                <span>កែប្រែតុ</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsRenameModalOpen(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
                aria-label="បិទ"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRenameTableSubmit} className="space-y-3.5">
              {tablesList.length > 1 && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-neutral-300">ជ្រើសរើសតុដែលត្រូវកែប្រែ:</label>
                  <select
                    value={tableToRename}
                    onChange={(e) => {
                      const nextTbl = e.target.value;
                      setTableToRename(nextTbl);
                      setRenameInputValue(nextTbl);
                      setRenameError('');
                    }}
                    className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-neutral-100 focus:outline-none focus:border-amber-500"
                  >
                    {tablesList.map((tbl) => (
                      <option key={tbl} value={tbl}>
                        {tbl}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-neutral-300">
                  ឈ្មោះតុថ្មីសម្រាប់ &quot;{tableToRename}&quot;:
                </label>
                <input
                  type="text"
                  autoFocus
                  maxLength={60}
                  value={renameInputValue}
                  onChange={(e) => {
                    setRenameInputValue(e.target.value);
                    if (renameError) setRenameError('');
                  }}
                  placeholder="ឧ. តុ ១, VIP 1, សួនច្បារ..."
                  className="w-full bg-neutral-850 border border-neutral-700 rounded-xl px-3.5 py-2.5 text-sm text-neutral-100 focus:outline-none focus:border-amber-500"
                />
                {renameError && (
                  <p className="text-xs text-red-400 font-medium pt-0.5">{renameError}</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="flex-1 px-3 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-xs font-semibold transition-colors"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-neutral-950 text-xs font-bold transition-colors shadow-md shadow-amber-500/20"
                >
                  <Check className="w-4 h-4" />
                  <span>រក្សាទុកឈ្មោះ</span>
                </button>
              </div>
            </form>

            {/* Safe Delete Table Action inside Edit Table Modal */}
            <div className="pt-3 border-t border-neutral-800 space-y-2">
              <p className="text-[11px] text-neutral-400">
                ចង់លុបតុនេះចេញពីប្រព័ន្ធមែនទេ? (មានសារបញ្ជាក់មុនពេលលុប)
              </p>
              <button
                type="button"
                onClick={() => {
                  const target = tableToRename;
                  setIsRenameModalOpen(false);
                  handleRequestDeleteTable(target);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors"
                style={{
                  backgroundColor: 'var(--t-rose-soft)',
                  borderColor: 'var(--t-rose-border)',
                  color: 'var(--t-rose-text)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>លុបតុ &quot;{tableToRename}&quot;</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Dialog for Add Table / Delete Table / Clear Table */}
      <ConfirmDialog
        isOpen={!!pendingConfirm}
        title={
          pendingConfirm?.type === 'add-table'
            ? 'បញ្ជាក់ការបន្ថែមតុថ្មី'
            : pendingConfirm?.type === 'delete-table'
            ? 'បញ្ជាក់ការលុបតុ'
            : 'បញ្ជាក់ការសំអាតតុ'
        }
        message={
          pendingConfirm?.type === 'add-table'
            ? `តើលោកអ្នកពិតជាចង់បន្ថែមតុថ្មី "${pendingConfirm.tableName}" ចូលក្នុងបញ្ជីមែនទេ?`
            : pendingConfirm?.type === 'delete-table'
            ? `តើលោកអ្នកពិតជាចង់លុបតុ "${pendingConfirm.tableName}" ចេញពីប្រព័ន្ធមែនទេ?`
            : `តើលោកអ្នកពិតជាចង់សំអាតកុម្ម៉ង់ទាំងអស់សម្រាប់ "${pendingConfirm?.tableName || ''}" ឱ្យត្រឡប់ទៅស្ថានភាពទំនេរ (Idle) មែនទេ?`
        }
        warningText={
          pendingConfirm?.type === 'delete-table' && pendingConfirm.itemCount > 0
            ? `ប្រយ័ត្ន៖ តុ "${pendingConfirm.tableName}" កំពុងមានមុខម្ហូបចំនួន ${pendingConfirm.itemCount} មុខ! ការលុបតុនេះនឹងលុបទិន្នន័យកុម្ម៉ង់ទាំងនោះផងដែរ។`
            : pendingConfirm?.type === 'clear-table'
            ? `មុខម្ហូបចំនួន ${pendingConfirm.itemCount} មុខនឹងត្រូវសំអាតចេញ ហើយស្ថានភាពតុនឹងត្រឡប់ទៅ "ទំនេរ"។`
            : undefined
        }
        confirmLabel={
          pendingConfirm?.type === 'add-table'
            ? 'បញ្ជាក់បន្ថែម'
            : pendingConfirm?.type === 'delete-table'
            ? 'បញ្ជាក់លុបតុ'
            : 'បញ្ជាក់សំអាត'
        }
        cancelLabel="បោះបង់"
        variant={
          pendingConfirm?.type === 'delete-table'
            ? 'danger'
            : pendingConfirm?.type === 'clear-table'
            ? 'warning'
            : 'primary'
        }
        onConfirm={handleExecuteConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
