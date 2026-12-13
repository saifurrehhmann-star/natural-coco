import { Plus, Trash2 } from 'lucide-react';
import type { VariationGroup } from '@/types';

interface Props {
  value: VariationGroup[];
  onChange: (groups: VariationGroup[]) => void;
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Product options such as Size (500ml / 1 Litre), each with an extra price. */
export function VariationsEditor({ value, onChange }: Props) {
  const updateGroup = (index: number, patch: Partial<VariationGroup>) =>
    onChange(value.map((group, i) => (i === index ? { ...group, ...patch } : group)));

  const addGroup = () =>
    onChange([
      ...value,
      {
        id: newId('g'),
        name: value.length === 0 ? 'Size' : '',
        type: 'single',
        required: true,
        options: [
          { id: newId('o'), label: '', priceDelta: 0 },
          { id: newId('o'), label: '', priceDelta: 0 },
        ],
      },
    ]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-palm-700 block">Options (e.g. Size: 500ml / 1 Litre)</span>
          <span className="text-[11px] text-palm-500">Extra price is added to the product price. Use 0 for the basic option.</span>
        </div>
        <button type="button" onClick={addGroup} className="flex items-center gap-1 rounded-full border border-palm-300 px-3 py-1.5 text-xs font-bold text-palm-800 hover:bg-palm-50 cursor-pointer">
          <Plus size={14} /> Add Option Group
        </button>
      </div>

      {value.length === 0 && <p className="rounded-2xl bg-cream-50 px-3 py-2.5 text-xs text-palm-500">No options. Customers buy this product as it is.</p>}

      {value.map((group, gi) => (
        <div key={group.id} className="rounded-2xl border border-palm-200 bg-cream-50/60 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={group.name}
              onChange={(e) => updateGroup(gi, { name: e.target.value })}
              placeholder="Group name, e.g. Size"
              className="checkout-input flex-1 min-w-[10rem] py-2 text-base sm:text-xs font-bold"
            />
            <button type="button" onClick={() => onChange(value.filter((_, i) => i !== gi))} className="rounded-full p-2 text-coral-600 hover:bg-coral-50 cursor-pointer" aria-label="Remove option group">
              <Trash2 size={16} />
            </button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-palm-700">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={group.required} onChange={(e) => updateGroup(gi, { required: e.target.checked })} className="rounded text-palm-600" />
              Customer must choose one
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={group.type === 'multi'} onChange={(e) => updateGroup(gi, { type: e.target.checked ? 'multi' : 'single' })} className="rounded text-palm-600" />
              Can choose more than one
            </label>
          </div>
          <div className="space-y-2">
            {group.options.map((option, oi) => (
              <div key={option.id} className="flex items-center gap-2">
                <input
                  value={option.label}
                  onChange={(e) => updateGroup(gi, { options: group.options.map((o, i) => (i === oi ? { ...o, label: e.target.value } : o)) })}
                  placeholder={oi === 0 ? 'e.g. 500ml' : 'e.g. 1 Litre'}
                  className="checkout-input flex-1 py-2 text-base sm:text-xs"
                />
                <span className="text-xs font-bold text-palm-500">+ Rs.</span>
                <input
                  type="number"
                  min="0"
                  value={option.priceDelta}
                  onChange={(e) => updateGroup(gi, { options: group.options.map((o, i) => (i === oi ? { ...o, priceDelta: Math.max(0, Number(e.target.value) || 0) } : o)) })}
                  className="checkout-input w-20 sm:w-24 py-2 text-base sm:text-xs"
                  aria-label="Extra price"
                />
                <button
                  type="button"
                  onClick={() => updateGroup(gi, { options: group.options.filter((_, i) => i !== oi) })}
                  className="rounded-full p-1.5 text-palm-400 hover:text-coral-600 cursor-pointer"
                  aria-label="Remove option"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => updateGroup(gi, { options: [...group.options, { id: newId('o'), label: '', priceDelta: 0 }] })}
              className="flex items-center gap-1 text-xs font-bold text-palm-700 hover:text-palm-900 cursor-pointer"
            >
              <Plus size={13} /> Add option
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
