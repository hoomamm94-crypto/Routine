import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { FOODS, type Food, type FoodCategory } from '../data/foods';
import { useAppData } from '../hooks/useAppData';
import { useBackClose } from '../hooks/useBackClose';
import { useToast } from '../hooks/useToast';
import { useI18n } from '../i18n/I18nContext';
import type { StringKey } from '../i18n/strings';
import { fiberFor } from '../services/nutrition';
import { LIMITS } from '../services/targets';
import { BackIcon, CloseIcon, LeafIcon } from './Icons';
import { NumberField, inRange, parseNum } from './NumberField';

type Filter = 'all' | FoodCategory;
const CATS: [Filter, StringKey][] = [
  ['all', 'allFoods'], ['vegetable', 'catVegetable'], ['fruit', 'catFruit'],
  ['grain', 'catGrain'], ['legume', 'catLegume'], ['seed', 'catSeed'],
];

interface Props {
  open: boolean;
  initialFilter: Filter;
  onClose: () => void;
}

/** One shared sheet for adding any food. Vegetables and fiber both come from the same entry. */
export function FoodSheet({ open, initialFilter, onClose }: Props) {
  const close = useBackClose(open, onClose);
  if (!open) return null;
  return <SheetBody initialFilter={initialFilter} close={close} />;
}

function SheetBody({ initialFilter, close }: { initialFilter: Filter; close: () => void }) {
  const { t, lang } = useI18n();
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Food | 'custom' | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FOODS.filter((f) => (filter === 'all' || f.category === filter) &&
      (!q || f.en.toLowerCase().includes(q) || f.ar.includes(q)))
      .sort((a, b) => a[lang].localeCompare(b[lang], lang));
  }, [filter, query, lang]);

  return (
    <div className="overlay" onClick={close}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title" onClick={(e) => e.stopPropagation()}>
        <header className="sheet__head">
          {selected && (
            <button type="button" className="icon-btn" aria-label={t('back')} onClick={() => setSelected(null)}><BackIcon /></button>
          )}
          <h2 id="sheet-title">{selected === 'custom' ? t('customFood') : selected ? selected[lang] : t('chooseFood')}</h2>
          <button type="button" className="icon-btn" aria-label={t('close')} onClick={close}><CloseIcon /></button>
        </header>

        {selected === null && (
          <>
            <input className="search" type="search" placeholder={t('search')} value={query}
              onChange={(e) => setQuery(e.target.value)} aria-label={t('search')} />
            <div className="chips" role="tablist">
              {CATS.map(([c, key]) => (
                <button key={c} type="button" role="tab" aria-selected={filter === c}
                  className={`chip ${filter === c ? 'chip--on' : ''}`} onClick={() => setFilter(c)}>
                  {t(key)}
                </button>
              ))}
            </div>
            <ul className="food-picker">
              {list.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setSelected(f)} data-testid={`food-${f.id}`}>
                    <span className="food-picker__name">
                      {f.isVegetable && <LeafIcon width={14} height={14} className="veg-dot" />}
                      {f[lang]}
                    </span>
                    <span className="muted small">{lang === 'ar' ? f.servingAr : f.servingEn} · {t('fiberCalc', { n: fiberFor(f, f.servingG) })}</span>
                  </button>
                </li>
              ))}
              {list.length === 0 && <li className="muted pad">{t('noResults')}</li>}
              <li>
                <button type="button" onClick={() => setSelected('custom')} data-testid="food-custom">
                  <span className="food-picker__name">+ {t('customFood')}</span>
                </button>
              </li>
            </ul>
          </>
        )}
        {selected && selected !== 'custom' && <FoodAmount food={selected} done={close} />}
        {selected === 'custom' && <CustomFood done={close} defaultVeg={initialFilter === 'vegetable'} />}
      </div>
    </div>
  );
}

function FoodAmount({ food, done }: { food: Food; done: () => void }) {
  const { t, n, lang } = useI18n();
  const { addFood } = useAppData();
  const { show } = useToast();
  const [mode, setMode] = useState<'servings' | 'grams'>('servings');
  const [servings, setServings] = useState('1');
  const [grams, setGrams] = useState(String(food.servingG));
  const [error, setError] = useState<string | null>(null);
  const saving = useRef(false);

  const amountG = mode === 'servings' ? (parseNum(servings) ?? 0) * food.servingG : parseNum(grams) ?? 0;
  const fiber = fiberFor(food, amountG);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const [min, max] = LIMITS.foodGrams;
    if (!inRange(amountG, min, max)) {
      setError(t('invalidNumber', { min, max }) + ` (${t('g')})`);
      return;
    }
    if (saving.current) return; // one tap = one entry
    saving.current = true;
    const entry = await addFood({
      foodId: food.id, name: food.en, grams: Math.round(amountG), fiberG: fiber, isVegetable: food.isVegetable,
    });
    if (entry) show({ text: `${food[lang]} ✓` });
    done();
  };

  return (
    <form className="sheet__body form" onSubmit={submit} noValidate>
      <p className="muted">
        {t('serving')}: {lang === 'ar' ? food.servingAr : food.servingEn} · {t('per100', { n: food.fiberPer100g })}
      </p>
      {food.isVegetable && <p className="hint hint--veg">{t('vegCounts')}</p>}
      <fieldset className="field choice">
        <legend>{t('quantityBy')}</legend>
        <div className="choice__options">
          {(['servings', 'grams'] as const).map((m) => (
            <label key={m} className={`chip ${mode === m ? 'chip--on' : ''}`}>
              <input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} />
              {m === 'servings' ? t('byServings') : t('byGrams')}
            </label>
          ))}
        </div>
      </fieldset>
      {mode === 'servings' ? (
        <div className="stepper">
          <button type="button" className="btn btn--ghost" aria-label="−"
            onClick={() => setServings(String(Math.max(0.5, (parseNum(servings) ?? 1) - 0.5)))}>−</button>
          <NumberField name="servings" label={t('servingsCount')} value={servings} onChange={setServings} min={0.25} max={20} step={0.5} decimal />
          <button type="button" className="btn btn--ghost" aria-label="+"
            onClick={() => setServings(String((parseNum(servings) ?? 0) + 0.5))}>+</button>
        </div>
      ) : (
        <NumberField name="grams" label={t('grams')} value={grams} onChange={setGrams} min={1} max={2000} />
      )}
      <p className="calc" data-testid="fiber-preview">
        {n(Math.round(amountG))} {t('g')} → <strong>{t('fiberCalc', { n: n(fiber, 1) })}</strong>
      </p>
      {error && <small className="field__error" role="alert">{error}</small>}
      <button type="submit" className="btn btn--primary btn--block" data-testid="food-submit">{t('addToToday')}</button>
    </form>
  );
}

function CustomFood({ done, defaultVeg }: { done: () => void; defaultVeg: boolean }) {
  const { t } = useI18n();
  const { addFood } = useAppData();
  const { show } = useToast();
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const [fiber, setFiber] = useState('');
  const [isVeg, setIsVeg] = useState(defaultVeg);
  const [tried, setTried] = useState(false);
  const saving = useRef(false);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => nameRef.current?.focus(), []);

  const g = parseNum(grams);
  const f = parseNum(fiber);
  const errs = {
    name: name.trim() ? null : '—',
    grams: inRange(g, ...LIMITS.foodGrams) ? null : t('invalidNumber', { min: LIMITS.foodGrams[0], max: LIMITS.foodGrams[1] }),
    fiber: inRange(f, ...LIMITS.fiberEntryG) && (g === null || f <= g) ? null : t('invalidNumber', { min: 0, max: Math.min(LIMITS.fiberEntryG[1], g ?? 100) }),
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (errs.name || errs.grams || errs.fiber || saving.current) return;
    saving.current = true;
    await addFood({ foodId: null, name: name.trim().slice(0, 100), grams: Math.round(g!), fiberG: Math.round(f! * 10) / 10, isVegetable: isVeg });
    show({ text: `${name.trim()} ✓` });
    done();
  };

  return (
    <form className="sheet__body form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="cf-name">{t('foodName')}</label>
        <input id="cf-name" ref={nameRef} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !!errs.name} />
      </div>
      <div className="grid-2">
        <NumberField name="cf-grams" label={t('grams')} value={grams} onChange={setGrams} error={tried ? errs.grams : null} />
        <NumberField name="cf-fiber" label={t('fiberGrams')} value={fiber} onChange={setFiber} decimal error={tried ? errs.fiber : null} />
      </div>
      <label className="check">
        <input type="checkbox" checked={isVeg} onChange={(e) => setIsVeg(e.target.checked)} />
        {t('isVegetable')}
      </label>
      <button type="submit" className="btn btn--primary btn--block">{t('addToToday')}</button>
    </form>
  );
}
