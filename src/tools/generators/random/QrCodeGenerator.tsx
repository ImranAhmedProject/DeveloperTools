'use client';

import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CopyButton } from '@/components/ui/CopyButton';
import { CheckField, NumberField, SelectField, TextAreaField, TextField } from '@/components/ui/Field';
import { EmptyState, Stat } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { downloadBlob, downloadText } from '@/lib/download';
import { buildPayload, defaultFields, type PayloadFields, type PayloadKind } from '@/lib/qr/payloads';
import { checkColors, drawQr, ECC_LEVELS, ECC_RECOVERY, encodeQr, MAX_MARGIN, MAX_PIXELS, MIN_PIXELS, normalizeHex, pixelLayout, qrPath, qrSvg, totalModules, type Ecc, type QrResult } from '@/lib/qr/qr';

const DEFAULT_COLORS = { foreground: '#000000', background: '#ffffff' } as const;

/** A whole number inside a range, or an explanation. An empty or half-typed value gives the fallback and a message. */
function whole(text: string, min: number, max: number, fallback: number): { value: number; error: string | null } {
  const n = Number(text);
  if (text.trim() === '' || !Number.isInteger(n) || n < min || n > max) return { value: fallback, error: `${min} to ${max}` };
  return { value: n, error: null };
}

function ColorField({ label, value, onChange, disabled, error }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean; error?: string | null }) {
  const id = useId();
  const { t } = useI18n();
  const hex = normalizeHex(value);
  return (
    <div className="field">
      <span className="field__label" id={`${id}-l`}>
        {label}
      </span>
      <div className="colorfield">
        <input type="color" className="colorwell" value={hex ?? '#000000'} aria-label={`${label} — ${t('color picker', 'রঙ বাছাই')}`} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
        <input className="input input--mono" value={value} aria-labelledby={`${id}-l`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} disabled={disabled} spellCheck={false} autoComplete="off" onChange={(e) => onChange(e.target.value)} />
      </div>
      {error ? (
        <span className="field__error" id={`${id}-e`} role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export default function QrCodeGenerator() {
  const { m, t } = useI18n();
  const [kind, setKind] = useState<PayloadKind>('text');
  const [fields, setFields] = useState<PayloadFields>(defaultFields);
  const [ecc, setEcc] = useState<Ecc>('M');
  const [size, setSize] = useState('512');
  const [margin, setMargin] = useState('4');
  const [fg, setFg] = useState<string>(DEFAULT_COLORS.foreground);
  const [bg, setBg] = useState<string>(DEFAULT_COLORS.background);
  const [transparent, setTransparent] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const setField = <K extends PayloadKind>(k: K, patch: Partial<PayloadFields[K]>) => setFields((f) => ({ ...f, [k]: { ...f[k], ...patch } }) as PayloadFields);

  const payload = useMemo(() => buildPayload(kind, fields[kind] as never), [kind, fields]);
  const touched = JSON.stringify(fields[kind]) !== JSON.stringify(defaultFields[kind]);
  const made: QrResult | null = useMemo(() => (payload.ok ? encodeQr(payload.text, ecc) : null), [payload, ecc]);

  const marginState = whole(margin, 0, MAX_MARGIN, 4);
  const sizeState = whole(size, MIN_PIXELS, MAX_PIXELS, 512);
  const fgHex = normalizeHex(fg);
  const bgHex = normalizeHex(bg);
  const foreground = fgHex ?? DEFAULT_COLORS.foreground;
  const background = transparent ? null : (bgHex ?? DEFAULT_COLORS.background);
  const colorCheck = useMemo(() => checkColors(foreground, background), [foreground, background]);

  const symbol = made && made.ok ? made.symbol : null;
  const layout = symbol ? pixelLayout(symbol, marginState.value, sizeState.value) : null;
  const path = useMemo(() => (symbol ? qrPath(symbol, marginState.value) : ''), [symbol, marginState.value]);
  const total = symbol ? totalModules(symbol, marginState.value) : 0;
  const base = kind === 'text' ? 'qr-code' : `qr-${kind}`;
  const label = payload.ok ? (kind === 'wifi' ? t('QR code for a Wi-Fi network', 'Wi-Fi নেটওয়ার্কের QR কোড') : t('QR code', 'QR কোড')) : '';

  const svgText = () => (symbol && layout ? qrSvg(symbol, { margin: marginState.value, foreground, background, pixels: layout.pixels }) : '');

  const savePng = () => {
    if (!symbol || !layout) return;
    setSaveError(null);
    const canvas = document.createElement('canvas');
    canvas.width = layout.pixels;
    canvas.height = layout.pixels;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setSaveError(t('This browser could not draw the image. Download the SVG instead.', 'এই ব্রাউজার ছবি আঁকতে পারেনি। বদলে SVG ডাউনলোড করুন।'));
      return;
    }
    drawQr(ctx, symbol, { margin: marginState.value, scale: layout.scale, foreground, background });
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(`${base}.png`, blob);
      else setSaveError(t('The image could not be saved. Try a smaller size, or download the SVG instead.', 'ছবি সংরক্ষণ করা যায়নি। ছোট সাইজ দিন, অথবা SVG ডাউনলোড করুন।'));
    }, 'image/png');
  };

  const resetOptions = () => {
    setEcc('M');
    setSize('512');
    setMargin('4');
    setFg(DEFAULT_COLORS.foreground);
    setBg(DEFAULT_COLORS.background);
    setTransparent(false);
  };

  const kinds: Array<{ value: PayloadKind; en: string; bn: string }> = [
    { value: 'text', en: 'Text or link', bn: 'লেখা বা লিংক' },
    { value: 'wifi', en: 'Wi-Fi network', bn: 'Wi-Fi নেটওয়ার্ক' },
    { value: 'email', en: 'Email', bn: 'ইমেইল' },
    { value: 'phone', en: 'Phone call', bn: 'ফোন কল' },
    { value: 'sms', en: 'SMS message', bn: 'SMS বার্তা' },
    { value: 'geo', en: 'Map location', bn: 'মানচিত্রের স্থান' },
    { value: 'vcard', en: 'Contact card (vCard)', bn: 'কন্টাক্ট কার্ড (vCard)' }
  ];

  const form = (() => {
    switch (kind) {
      case 'text':
        return (
          <TextAreaField
            label={t('Text or link', 'লেখা বা লিংক')}
            mono
            rows={4}
            value={fields.text.text}
            onChange={(text) => setField('text', { text })}
            placeholder="https://example.com"
            hint={t('A link should start with https:// so every scanner opens it. Anything else is shown as text.', 'লিংক https:// দিয়ে শুরু করুন, তাহলে সব স্ক্যানার খুলবে। অন্য কিছু লেখা হিসেবে দেখানো হয়।')}
          />
        );
      case 'wifi':
        return (
          <div className="grid grid--opts">
            <TextField label={t('Network name (SSID)', 'নেটওয়ার্কের নাম (SSID)')} value={fields.wifi.ssid} onChange={(ssid) => setField('wifi', { ssid })} />
            <SelectField
              label={t('Security', 'নিরাপত্তা')}
              value={fields.wifi.security}
              onChange={(security) => setField('wifi', { security })}
              options={[
                { value: 'WPA', label: t('WPA / WPA2 / WPA3', 'WPA / WPA2 / WPA3') },
                { value: 'WEP', label: t('WEP (obsolete)', 'WEP (পুরনো)') },
                { value: 'nopass', label: t('No password', 'পাসওয়ার্ড নেই') }
              ]}
            />
            {fields.wifi.security !== 'nopass' ? <TextField label={t('Password', 'পাসওয়ার্ড')} value={fields.wifi.password} onChange={(password) => setField('wifi', { password })} /> : null}
            <div style={{ alignSelf: 'end' }}>
              <CheckField label={t('Hidden network', 'লুকানো নেটওয়ার্ক')} checked={fields.wifi.hidden} onChange={(hidden) => setField('wifi', { hidden })} />
            </div>
          </div>
        );
      case 'email':
        return (
          <div className="stack">
            <TextField label={t('Send to', 'যাকে পাঠাবেন')} type="email" value={fields.email.to} onChange={(to) => setField('email', { to })} placeholder="name@example.com" hint={t('Separate several addresses with commas.', 'একাধিক ঠিকানা কমা দিয়ে আলাদা করুন।')} />
            <TextField label={t('Subject (optional)', 'বিষয় (ঐচ্ছিক)')} value={fields.email.subject} onChange={(subject) => setField('email', { subject })} />
            <TextAreaField label={t('Message (optional)', 'বার্তা (ঐচ্ছিক)')} rows={3} value={fields.email.body} onChange={(body) => setField('email', { body })} />
          </div>
        );
      case 'phone':
        return <TextField label={t('Phone number', 'ফোন নম্বর')} type="tel" value={fields.phone.number} onChange={(number) => setField('phone', { number })} placeholder="+880 1712 345678" hint={t('Start with + and the country code so it works from anywhere.', '+ ও দেশের কোড দিয়ে শুরু করুন, তাহলে যেকোনো জায়গা থেকে কাজ করবে।')} />;
      case 'sms':
        return (
          <div className="stack">
            <TextField label={t('Phone number', 'ফোন নম্বর')} type="tel" value={fields.sms.number} onChange={(number) => setField('sms', { number })} placeholder="+880 1712 345678" />
            <TextAreaField label={t('Message (optional)', 'বার্তা (ঐচ্ছিক)')} rows={3} value={fields.sms.message} onChange={(message) => setField('sms', { message })} />
          </div>
        );
      case 'geo':
        return (
          <div className="grid grid--opts">
            <TextField label={t('Latitude', 'অক্ষাংশ (latitude)')} mono inputMode="decimal" value={fields.geo.latitude} onChange={(latitude) => setField('geo', { latitude })} placeholder="23.8103" hint={t('−90 to 90, in decimal degrees', '−৯০ থেকে ৯০, দশমিক ডিগ্রিতে')} />
            <TextField label={t('Longitude', 'দ্রাঘিমাংশ (longitude)')} mono inputMode="decimal" value={fields.geo.longitude} onChange={(longitude) => setField('geo', { longitude })} placeholder="90.4125" hint={t('−180 to 180, in decimal degrees', '−১৮০ থেকে ১৮০, দশমিক ডিগ্রিতে')} />
          </div>
        );
      case 'vcard':
        return (
          <div className="grid grid--opts">
            <TextField label={t('First name', 'নামের প্রথম অংশ')} value={fields.vcard.firstName} onChange={(firstName) => setField('vcard', { firstName })} />
            <TextField label={t('Last name', 'নামের শেষ অংশ')} value={fields.vcard.lastName} onChange={(lastName) => setField('vcard', { lastName })} />
            <TextField label={t('Organization', 'প্রতিষ্ঠান')} value={fields.vcard.organization} onChange={(organization) => setField('vcard', { organization })} />
            <TextField label={t('Job title', 'পদবি')} value={fields.vcard.jobTitle} onChange={(jobTitle) => setField('vcard', { jobTitle })} />
            <TextField label={t('Phone', 'ফোন')} type="tel" value={fields.vcard.phone} onChange={(phone) => setField('vcard', { phone })} />
            <TextField label={t('Email', 'ইমেইল')} type="email" value={fields.vcard.email} onChange={(email) => setField('vcard', { email })} />
            <TextField label={t('Website', 'ওয়েবসাইট')} value={fields.vcard.website} onChange={(website) => setField('vcard', { website })} placeholder="https://" />
            <TextField label={t('Street', 'রাস্তা')} value={fields.vcard.street} onChange={(street) => setField('vcard', { street })} />
            <TextField label={t('City', 'শহর')} value={fields.vcard.city} onChange={(city) => setField('vcard', { city })} />
            <TextField label={t('State or region', 'বিভাগ বা অঞ্চল')} value={fields.vcard.region} onChange={(region) => setField('vcard', { region })} />
            <TextField label={t('Postal code', 'পোস্টাল কোড')} value={fields.vcard.postalCode} onChange={(postalCode) => setField('vcard', { postalCode })} />
            <TextField label={t('Country', 'দেশ')} value={fields.vcard.country} onChange={(country) => setField('vcard', { country })} />
            <TextField className="grow" label={t('Note', 'নোট')} value={fields.vcard.note} onChange={(note) => setField('vcard', { note })} />
          </div>
        );
    }
  })();

  const eccLabel = (level: Ecc): string => {
    const words = { L: t('Low', 'নিম্ন'), M: t('Medium', 'মাঝারি'), Q: t('Quartile', 'কোয়ার্টাইল'), H: t('High', 'উচ্চ') }[level];
    return `${level} · ${words} (${ECC_RECOVERY[level]})`;
  };

  return (
    <div className="qr-layout">
      <div className="qr-content">
        <Panel title={t('Content', 'কনটেন্ট')} icon="qr-code">
          <div className="stack">
            <SelectField label={t('What should the code do?', 'কোডটি কী করবে?')} value={kind} onChange={setKind} options={kinds.map((k) => ({ value: k.value, label: t(k.en, k.bn) }))} />
            {form}
            {!payload.ok ? <Status kind={touched ? 'error' : 'info'}>{payload.error}</Status> : null}
            {payload.ok && payload.notes.length > 0 ? (
              <Status kind="info">
                <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                  {payload.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </Status>
            ) : null}
          </div>
        </Panel>
      </div>

      <div className="qr-options">
        <Panel
          title={m.common.options}
          icon="sliders"
          actions={
            <Button size="sm" variant="ghost" icon="undo" onClick={resetOptions}>
              {m.common.reset}
            </Button>
          }
        >
          <div className="stack">
            <div className="grid grid--opts" style={{ alignItems: 'start' }}>
              <SelectField
                label={t('Error correction', 'ত্রুটি সংশোধন')}
                value={ecc}
                onChange={setEcc}
                options={ECC_LEVELS.map((l) => ({ value: l, label: eccLabel(l) }))}
                hint={t('The share of the code that can be lost and still be read. Higher levels make the code denser.', 'কোডের কতটা অংশ নষ্ট হলেও পড়া যায়। উঁচু মাত্রায় কোড ঘন হয়।')}
              />
              <NumberField
                label={t('Image size (px)', 'ছবির সাইজ (px)')}
                value={size}
                min={MIN_PIXELS}
                max={MAX_PIXELS}
                step={16}
                onChange={setSize}
                error={sizeState.error ? t(`Enter a whole number from ${MIN_PIXELS} to ${MAX_PIXELS}.`, `${MIN_PIXELS} থেকে ${MAX_PIXELS}-এর মধ্যে একটি পূর্ণ সংখ্যা দিন।`) : undefined}
                hint={layout ? t(`PNG: ${layout.pixels} × ${layout.pixels} px, ${layout.scale} px per module`, `PNG: ${layout.pixels} × ${layout.pixels} px, প্রতি মডিউলে ${layout.scale} px`) : undefined}
              />
              <NumberField
                label={t('Quiet zone (modules)', 'চারপাশের ফাঁকা (মডিউল)')}
                value={margin}
                min={0}
                max={MAX_MARGIN}
                step={1}
                onChange={setMargin}
                error={marginState.error ? t(`Enter a whole number from 0 to ${MAX_MARGIN}.`, `০ থেকে ${MAX_MARGIN}-এর মধ্যে একটি পূর্ণ সংখ্যা দিন।`) : undefined}
                hint={t('Empty border around the code. 4 is the usual minimum.', 'কোডের চারপাশের ফাঁকা সীমা। সাধারণত অন্তত ৪।')}
              />
            </div>
            <div className="grid grid--opts">
              <ColorField label={t('Code color', 'কোডের রঙ')} value={fg} onChange={setFg} error={fgHex ? null : t('Use a hex color such as #000000.', '#000000-এর মতো hex রঙ দিন।')} />
              <ColorField label={t('Background color', 'পেছনের রঙ')} value={bg} onChange={setBg} disabled={transparent} error={!transparent && !bgHex ? t('Use a hex color such as #ffffff.', '#ffffff-এর মতো hex রঙ দিন।') : null} />
              <div style={{ alignSelf: 'end', paddingBottom: '0.5rem' }}>
                <CheckField label={t('Transparent background', 'স্বচ্ছ পেছন')} checked={transparent} onChange={setTransparent} />
              </div>
            </div>
            {marginState.value < 4 ? <Status kind="warning">{t('With less than 4 modules of empty border, some scanners cannot find the code.', '৪ মডিউলের কম ফাঁকা সীমা থাকলে কিছু স্ক্যানার কোড খুঁজে পায় না।')}</Status> : null}
            {colorCheck.warnings.map((w) => (
              <Status kind="warning" key={w}>
                {w}
              </Status>
            ))}
          </div>
        </Panel>
      </div>

      <div className="qr-preview">
        <Panel
          title={t('Your QR code', 'আপনার QR কোড')}
          icon="image"
          actions={
            <>
              <Button size="sm" variant="primary" icon="download" onClick={savePng} disabled={!symbol}>
                PNG
              </Button>
              <Button size="sm" icon="download" onClick={() => downloadText(`${base}.svg`, svgText(), 'image/svg+xml')} disabled={!symbol}>
                SVG
              </Button>
              <CopyButton getText={svgText} label={t('Copy SVG', 'SVG কপি')} disabled={!symbol} />
            </>
          }
        >
          {symbol ? (
            <div className={transparent ? 'qr-stage qr-stage--transparent' : 'qr-stage'}>
              <svg viewBox={`0 0 ${total} ${total}`} role="img" aria-label={label} shapeRendering="crispEdges">
                {background ? <rect width={total} height={total} fill={background} /> : null}
                <path fill={foreground} d={path} />
              </svg>
            </div>
          ) : made && !made.ok ? (
            <Status kind="error">{made.error}</Status>
          ) : (
            <EmptyState icon="qr-code" title={t('No code yet', 'এখনো কোড নেই')}>
              {t('Fill in the content on the left and the code appears here.', 'বাঁ দিকের কনটেন্ট পূরণ করলে এখানে কোড দেখা যাবে।')}
            </EmptyState>
          )}
          {saveError ? <Status kind="error">{saveError}</Status> : null}
        </Panel>

        {symbol ? (
          <section aria-label={t('Details', 'বিস্তারিত')} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr))' }}>
            <Stat label={t('Version', 'ভার্সন')} value={`${symbol.version} (${symbol.size}×${symbol.size})`} />
            <Stat label={t('Data', 'ডেটা')} value={`${symbol.bytes.toLocaleString('en')} ${t('bytes', 'বাইট')}`} />
            <Stat label={t('Encoding', 'এনকোডিং')} value={symbol.modes.join(' + ')} />
            <Stat label={t('Error correction', 'ত্রুটি সংশোধন')} value={`${symbol.ecc} · ${ECC_RECOVERY[symbol.ecc]}`} />
          </section>
        ) : null}

        {payload.ok ? <ResultPanel title={t('Text inside the code', 'কোডের ভেতরের লেখা')} icon="file-text" value={payload.text} size="auto" lineNumbers={false} wrap /> : null}

        <Status kind="info">
          {t(
            'The code is drawn here in your browser; nothing you type is sent anywhere. Always test a code with the phones your readers will use before you print it.',
            'কোড এখানে আপনার ব্রাউজারেই আঁকা হয়; আপনি যা লেখেন তা কোথাও পাঠানো হয় না। ছাপানোর আগে আপনার পাঠকেরা যে ফোন ব্যবহার করবে সেগুলোতে কোড পরীক্ষা করে নিন।'
          )}
        </Status>
      </div>
    </div>
  );
}
