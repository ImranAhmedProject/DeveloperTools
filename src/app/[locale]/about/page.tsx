import type { Metadata } from 'next';
import Link from 'next/link';
import { PortfolioBand } from '@/components/home/PortfolioBand';
import { JsonLd } from '@/components/JsonLd';
import { PageHeader } from '@/components/PageHeader';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { buttonClass } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { PORTFOLIO_URL } from '@/data/site';
import { getMessages } from '@/i18n';
import { localizePath } from '@/i18n/locales';
import { requireLocale } from '@/lib/page-locale';
import { breadcrumbLd, buildMetadata } from '@/lib/seo';
import { tr } from '@/lib/tr';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  return buildMetadata({ locale, path: '/about', title: m.about.title, description: m.about.intro });
}

export default async function AboutPage({ params }: Props) {
  const locale = await requireLocale(params);
  const m = getMessages(locale);
  const verify = [
    tr(locale, 'Tool logic (formatters, converters, generators, parsers) is covered by automated tests that compare results with known expected output.', 'টুলের লজিক (ফরম্যাটার, কনভার্টার, জেনারেটর, পার্সার) স্বয়ংক্রিয় টেস্টে জানা প্রত্যাশিত ফলাফলের সঙ্গে মিলিয়ে দেখা হয়।'),
    tr(locale, 'Documentation is written from official specifications and vendor documentation. Each article lists the sources it relies on and the date it was last reviewed. A simplified explanation is labelled as simplified.', 'ডকুমেন্টেশন অফিশিয়াল স্পেসিফিকেশন ও ভেন্ডর ডকুমেন্টেশন থেকে লেখা। প্রতিটি নিবন্ধে ব্যবহৃত সোর্স ও সর্বশেষ রিভিউয়ের তারিখ দেওয়া আছে। সরলীকৃত ব্যাখ্যাকে “সরলীকৃত” বলে চিহ্নিত করা হয়।'),
    tr(locale, 'Every external link points to the project’s own site or to a source labelled honestly as a specification, reference or third-party site, with the date it was checked. Websites change — please report a broken or outdated link.', 'প্রতিটি বাইরের লিংক প্রকল্পের নিজস্ব সাইটে, অথবা স্পেসিফিকেশন/রেফারেন্স/তৃতীয় পক্ষ হিসেবে সঠিকভাবে চিহ্নিত সোর্সে যায়, সঙ্গে যাচাইয়ের তারিখ থাকে। ওয়েবসাইট বদলায় — ভাঙা বা পুরনো লিংক পেলে জানান।')
  ];
  const a11y = [
    tr(locale, 'Every page can be used with a keyboard, has visible focus indicators and a “Skip to main content” link, and uses semantic landmarks and headings.', 'প্রতিটি পেজ কিবোর্ড দিয়ে ব্যবহার করা যায়, ফোকাস চিহ্ন দৃশ্যমান, “মূল কনটেন্টে যান” লিংক আছে এবং সিমান্টিক ল্যান্ডমার্ক ও হেডিং ব্যবহার হয়েছে।'),
    tr(locale, 'Light and dark themes are designed for readable contrast, and animation is minimal and switched off when your system asks for reduced motion.', 'লাইট ও ডার্ক থিম পড়ার উপযোগী কনট্রাস্টে বানানো; অ্যানিমেশন ন্যূনতম এবং সিস্টেমে রিডিউসড মোশন চালু থাকলে বন্ধ থাকে।'),
    tr(locale, 'This site has not had a formal third-party accessibility audit. If something is hard to use, please tell me and I will fix it.', 'এই সাইটের কোনো আনুষ্ঠানিক তৃতীয় পক্ষ অ্যাক্সেসিবিলিটি অডিট হয়নি। কিছু ব্যবহার করতে অসুবিধা হলে জানান, আমি ঠিক করব।')
  ];
  const languages = [
    tr(locale, 'English is the default language; Bangla is available from the language switch in the header.', 'ইংরেজি ডিফল্ট ভাষা; হেডারের ভাষা বদলের বাটন থেকে বাংলা পাওয়া যায়।'),
    tr(locale, 'Interface text, titles and summaries are translated. Technical documentation bodies, code and tool output stay in English so terms stay exact — nothing is machine-translated.', 'ইন্টারফেস, শিরোনাম ও সারাংশ অনূদিত। টেকনিক্যাল শব্দ যাতে নির্ভুল থাকে সেজন্য ডকুমেন্টেশনের মূল অংশ, কোড ও টুলের আউটপুট ইংরেজিতেই থাকে — যান্ত্রিক অনুবাদ করা হয়নি।')
  ];
  const list = (items: readonly string[]) => (
    <ul>
      {items.map((t, i) => (
        <li key={i}>{t}</li>
      ))}
    </ul>
  );

  return (
    <div className="container page aboutpage">
      <JsonLd data={breadcrumbLd(locale, [{ name: m.nav.home, path: '/' }, { name: m.about.title }])} />
      <Breadcrumbs label={m.a11y.breadcrumb} items={[{ label: m.nav.home, href: localizePath(locale, '/') }, { label: m.about.title }]} />
      <PageHeader title={m.about.title} intro={m.about.intro} icon="info">
        <div className="pghead__actions">
          <a href={PORTFOLIO_URL} rel="noopener" className={buttonClass('primary', 'lg')}>
            <Icon name="arrow-left" />
            {m.controls.backToPortfolio}
          </a>
        </div>
      </PageHeader>
      <div className="prose">
        <section aria-labelledby="what">
          <h2 id="what">{m.about.whatTitle}</h2>
          {list(m.about.whatItems)}
        </section>
        <section aria-labelledby="principles">
          <h2 id="principles">{m.about.principlesTitle}</h2>
          {list(m.about.principles)}
        </section>
        <section aria-labelledby="verified">
          <h2 id="verified">{tr(locale, 'How content is checked', 'কনটেন্ট কীভাবে যাচাই করা হয়')}</h2>
          {list(verify)}
        </section>
        <section aria-labelledby="a11y">
          <h2 id="a11y">{tr(locale, 'Accessibility', 'অ্যাক্সেসিবিলিটি')}</h2>
          {list(a11y)}
        </section>
        <section aria-labelledby="languages">
          <h2 id="languages">{tr(locale, 'Languages', 'ভাষা')}</h2>
          {list(languages)}
        </section>
        <section aria-labelledby="contact">
          <h2 id="contact">{m.about.contactTitle}</h2>
          <p>{m.about.contactText}</p>
          <p>
            <a href={PORTFOLIO_URL} rel="noopener" className="link">
              {m.about.contactButton}
            </a>{' '}
            · <Link href={localizePath(locale, '/privacy')}>{m.privacy.title}</Link>
          </p>
        </section>
      </div>
      <PortfolioBand locale={locale} title={m.about.portfolioTitle} text={m.about.portfolioText} />
    </div>
  );
}
