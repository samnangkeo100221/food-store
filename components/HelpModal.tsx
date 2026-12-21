'use client';

import React, { useMemo, useState } from 'react';
import {
  X,
  HelpCircle,
  Search,
  LogIn,
  ShoppingCart,
  ArrowLeftRight,
  GitMerge,
  DollarSign,
  UtensilsCrossed,
  BarChart3,
  WifiOff,
  Printer,
  ShieldCheck,
  Palette,
  Power,
  Lightbulb,
} from 'lucide-react';
import { STORE_NAME } from '@/lib/data';

interface HelpModalProps {
  isOpen: boolean;
  exchangeRate: number;
  onClose: () => void;
}

interface HelpSection {
  id: string;
  category: string;
  title: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  summary: string;
  steps: string[];
  tip?: string;
}

function buildHelpSections(exchangeRate: number): HelpSection[] {
  const rateText = exchangeRate.toLocaleString('en-US');
  return [
    {
      id: 'login',
      category: 'គណនី',
      title: 'ការចូលប្រព័ន្ធ និងបែងចែកសិទ្ធិ (៣ គណនី)',
      icon: LogIn,
      summary:
        'កម្មវិធីបំបែកសិទ្ធិជា ៣ គណនីដាច់ដោយឡែក គឺ ម្ចាស់, ហាងទី២ និង ហាងទី៣ ដើម្បីកុំឲ្យទិន្នន័យលាយឡំគ្នា។',
      steps: [
        'ម្ចាស់ហាង៖ ជ្រើសផ្ទាំង «ម្ចាស់» រួចបញ្ចូល Gmail និងលេខសម្ងាត់ (ឬចូលដោយ Google Gmail) ដើម្បីមើលសរុបទាំង ២ ហាង និងគ្រប់គ្រងគណនី។',
        'ហាងទី២ និង ហាងទី៣៖ ជ្រើសឈ្មោះហាង រួចបញ្ចូលតែលេខកូដ PIN (មិនបាច់វាយឈ្មោះអ្នកប្រើទេ)។',
        'ម្ចាស់អាចកែប្រែឈ្មោះហាង Gmail និងលេខសម្ងាត់របស់គ្រប់គណនីបាននៅក្នុង «ការកំណត់ → គ្រប់គ្រងគណនី»។',
      ],
      tip: 'គណនីហាងនីមួយៗមើល និងកែប្រែបានតែទិន្នន័យសាខារបស់ខ្លួនឯងប៉ុណ្ណោះ។',
    },
    {
      id: 'pos-sales',
      category: 'ការលក់',
      title: 'របៀបកម្មង់ម្ហូប និងគិតលុយ (POS)',
      icon: ShoppingCart,
      summary:
        'បន្ថែមមុខម្ហូបចូលតុបានលឿន កែចំនួន តម្លៃ ចំណាំពិសេស និងគិតលុយជាប្រាក់រៀល ឬដុល្លារ។',
      steps: [
        'ជ្រើសតុដែលភ្ញៀវអង្គុយនៅជួរប៊ូតុងតុខាងលើ (រៀបជាពីរជួរដេកងាយចុច)។',
        'ស្វែងរកមុខម្ហូបតាមប្រអប់ស្វែងរក ប្រភេទម្ហូប ឬអក្សរដំបូង រួចចុចលើកាតម្ហូបដើម្បីបន្ថែម។',
        'នៅក្នុងកាតវិក្កយបត្រខាងស្តាំ អ្នកអាចចុច + / - កែចំនួន ចុចរូបខ្មៅដៃកែតម្លៃលក់ ឬចុច «ចំណាំ» (ឧ. មិនដាក់ប៊ីចេង, ហឹរតិច)។',
        'ចុច «គិតលុយ & ចេញវិក្កយបត្រ» ជ្រើសវិធីទូទាត់ (សាច់ប្រាក់ / KHQR / កាត) រួចបញ្ជាក់។',
      ],
      tip: 'ពេលទូទាត់សាច់ប្រាក់ អ្នកអាចប្តូររវាងរៀល (៛) និងដុល្លារ ($) ប្រព័ន្ធគណនាប្រាក់អាប់ស្វ័យប្រវត្តិ។',
    },
    {
      id: 'exchange-rate',
      category: 'ការលក់',
      title: 'ការកែប្រែអត្រាប្តូរប្រាក់ (KHR / USD)',
      icon: DollarSign,
      summary: `បច្ចុប្បន្នកម្មវិធីកំពុងប្រើអត្រា 1$ = ${rateText}៛ ហើយអ្នកអាចកែប្រែបានគ្រប់ពេល។`,
      steps: [
        'នៅលើទំព័រលក់ (POS) មើលប្រអប់អត្រាប្តូរប្រាក់នៅខាងឆ្វេងប៊ូតុង «បន្ថែមតុ»។',
        'ចុចលើប៊ូតុង «1$ = ' + rateText + '៛» ដើម្បីបើកប្រអប់កែប្រែ។',
        'បញ្ចូលអត្រាថ្មី (ឧទាហរណ៍: 4000, 4100, 4200) រួចចុចសញ្ញា ✓ ឬ Enter ដើម្បីរក្សាទុក។',
        'តម្លៃដុល្លារទាំងអស់លើកាតម្ហូប បុងគិតលុយ វិក្កយបត្រ 80mm និងរបាយការណ៍នឹងប្តូរតាមអត្រាថ្មីភ្លាមៗ។',
      ],
      tip: 'វិក្កយបត្រនីមួយៗរក្សាទុកអត្រាប្តូរប្រាក់នៅពេលចេញបុង ដើម្បីឲ្យប្រវត្តិលក់ត្រឹមត្រូវជានិច្ច។',
    },
    {
      id: 'tables',
      category: 'តុ',
      title: 'ការគ្រប់គ្រងតុ៖ បន្ថែម លុប និងរៀបតុថ្មី',
      icon: Printer,
      summary: 'បង្កើត ឬលុបតុតាមតម្រូវការហាង និងសម្អាតតុសម្រាប់ភ្ញៀវថ្មីដោយសុវត្ថិភាព។',
      steps: [
        'ចុច «បន្ថែមតុ» ដើម្បីបង្កើតតុថ្មី (ឧ. តុ ១១, តុ VIP 2)។',
        'ជ្រើសតុដែលចង់លុប រួចចុច «លុបតុ» ហើយបញ្ជាក់ការលុប។',
        'ក្រោយភ្ញៀវគិតលុយរួច ឬចង់សម្អាតបញ្ជីតុសម្រាប់ភ្ញៀវថ្មី សូមចុចប៊ូតុង «រៀបតុថ្មី»។',
      ],
    },
    {
      id: 'transfer-merge',
      category: 'តុ',
      title: 'ផ្ទេរតុ (Transfer) និងផ្គួបតុ (Merge)',
      icon: ArrowLeftRight,
      summary: 'ផ្លាស់ប្តូរភ្ញៀវទៅតុទំនេរថ្មី ឬបញ្ចូលវិក្កយបត្រពី ២ តុឲ្យទៅជាបុងតែមួយ។',
      steps: [
        'ផ្ទេរតុ៖ ជ្រើសតុដែលមានការកម្មង់ រួចចុច «ផ្ទេរតុ» ជ្រើសតុទំនេរណាមួយ (ឬវាយឈ្មោះតុថ្មី) ហើយបញ្ជាក់។ ម្ហូបទាំងអស់នឹងរំកិលទៅតុថ្មី ហើយតុចាស់ក្លាយជាតុទំនេរ។',
        'ផ្គួបតុ៖ ជ្រើសតុដើម រួចចុច «ផ្គួបតុ» ជ្រើសតុគោលដៅដែលមានភ្ញៀវរួច។ ប្រព័ន្ធនឹងបង្ហាញបញ្ជីសរុប និងតម្លៃរួមជាមុន រួចបូកបញ្ចូលចំនួនម្ហូបដូចគ្នាដោយស្វ័យប្រវត្តិ។',
        'បើអ្នកជ្រើសតុមានភ្ញៀវពេលកំពុងប្រើ «ផ្ទេរតុ» ប្រព័ន្ធនឹងណែនាំឲ្យប្តូរទៅ «ផ្គួបតុ» ដើម្បីកុំឲ្យបាត់ទិន្នន័យ។',
      ],
      tip: 'តុដើមនឹងត្រូវសម្អាតដោយស្វ័យប្រវត្តិក្រោយផ្ទេរ ឬផ្គួបជោគជ័យ ហើយកម្មវិធីប្តូរទៅតុគោលដៅភ្លាមៗ។',
    },
    {
      id: 'menu',
      category: 'មុខម្ហូប',
      title: 'ការបន្ថែម និងគ្រប់គ្រងមុខម្ហូប',
      icon: UtensilsCrossed,
      summary: 'កម្មវិធីចាប់ផ្តើមដោយគ្មានទិន្នន័យគំរូ ដូច្នេះអ្នកអាចបញ្ចូលមុខម្ហូបពិតរបស់ហាងបានភ្លាមៗ។',
      steps: [
        'ចូលផ្ទាំង «ទំព័រអាហារ» នៅរបារខាងក្រោម រួចចុច «បន្ថែមមុខម្ហូប»។',
        'បញ្ចូលឈ្មោះ ប្រភេទ (អាចបង្កើតប្រភេទថ្មីបាន) អក្សរដំបូង ថ្លៃដើម និងថ្លៃលក់។ ប្រព័ន្ធគណនាប្រាក់ចំណេញ និងភាគរយស្វ័យប្រវត្តិ។',
        'អ្នកអាចថតរូបផ្ទាល់ដោយ Camera, Upload រូបពីទូរស័ព្ទ ឬចុច «រូបស្វ័យប្រវត្តិ»។',
        'ដោះធីក «មានលក់» បើមុខម្ហូបនោះអស់ពីស្តុកបណ្តោះអាសន្ន។',
      ],
    },
    {
      id: 'reports',
      category: 'របាយការណ៍',
      title: 'របាយការណ៍លក់ ចំណេញ-ខាត និងទិដ្ឋភាពម្ចាស់',
      icon: BarChart3,
      summary: 'តាមដានចំណូល ថ្លៃដើម ចំណេញសុទ្ធ និងបោះពុម្ពវិក្កយបត្រឡើងវិញបានគ្រប់ពេល។',
      steps: [
        'ចូលផ្ទាំង «របាយការណ៍» ដើម្បីត្រងមើលទិន្នន័យ៖ ថ្ងៃនេះ, ម្សិលមិញ, ៧ថ្ងៃចុងក្រោយ, ខែនេះ ឬទាំងអស់។',
        'ពិនិត្យក្រាហ្វិក ៧ ថ្ងៃ មុខម្ហូបលក់ដាច់បំផុត Top 5 និងចំណែកលក់តាមប្រភេទ។',
        'ចុច «បោះពុម្ព» នៅជួរវិក្កយបត្រណាមួយ ដើម្បីបើក និងព្រីនបុង 80mm ឡើងវិញ។',
        'គណនីម្ចាស់ហាងអាចមើលសរុបរួមទាំង ២ ហាងនៅផ្ទាំង «សរុបម្ចាស់ (២ ហាង)»។',
      ],
    },
    {
      id: 'offline-backup',
      category: 'ប្រព័ន្ធ',
      title: 'ប្រើក្រៅបណ្តាញ (PWA), Backup & Cloud',
      icon: WifiOff,
      summary: 'កម្មវិធីដំណើរការបានទោះគ្មានអ៊ីនធឺណិត និងអាចដំឡើងលើទូរស័ព្ទ ឬថេប្លេតបាន។',
      steps: [
        'ដំឡើង PWA៖ ចុចប៊ូតុង «ដំឡើងកម្មវិធី» នៅរបារខាងលើ ឬក្នុង «ការកំណត់» ដើម្បីប្រើដូច App ពិត។',
        'JSON Backup៖ ក្នុង «ការកំណត់» អ្នកអាចទាញយកឯកសារ Backup តាមសាខា ហើយស្ដារឡើងវិញពេលត្រូវការ។',
        'Supabase Cloud៖ បើភ្ជាប់ Supabase ទិន្នន័យនឹងធ្វើសមកាលកម្មស្វ័យប្រវត្តិ។ អាចចម្លង SQL ពីក្នុង «ការកំណត់» ទៅដំណើរការបាន។',
      ],
    },
    {
      id: 'themes-safety',
      category: 'ប្រព័ន្ធ',
      title: 'រចនាប័ទ្ម ៤ ពណ៌ និងការបិទកម្មវិធីដោយសុវត្ថិភាព',
      icon: Palette,
      summary: 'ប្តូរពណ៌កម្មវិធីតាមចំណូលចិត្ត និងបិទកម្មវិធីឲ្យរក្សាទុកទិន្នន័យបានពេញលេញ។',
      steps: [
        'ចុចប៊ូតុងរចនាប័ទ្ម ៤ ពណ៌នៅរបារខាងលើ ឬក្នុង «ការកំណត់» (ទឹកកក, ក្លាស៊ីក, រាត្រីពណ៌ស្វាយ, ឡាវេនឌ័រទន់)។',
        'ពេលបញ្ចប់ការលក់ប្រចាំថ្ងៃ សូមចុចប៊ូតុង Power (ពណ៌ក្រហម) ដើម្បីរក្សាទុកទិន្នន័យ និងចាកចេញដោយសុវត្ថិភាព។',
      ],
    },
  ];
}

const HELP_CATEGORIES = ['ទាំងអស់', 'គណនី', 'ការលក់', 'តុ', 'មុខម្ហូប', 'របាយការណ៍', 'ប្រព័ន្ធ'];

export default function HelpModal({ isOpen, exchangeRate, onClose }: HelpModalProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('ទាំងអស់');

  const sections = useMemo(() => buildHelpSections(exchangeRate), [exchangeRate]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sections.filter((sec) => {
      if (activeCategory !== 'ទាំងអស់' && sec.category !== activeCategory) return false;
      if (!q) return true;
      const haystack = `${sec.title} ${sec.summary} ${sec.steps.join(' ')} ${sec.tip || ''} ${sec.category}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [sections, activeCategory, searchQuery]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="ការណែនាំរបៀបប្រើប្រាស់"
    >
      <div className="theme-card w-full max-w-3xl rounded-3xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div
          className="px-5 py-4 flex items-center justify-between gap-3 border-b shrink-0"
          style={{ borderColor: 'var(--t-border-2)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl theme-crest flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold theme-title-gradient truncate">
                មគ្គុទ្ទេសក៍ប្រើប្រាស់ (Help)
              </h3>
              <p className="text-xs truncate" style={{ color: 'var(--t-text-3)' }}>
                {STORE_NAME} • ការណែនាំលម្អិតរបៀបប្រើប្រាស់កម្មវិធី
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="បិទផ្ទាំងជំនួយ"
            className="p-2 rounded-xl theme-surface-2 cursor-pointer shrink-0"
            style={{ color: 'var(--t-text-2)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + Category Filter */}
        <div
          className="px-4 sm:px-5 py-3 border-b space-y-2.5 shrink-0"
          style={{ borderColor: 'var(--t-border-2)' }}
        >
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--t-text-3)' }}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ស្វែងរកការណែនាំ (ឧ. ផ្ទេរតុ, ផ្គួបតុ, អត្រា, វិក្កយបត្រ)..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl text-sm border outline-none"
              style={{
                backgroundColor: 'var(--t-surface-2)',
                borderColor: 'var(--t-border-2)',
                color: 'var(--t-text-1)',
              }}
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {HELP_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border cursor-pointer ${
                    active ? 'theme-cta border-transparent' : 'theme-surface-2'
                  }`}
                  style={active ? undefined : { color: 'var(--t-text-2)' }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-3">
          {/* Quick Icons Legend */}
          {activeCategory === 'ទាំងអស់' && !searchQuery.trim() && (
            <div className="theme-surface-2 rounded-2xl p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="flex items-center gap-2" style={{ color: 'var(--t-text-2)' }}>
                <ArrowLeftRight className="w-4 h-4 shrink-0" style={{ color: 'var(--t-accent)' }} />
                <span>ផ្ទេរតុ</span>
              </div>
              <div className="flex items-center gap-2" style={{ color: 'var(--t-text-2)' }}>
                <GitMerge className="w-4 h-4 shrink-0" style={{ color: 'var(--t-accent)' }} />
                <span>ផ្គួបតុ</span>
              </div>
              <div className="flex items-center gap-2" style={{ color: 'var(--t-text-2)' }}>
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--t-emerald-text)' }} />
                <span>បំបែកសាខា 100%</span>
              </div>
              <div className="flex items-center gap-2" style={{ color: 'var(--t-text-2)' }}>
                <Power className="w-4 h-4 shrink-0" style={{ color: 'var(--t-rose-text)' }} />
                <span>បិទរក្សាទុក</span>
              </div>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2" style={{ color: 'var(--t-text-3)' }}>
              <HelpCircle className="w-8 h-8 mx-auto opacity-50" />
              <p className="text-sm">រកមិនឃើញការណែនាំត្រូវនឹងពាក្យស្វែងរកទេ</p>
            </div>
          ) : (
            filtered.map((sec) => {
              const Icon = sec.icon;
              return (
                <article key={sec.id} className="theme-surface-2 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: 'var(--t-accent-soft)',
                        color: 'var(--t-accent)',
                      }}
                    >
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm sm:text-base font-bold" style={{ color: 'var(--t-text-1)' }}>
                          {sec.title}
                        </h4>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md"
                          style={{
                            backgroundColor: 'var(--t-surface-1)',
                            color: 'var(--t-text-3)',
                          }}
                        >
                          {sec.category}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed mt-1" style={{ color: 'var(--t-text-2)' }}>
                        {sec.summary}
                      </p>
                    </div>
                  </div>

                  <ol className="space-y-1.5 pl-4 list-decimal text-xs sm:text-[13px] leading-relaxed" style={{ color: 'var(--t-text-1)' }}>
                    {sec.steps.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ol>

                  {sec.tip && (
                    <div
                      className="flex items-start gap-2 px-3 py-2 rounded-xl text-xs border"
                      style={{
                        backgroundColor: 'var(--t-amber-bg)',
                        color: 'var(--t-amber-text)',
                        borderColor: 'var(--t-amber-border)',
                      }}
                    >
                      <Lightbulb className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{sec.tip}</span>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3 border-t flex justify-end shrink-0"
          style={{ borderColor: 'var(--t-border-2)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="theme-cta px-6 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
          >
            យល់ព្រម / បិទ
          </button>
        </div>
      </div>
    </div>
  );
}
