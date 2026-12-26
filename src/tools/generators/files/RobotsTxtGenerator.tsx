'use client';

import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { CheckField, NumberField, TextAreaField, TextField } from '@/components/ui/Field';
import { Badge } from '@/components/ui/Misc';
import { Panel } from '@/components/ui/Panel';
import { ResultPanel } from '@/components/ui/Panels';
import { ProblemList } from '@/components/ui/ProblemList';
import { Status } from '@/components/ui/Status';
import { useI18n } from '@/i18n/LocaleProvider';
import { AI_CRAWLERS, ROBOTS_PRESETS, buildRobots, checkUrl, parseRobots, splitLines, splitList, type CrawlerInfo, type RobotsConfig, type RobotsPreset } from '@/lib/web/robots';

interface Extra {
  id: number;
  agents: string;
  allow: string;
  disallow: string;
  delay: string;
}

interface Form {
  allow: string;
  disallow: string;
  delay: string;
  ai: string[];
  extras: Extra[];
  nextId: number;
  sitemaps: string;
  comment: string;
}

const SAMPLE: Form = { allow: '', disallow: '/admin/\n/private/', delay: '', ai: [], extras: [], nextId: 1, sitemaps: 'https://example.com/sitemap.xml', comment: '' };
const EMPTY: Form = { allow: '', disallow: '', delay: '', ai: [], extras: [], nextId: 1, sitemaps: '', comment: '' };

const ABOUT: Record<string, { en: string; bn: string }> = {
  GPTBot: { en: 'Crawls content that may be used to train OpenAI’s generative AI models. Disallowing it is OpenAI’s documented opt-out.', bn: 'OpenAI-এর জেনারেটিভ এআই মডেল প্রশিক্ষণে ব্যবহার হতে পারে এমন কনটেন্ট সংগ্রহ করে। এটি বন্ধ করা OpenAI-এর নথিভুক্ত অপ্ট-আউট।' },
  'OAI-SearchBot': { en: 'Surfaces websites in ChatGPT’s search results. If you block it, your pages will not appear in those answers.', bn: 'ChatGPT-এর সার্চ ফলাফলে ওয়েবসাইট দেখায়। এটি বন্ধ করলে আপনার পেজ ওই উত্তরে আসবে না।' },
  'ChatGPT-User': { en: 'Visits a page when a person asks ChatGPT about it. OpenAI says robots.txt rules may not apply to these visits.', bn: 'কেউ ChatGPT-কে কোনো পেজ নিয়ে প্রশ্ন করলে সেই পেজে যায়। OpenAI বলছে এসব ভিজিটে robots.txt নিয়ম নাও খাটতে পারে।' },
  ClaudeBot: { en: 'Collects web content that could contribute to training Anthropic’s models.', bn: 'Anthropic-এর মডেল প্রশিক্ষণে কাজে লাগতে পারে এমন ওয়েব কনটেন্ট সংগ্রহ করে।' },
  'Claude-SearchBot': { en: 'Browses the web to improve the quality of search results for Claude users.', bn: 'Claude ব্যবহারকারীদের সার্চ ফলাফলের মান বাড়াতে ওয়েব ঘুরে দেখে।' },
  'Claude-User': { en: 'Visits a page when a person asks Claude a question that needs it.', bn: 'কেউ Claude-কে এমন প্রশ্ন করলে, যার জন্য পেজটি দরকার, তখন পেজে যায়।' },
  'Google-Extended': { en: 'A control token with no user-agent string of its own. Read Google’s page to see exactly which products it covers.', bn: 'একটি কন্ট্রোল টোকেন, যার নিজস্ব user-agent স্ট্রিং নেই। কোন পণ্য এর আওতায় পড়ে তা Google-এর পেজে দেখুন।' },
  CCBot: { en: 'The crawler of the Common Crawl project.', bn: 'Common Crawl প্রকল্পের ক্রলার।' },
};

const KIND: Record<CrawlerInfo['kind'], { en: string; bn: string }> = {
  training: { en: 'AI training', bn: 'এআই প্রশিক্ষণ' },
  search: { en: 'AI search', bn: 'এআই সার্চ' },
  user: { en: 'On request', bn: 'অনুরোধে' },
  control: { en: 'Control token', bn: 'কন্ট্রোল টোকেন' },
  archive: { en: 'Web archive', bn: 'ওয়েব আর্কাইভ' },
};

const PRESET_LABEL: Record<RobotsPreset['id'], { en: string; bn: string }> = {
  'allow-all': { en: 'Allow everything', bn: 'সবকিছু অনুমতি' },
  'block-all': { en: 'Block everything', bn: 'সবকিছু বন্ধ' },
  wordpress: { en: 'WordPress admin', bn: 'WordPress অ্যাডমিন' },
  'private-areas': { en: 'Keep out of private areas', bn: 'ব্যক্তিগত অংশ বাদ' },
};

const VENDORS = [...new Set(AI_CRAWLERS.map((c) => c.vendor))];
const TRAINING_ONLY = AI_CRAWLERS.filter((c) => c.kind === 'training' || c.kind === 'control' || c.kind === 'archive').map((c) => c.token);

export default function RobotsTxtGenerator() {
  const { m, t } = useI18n();
  const [form, setForm] = useState<Form>(SAMPLE);
  const [ua, setUa] = useState('*');
  const [target, setTarget] = useState('/admin/login');
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

  const config = useMemo<RobotsConfig>(
    () => ({
      groups: [
        { label: 'Rules for all crawlers', agents: ['*'], allow: splitLines(form.allow), disallow: splitLines(form.disallow), crawlDelay: form.delay },
        ...(form.ai.length > 0 ? [{ label: 'The AI crawlers you chose', agents: form.ai, allow: [], disallow: ['/'], crawlDelay: '' }] : []),
        ...form.extras.map((e, i) => ({ label: `Crawler group ${i + 1}`, agents: splitList(e.agents), allow: splitLines(e.allow), disallow: splitLines(e.disallow), crawlDelay: e.delay })),
      ],
      sitemaps: splitLines(form.sitemaps),
      comment: form.comment,
    }),
    [form],
  );
  const built = useMemo(() => buildRobots(config), [config]);
  const parsed = useMemo(() => (built.ok ? parseRobots(built.text) : null), [built]);
  const check = useMemo(() => (parsed ? checkUrl(parsed, ua, target) : null), [parsed, ua, target]);
  const knownAgents = useMemo(() => [...new Set(['*', ...(parsed?.groups.flatMap((g) => g.agents) ?? [])])], [parsed]);

  const preset = (p: RobotsPreset) => set({ allow: p.config.allow.join('\n'), disallow: p.config.disallow.join('\n'), delay: p.config.crawlDelay });
  const toggleAi = (token: string, on: boolean) => set({ ai: on ? [...form.ai, token] : form.ai.filter((x) => x !== token) });
  const patchExtra = (id: number, patch: Partial<Extra>) => set({ extras: form.extras.map((e) => (e.id === id ? { ...e, ...patch } : e)) });
  const addExtra = () => set({ extras: [...form.extras, { id: form.nextId, agents: '', allow: '', disallow: '', delay: '' }], nextId: form.nextId + 1 });

  const who = ua.trim() === '*' ? t('any crawler', 'যেকোনো ক্রলার') : ua.trim();

  return (
    <div className="stack">
      <Panel
        title={t('Start from', 'শুরু করুন')}
        icon="wand"
        actions={
          <>
            <Button size="sm" icon="refresh" onClick={() => { setForm(SAMPLE); setUa('*'); setTarget('/admin/login'); }}>
              {m.common.reset}
            </Button>
            <Button size="sm" icon="eraser" onClick={() => setForm(EMPTY)}>
              {m.common.clear}
            </Button>
          </>
        }
      >
        <div className="row" role="group" aria-label={t('Presets for the rules that apply to all crawlers', 'সব ক্রলারের নিয়মের প্রিসেট')}>
          {ROBOTS_PRESETS.map((p) => (
            <Button key={p.id} size="sm" onClick={() => preset(p)}>
              {t(PRESET_LABEL[p.id].en, PRESET_LABEL[p.id].bn)}
            </Button>
          ))}
        </div>
      </Panel>

      <Panel title={t('Rules for all crawlers', 'সব ক্রলারের নিয়ম')} icon="shield-check">
        <div className="stack">
          <div className="grid grid--opts">
            <TextAreaField
              label={t('Disallow: paths crawlers should stay out of', 'Disallow: যেসব পাথে ক্রলার যাবে না')}
              hint={t('One path per line, each starting with /. * matches any text; $ at the end means “exactly this address”.', 'প্রতি লাইনে একটি পাথ, শুরু হবে / দিয়ে। * যেকোনো লেখা বোঝায়; শেষে $ মানে “ঠিক এই ঠিকানা”।')}
              value={form.disallow}
              onChange={(disallow) => set({ disallow })}
              rows={5}
              mono
              spellCheck={false}
              placeholder="/admin/"
            />
            <TextAreaField
              label={t('Allow: exceptions inside blocked paths', 'Allow: বন্ধ পাথের ভেতরের ব্যতিক্রম')}
              hint={t('For example allow /admin/help/ while /admin/ is blocked. The longer, more specific rule wins.', 'যেমন /admin/ বন্ধ থাকলেও /admin/help/ অনুমতি দিন। যে নিয়ম বেশি নির্দিষ্ট (লম্বা), সেটিই জেতে।')}
              value={form.allow}
              onChange={(allow) => set({ allow })}
              rows={5}
              mono
              spellCheck={false}
              placeholder="/admin/help/"
            />
          </div>
          <NumberField
            label={t('Crawl-delay (seconds, optional)', 'Crawl-delay (সেকেন্ড, ঐচ্ছিক)')}
            hint={t('Not part of the standard. Google ignores it; other crawlers may or may not follow it.', 'স্ট্যান্ডার্ডের অংশ নয়। Google এটি উপেক্ষা করে; অন্য ক্রলার মানতেও পারে, নাও মানতে পারে।')}
            value={form.delay}
            onChange={(delay) => set({ delay })}
            min={0}
            step={1}
          />
        </div>
      </Panel>

      <Panel
        title={t('AI crawlers', 'এআই ক্রলার')}
        icon="shield"
        actions={
          <>
            <Button size="sm" onClick={() => set({ ai: AI_CRAWLERS.map((c) => c.token) })}>{t('Select all', 'সব বাছুন')}</Button>
            <Button size="sm" onClick={() => set({ ai: TRAINING_ONLY })}>{t('Training and archive only', 'শুধু প্রশিক্ষণ ও আর্কাইভ')}</Button>
            <Button size="sm" onClick={() => set({ ai: [] })}>{t('None', 'কিছুই না')}</Button>
          </>
        }
      >
        <div className="stack">
          <p style={{ margin: 0, color: 'var(--text-dim)', fontSize: 'var(--fs-sm)' }}>
            {t('Tick a crawler to add “Disallow: /” for it. Names and descriptions come from each company’s own documentation, linked below; companies change them, so check before relying on this list.', 'যে ক্রলারে টিক দেবেন, তার জন্য “Disallow: /” যোগ হবে। নাম ও বিবরণ প্রতিটি কোম্পানির নিজস্ব ডকুমেন্টেশন থেকে নেওয়া (নিচে লিংক); কোম্পানিগুলো তা বদলায়, তাই এই তালিকার ওপর ভরসা করার আগে মিলিয়ে নিন।')}
          </p>
          <div className="crawlers">
            {VENDORS.map((vendor) => {
              const list = AI_CRAWLERS.filter((c) => c.vendor === vendor);
              return (
                <fieldset key={vendor} className="crawlers__vendor">
                  <legend>
                    {vendor} · <a href={list[0]?.url} target="_blank" rel="noopener noreferrer">{t('documentation', 'ডকুমেন্টেশন')}</a>
                  </legend>
                  {list.map((c) => (
                    <div key={c.token} className="crawler">
                      <CheckField
                        label={
                          <>
                            <code>{c.token}</code> <Badge>{t(KIND[c.kind].en, KIND[c.kind].bn)}</Badge>
                          </>
                        }
                        checked={form.ai.includes(c.token)}
                        onChange={(on) => toggleAi(c.token, on)}
                      />
                      <p className="crawler__desc">{t(ABOUT[c.token]?.en ?? '', ABOUT[c.token]?.bn ?? '')}</p>
                    </div>
                  ))}
                </fieldset>
              );
            })}
          </div>
        </div>
      </Panel>

      <Panel
        title={t('Rules for specific crawlers', 'নির্দিষ্ট ক্রলারের নিয়ম')}
        icon="list-checks"
        actions={
          <Button size="sm" icon="plus" onClick={addExtra}>
            {t('Add a crawler group', 'ক্রলার গ্রুপ যোগ করুন')}
          </Button>
        }
      >
        {form.extras.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-dim)', fontSize: 'var(--fs-sm)' }}>
            {t('Optional. A crawler that has its own group ignores the “all crawlers” rules completely, so repeat any rule you still want for it.', 'ঐচ্ছিক। যে ক্রলারের নিজস্ব গ্রুপ আছে, সে “সব ক্রলার”-এর নিয়ম পুরোপুরি উপেক্ষা করে; তার জন্য যে নিয়ম এখনো চান তা আবার লিখুন।')}
          </p>
        ) : (
          <div className="stack">
            {form.extras.map((e, i) => (
              <div key={e.id} className="groupcard">
                <div className="groupcard__head">
                  <h3>{t(`Crawler group ${i + 1}`, `ক্রলার গ্রুপ ${i + 1}`)}</h3>
                  <Button size="sm" variant="ghost" icon="trash" onClick={() => set({ extras: form.extras.filter((x) => x.id !== e.id) })}>
                    {t(`Remove group ${i + 1}`, `গ্রুপ ${i + 1} সরান`)}
                  </Button>
                </div>
                <TextField
                  label={t(`Group ${i + 1}: crawler names`, `গ্রুপ ${i + 1}: ক্রলারের নাম`)}
                  hint={t('Separate several names with commas, for example Googlebot, Bingbot.', 'একাধিক নাম কমা দিয়ে আলাদা করুন, যেমন Googlebot, Bingbot।')}
                  value={e.agents}
                  onChange={(agents) => patchExtra(e.id, { agents })}
                  mono
                  spellCheck={false}
                  placeholder="Googlebot-Image"
                />
                <div className="grid grid--opts">
                  <TextAreaField label={t(`Group ${i + 1}: Disallow`, `গ্রুপ ${i + 1}: Disallow`)} value={e.disallow} onChange={(disallow) => patchExtra(e.id, { disallow })} rows={3} mono spellCheck={false} placeholder="/photos/" />
                  <TextAreaField label={t(`Group ${i + 1}: Allow`, `গ্রুপ ${i + 1}: Allow`)} value={e.allow} onChange={(allow) => patchExtra(e.id, { allow })} rows={3} mono spellCheck={false} placeholder="/photos/public/" />
                </div>
                <NumberField label={t(`Group ${i + 1}: Crawl-delay (seconds)`, `গ্রুপ ${i + 1}: Crawl-delay (সেকেন্ড)`)} value={e.delay} onChange={(delay) => patchExtra(e.id, { delay })} min={0} step={1} />
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel title={t('Sitemaps and comment', 'সাইটম্যাপ ও মন্তব্য')} icon="map">
        <div className="grid grid--opts">
          <TextAreaField
            label={t('Sitemap addresses', 'সাইটম্যাপের ঠিকানা')}
            hint={t('One full address per line, starting with https://.', 'প্রতি লাইনে একটি পূর্ণ ঠিকানা, শুরু হবে https:// দিয়ে।')}
            value={form.sitemaps}
            onChange={(sitemaps) => set({ sitemaps })}
            rows={3}
            mono
            spellCheck={false}
            placeholder="https://example.com/sitemap.xml"
          />
          <TextField
            label={t('Comment at the top (optional)', 'শুরুর মন্তব্য (ঐচ্ছিক)')}
            hint={t('One line. Crawlers ignore comments.', 'এক লাইন। ক্রলার মন্তব্য উপেক্ষা করে।')}
            value={form.comment}
            onChange={(comment) => set({ comment })}
            placeholder={t('robots.txt for example.com', 'example.com-এর robots.txt')}
          />
        </div>
      </Panel>

      <ProblemList
        problems={built.problems}
        titles={{ error: t('Fix this first', 'আগে এটি ঠিক করুন'), warning: t('Worth a second look', 'আরেকবার দেখুন'), info: t('Good to know', 'জেনে রাখুন') }}
        lineLabel={(n) => t(`Line ${n}`, `লাইন ${n}`)}
      />

      <ResultPanel
        title="robots.txt"
        icon="file-code"
        value={built.text}
        filename="robots.txt"
        mime="text/plain"
        lineNumbers={false}
        wrap
        size="auto"
        empty={t('Fix the problem above to see the file.', 'ফাইল দেখতে ওপরের সমস্যাটি ঠিক করুন।')}
        footer={t('Save it as robots.txt and upload it to the root of your site, so it is reachable at https://your-domain/robots.txt.', 'এটি robots.txt নামে সংরক্ষণ করে সাইটের রুটে আপলোড করুন, যাতে https://your-domain/robots.txt-এ পাওয়া যায়।')}
      />

      <Panel title={t('Try a URL', 'একটি URL পরীক্ষা করুন')} icon="search">
        {parsed === null ? (
          <p style={{ margin: 0, color: 'var(--text-dim)', fontSize: 'var(--fs-sm)' }}>{t('Fix the problem above first; then you can test addresses against the file.', 'আগে ওপরের সমস্যাটি ঠিক করুন; তারপর ফাইলের বিরুদ্ধে ঠিকানা পরীক্ষা করতে পারবেন।')}</p>
        ) : (
          <div className="stack">
            <div className="grid grid--opts">
              <TextField
                label={t('Address or path', 'ঠিকানা বা পাথ')}
                hint={t('A full address or a path such as /blog/post?id=1.', 'পূর্ণ ঠিকানা, অথবা /blog/post?id=1-এর মতো পাথ।')}
                value={target}
                onChange={setTarget}
                mono
                spellCheck={false}
              />
              <TextField
                label={t('Crawler name', 'ক্রলারের নাম')}
                hint={t('For example Googlebot, or * for any crawler.', 'যেমন Googlebot, অথবা যেকোনো ক্রলারের জন্য *।')}
                value={ua}
                onChange={setUa}
                mono
                spellCheck={false}
                list="robots-agents"
              />
              <datalist id="robots-agents">
                {knownAgents.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>
            {check?.ok ? (
              <div className="stack" role="status" aria-live="polite">
                <div className="verdict">
                  <Badge tone={check.allowed ? 'success' : 'danger'} icon={check.allowed ? 'circle-check' : 'circle-alert'}>
                    {check.allowed ? t('Allowed', 'অনুমোদিত') : t('Blocked', 'অবরুদ্ধ')}
                  </Badge>
                  <span className="verdict__text">
                    {check.basis === 'no-group'
                      ? t(`No group in this file applies to ${who}, so nothing is blocked.`, `এই ফাইলের কোনো গ্রুপ ${who}-এর জন্য প্রযোজ্য নয়, তাই কিছুই বন্ধ নয়।`)
                      : check.basis === 'no-matching-rule'
                        ? t(`${who} follows ${check.group === 'agent' ? 'the group written for it' : 'the group for all crawlers (*)'}. No rule there matches this address, so it is allowed.`, `${who} ${check.group === 'agent' ? 'তার নিজস্ব গ্রুপ' : 'সব ক্রলারের (*) গ্রুপ'} অনুসরণ করে। সেখানে কোনো নিয়ম এই ঠিকানার সঙ্গে মেলে না, তাই অনুমোদিত।`)
                        : check.decidedBy
                          ? t(`The most specific matching rule is “${check.decidedBy.rule.kind === 'allow' ? 'Allow' : 'Disallow'}: ${check.decidedBy.rule.path}”.`, `সবচেয়ে নির্দিষ্ট মিলে যাওয়া নিয়ম “${check.decidedBy.rule.kind === 'allow' ? 'Allow' : 'Disallow'}: ${check.decidedBy.rule.path}”।`)
                          : null}
                  </span>
                </div>
                <p style={{ margin: 0, color: 'var(--text-dim)', fontSize: 'var(--fs-xs)' }}>
                  {t('Tested against', 'যার বিরুদ্ধে পরীক্ষা হয়েছে')}: <code>{check.target}</code>
                </p>
                {check.matches.length > 0 ? (
                  <div>
                    <p className="matches__title" id="robots-matches">
                      {t('Rules that match this address, most specific first', 'এই ঠিকানার সঙ্গে মেলা নিয়ম, সবচেয়ে নির্দিষ্ট আগে')}
                    </p>
                    <ol className="matches" aria-labelledby="robots-matches">
                      {check.matches.map((x, i) => (
                        <li key={`${x.rule.line}-${i}`}>
                          <code>
                            {x.rule.kind === 'allow' ? 'Allow' : 'Disallow'}: {x.rule.path}
                          </code>
                          <span className="matches__len">{t(`length ${x.length}`, `দৈর্ঘ্য ${x.length}`)}</span>
                          {x === check.decidedBy ? <Badge tone={x.rule.kind === 'allow' ? 'success' : 'danger'}>{t('Decides', 'সিদ্ধান্ত নেয়')}</Badge> : <span className="matches__less">{t('Less specific', 'কম নির্দিষ্ট')}</span>}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </div>
            ) : check ? (
              <Status kind="error">{check.error}</Status>
            ) : null}
          </div>
        )}
      </Panel>

      <Status kind="info">
        {t(
          'robots.txt is a polite request, not a lock. Well-behaved crawlers follow it; others do not, and anyone can read the file, so do not list secret addresses in it. A blocked page can still appear in search results if other sites link to it. Everything on this page runs in your browser.',
          'robots.txt একটি ভদ্র অনুরোধ, তালা নয়। ভদ্র ক্রলার এটি মানে, অন্যরা মানে না; ফাইলটি যে কেউ পড়তে পারে, তাই গোপন ঠিকানা এতে লিখবেন না। অন্য সাইট লিংক দিলে বন্ধ পেজও সার্চ ফলাফলে আসতে পারে। এই পেজের সবকিছু আপনার ব্রাউজারেই চলে।',
        )}
      </Status>
    </div>
  );
}
