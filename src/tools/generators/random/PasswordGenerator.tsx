'use client';

/*
 * Passwords exist only in this component's state. Nothing here writes them to storage, to the address bar or to a network request, and
 * tests/privacy-generators.test.ts fails if code is added that does.
 */
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { CheckField, NumberField, SliderField, TextField } from '@/components/ui/Field';
import { Badge, EmptyState, Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { defaultPasswordSettings, generatePasswords, MAX_PASSWORD_LENGTH, MAX_PASSWORDS, MIN_PASSWORD_LENGTH, strengthOf, type PasswordBatch, type PasswordSettings, type Strength } from '@/lib/random/password';
import { SYMBOLS } from '@/lib/random/strings';

const DEFAULT_SETTINGS: PasswordSettings = { ...defaultPasswordSettings, length: 20 };
const DEFAULT_COUNT = '1';

function make(settings: PasswordSettings, count: string): PasswordBatch {
  return generatePasswords(settings, count.trim() === '' ? Number.NaN : Number(count));
}

const STRENGTH: Record<Strength, { en: string; bn: string; tone: 'danger' | 'warning' | 'success' }> = {
  'very-weak': { en: 'Very weak', bn: 'খুবই দুর্বল', tone: 'danger' },
  weak: { en: 'Weak', bn: 'দুর্বল', tone: 'danger' },
  fair: { en: 'Fair', bn: 'মোটামুটি', tone: 'warning' },
  strong: { en: 'Strong', bn: 'শক্তিশালী', tone: 'success' },
  'very-strong': { en: 'Very strong', bn: 'অত্যন্ত শক্তিশালী', tone: 'success' }
};

const charClass = (c: string): string | undefined => (/\d/.test(c) ? 'pw__d' : /\p{L}/u.test(c) ? undefined : 'pw__s');

function Password({ value, shown, label, hiddenLabel }: { value: string; shown: boolean; label: string; hiddenLabel: string }) {
  const chars = Array.from(value);
  return shown ? (
    <span className="pw__text" data-testid="password">
      {chars.map((c, i) => (
        <span key={i} className={charClass(c)}>
          {c}
        </span>
      ))}
    </span>
  ) : (
    <span className="pw__text pw__mask" role="img" aria-label={`${hiddenLabel} (${label})`}>
      {'•'.repeat(chars.length)}
    </span>
  );
}

export default function PasswordGenerator() {
  const { m, t } = useI18n();
  const [settings, setSettings] = useState<PasswordSettings>(DEFAULT_SETTINGS);
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [batch, setBatch] = useState<PasswordBatch | null>(() => make(DEFAULT_SETTINGS, DEFAULT_COUNT));
  const [shown, setShown] = useState(true);

  const change = (patch: Partial<PasswordSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    setBatch(make(next, count));
  };
  const changeCount = (value: string) => {
    setCount(value);
    setBatch(make(settings, value));
  };

  const error = batch && !batch.ok ? batch.error : null;
  const passwords = batch && batch.ok ? batch.passwords : [];
  const info = batch && batch.ok ? batch.info : null;
  const rating = info ? STRENGTH[strengthOf(info.bits)] : null;

  return (
    <div className="stack">
      <Panel title={m.common.options} icon="sliders">
        <div className="stack">
          <SliderField
            label={t('Length', 'দৈর্ঘ্য')}
            value={settings.length}
            min={8}
            max={64}
            hardMin={MIN_PASSWORD_LENGTH}
            hardMax={MAX_PASSWORD_LENGTH}
            unit={t('characters', 'অক্ষর')}
            onChange={(length) => change({ length: Math.round(length) })}
          />
          <fieldset className="stack stack--sm" style={{ border: 0, margin: 0, padding: 0, minWidth: 0 }}>
            <legend className="field__label" style={{ padding: 0 }}>
              {t('Use these types of characters', 'যে ধরনের অক্ষর থাকবে')}
            </legend>
            <div className="row" style={{ gap: 'var(--space-5)' }}>
              <CheckField label={t('Lowercase (a–z)', 'ছোট হাতের (a–z)')} checked={settings.lower} onChange={(lower) => change({ lower })} />
              <CheckField label={t('Uppercase (A–Z)', 'বড় হাতের (A–Z)')} checked={settings.upper} onChange={(upper) => change({ upper })} />
              <CheckField label={t('Digits (0–9)', 'অঙ্ক (0–9)')} checked={settings.digits} onChange={(digits) => change({ digits })} />
              <CheckField label={t('Symbols', 'চিহ্ন')} checked={settings.symbols} onChange={(symbols) => change({ symbols })} />
            </div>
          </fieldset>
          {settings.symbols ? (
            <div className="row row--top" style={{ gap: 'var(--space-3)', alignItems: 'flex-end' }}>
              <TextField
                className="grow"
                label={t('Symbols to use', 'যে চিহ্ন ব্যবহার হবে')}
                mono
                value={settings.symbolSet}
                onChange={(symbolSet) => change({ symbolSet })}
                hint={t('Remove the ones a website does not accept. Spaces are ignored.', 'যে চিহ্ন কোনো ওয়েবসাইট নেয় না তা মুছে দিন। স্পেস উপেক্ষা করা হয়।')}
              />
              <Button size="sm" variant="ghost" icon="undo" onClick={() => change({ symbolSet: SYMBOLS })} disabled={settings.symbolSet === SYMBOLS}>
                {t('Reset symbols', 'চিহ্ন রিসেট')}
              </Button>
            </div>
          ) : null}
          <div className="row" style={{ gap: 'var(--space-5)' }}>
            <CheckField label={t('Every chosen type at least once', 'বাছা প্রতিটি ধরন অন্তত একবার')} checked={settings.requireEach} onChange={(requireEach) => change({ requireEach })} />
            <CheckField label={t('Leave out look-alikes (i l 1 L o 0 O)', 'দেখতে একরকম অক্ষর বাদ (i l 1 L o 0 O)')} checked={settings.excludeLookAlike} onChange={(excludeLookAlike) => change({ excludeLookAlike })} />
            <CheckField label={t('Leave out awkward symbols ( ) [ ] { } / \\ \' " ~ , ; : . < >', 'ঝামেলার চিহ্ন বাদ ( ) [ ] { } / \\ \' " ~ , ; : . < >')} checked={settings.excludeAwkwardSymbols} onChange={(excludeAwkwardSymbols) => change({ excludeAwkwardSymbols })} disabled={!settings.symbols} />
            <CheckField label={t('No repeated characters', 'একই অক্ষর দুইবার নয়')} checked={settings.noRepeat} onChange={(noRepeat) => change({ noRepeat })} />
          </div>
          <div className="row" style={{ gap: 'var(--space-5)', alignItems: 'flex-end' }}>
            <NumberField label={t('How many', 'কতগুলো')} value={count} min={1} max={MAX_PASSWORDS} step={1} onChange={changeCount} hint={t(`1 to ${MAX_PASSWORDS}`, `১ থেকে ${MAX_PASSWORDS}`)} />
            <Button variant="primary" icon="refresh" onClick={() => setBatch(make(settings, count))}>
              {t('Generate again', 'আবার তৈরি করুন')}
            </Button>
          </div>
        </div>
      </Panel>

      {error ? <Status kind="error">{error}</Status> : null}

      <Panel
        title={passwords.length === 1 ? t('Password', 'পাসওয়ার্ড') : t('Passwords', 'পাসওয়ার্ড')}
        icon="key"
        actions={
          <>
            <Button size="sm" icon={shown ? 'eye-off' : 'eye'} onClick={() => setShown(!shown)} aria-pressed={!shown} disabled={passwords.length === 0}>
              {shown ? t('Hide', 'লুকান') : t('Show', 'দেখান')}
            </Button>
            {passwords.length > 1 ? <CopyButton getText={() => passwords.join('\n')} label={t('Copy all', 'সব কপি')} /> : null}
            <Button size="sm" variant="ghost" icon="eraser" onClick={() => setBatch(null)} disabled={batch === null}>
              {t('Clear', 'মুছুন')}
            </Button>
          </>
        }
      >
        {passwords.length > 0 ? (
          <ul className="pwlist" aria-label={t('Generated passwords', 'তৈরি পাসওয়ার্ড')}>
            {passwords.map((p, i) => (
              <li className="pw" key={`${i}-${p.length}`}>
                <Password value={p} shown={shown} label={`${i + 1}`} hiddenLabel={t('Hidden password', 'লুকানো পাসওয়ার্ড')} />
                <CopyButton text={p} iconOnly label={t(`Copy password ${i + 1}`, `পাসওয়ার্ড ${i + 1} কপি করুন`)} />
              </li>
            ))}
          </ul>
        ) : batch === null ? (
          <EmptyState icon="key" title={t('Cleared', 'মুছে ফেলা হয়েছে')}>
            {t('The passwords were removed from this page. Press Generate again to make new ones.', 'পাসওয়ার্ডগুলো এই পাতা থেকে সরানো হয়েছে। নতুন পেতে “আবার তৈরি করুন” চাপুন।')}
          </EmptyState>
        ) : (
          <EmptyState icon="key" title={t('No password yet', 'এখনো পাসওয়ার্ড নেই')}>
            {t('Fix the setting above to make a password.', 'পাসওয়ার্ড তৈরি করতে উপরের সেটিং ঠিক করুন।')}
          </EmptyState>
        )}
      </Panel>

      {info && rating ? (
        <>
          <section aria-label={t('Strength', 'শক্তি')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
            <Stat label={t('Strength of these settings', 'এই সেটিংয়ের শক্তি')} value={<Badge tone={rating.tone}>{t(rating.en, rating.bn)}</Badge>} />
            <Stat label={t('Randomness', 'Randomness')} value={`${info.bits.toFixed(1)} ${t('bits', 'বিট')}`} />
            <Stat label={t('Characters to choose from', 'বাছাইয়ের অক্ষর')} value={String(info.poolSize)} />
          </section>
          <Status kind="info">
            {t(
              'The rating describes the settings, not any password you invent: it counts how many different passwords these settings can make, and each extra bit doubles the guesses an attacker would need. It is a rule of thumb, not a guarantee.',
              'রেটিং সেটিংয়ের কথা বলে, আপনার নিজের বানানো কোনো পাসওয়ার্ডের নয়: এই সেটিং কত রকম আলাদা পাসওয়ার্ড বানাতে পারে তা গোনা হয়, আর প্রতি অতিরিক্ত বিটে আক্রমণকারীর অনুমানের সংখ্যা দ্বিগুণ হয়। এটি মোটামুটি নিয়ম, নিশ্চয়তা নয়।'
            )}
          </Status>
        </>
      ) : null}

      <Status kind="info" title={t('Private by design', 'ডিজাইনেই প্রাইভেট')}>
        {t(
          'Passwords are made in this page with your browser’s secure random number generator (crypto.getRandomValues). They are never sent anywhere and never saved: not in cookies, not in the browser’s storage, not in the address bar. They are gone when you close or reload the page. Keep the ones you need in a password manager and use a different password for every account. A copied password can stay on the clipboard until you copy something else, and some systems keep a clipboard history.',
          'পাসওয়ার্ড এই পাতাতেই আপনার ব্রাউজারের secure random number generator (crypto.getRandomValues) দিয়ে তৈরি হয়। কোথাও পাঠানো হয় না, কোথাও সংরক্ষণও হয় না: কুকিতে নয়, ব্রাউজারের স্টোরেজে নয়, অ্যাড্রেস বারেও নয়। পাতা বন্ধ বা রিলোড করলেই তা চলে যায়। দরকারি পাসওয়ার্ড একটি password manager-এ রাখুন এবং প্রতিটি অ্যাকাউন্টে আলাদা পাসওয়ার্ড দিন। কপি করা পাসওয়ার্ড অন্য কিছু কপি না করা পর্যন্ত ক্লিপবোর্ডে থেকে যেতে পারে, আর কিছু সিস্টেম ক্লিপবোর্ডের ইতিহাস রাখে।'
        )}
      </Status>
    </div>
  );
}
