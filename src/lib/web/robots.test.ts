import { describe, expect, it } from 'vitest';
import {
  AI_CRAWLERS,
  ROBOTS_PRESETS,
  buildRobots,
  checkUrl,
  normalizeForMatch,
  parseRobots,
  patternMatches,
  splitLines,
  splitList,
  targetOf,
  type GroupConfig,
  type RobotsConfig,
} from './robots';

const matches = (pattern: string, target: string) => patternMatches(normalizeForMatch(pattern), normalizeForMatch(target));

describe('path patterns (examples from Google’s robots.txt documentation)', () => {
  const table: Array<[string, string[], string[]]> = [
    ['/', ['/', '/anything', '/a/b/c.html'], []],
    ['/*', ['/', '/anything'], []],
    ['/$', ['/'], ['/index.html', '/a']],
    ['/fish', ['/fish', '/fish.html', '/fish/salmon.html', '/fishheads', '/fishheads/yummy.html', '/fish.php?id=anything'], ['/Fish.asp', '/catfish', '/?id=fish', '/desert/fish']],
    ['/fish*', ['/fish', '/fish.html', '/fish/salmon.html', '/fishheads', '/fish.php?id=anything'], ['/Fish.asp', '/catfish', '/?id=fish', '/desert/fish']],
    ['/fish/', ['/fish/', '/fish/?id=anything', '/fish/salmon.htm'], ['/fish', '/fish.html', '/animals/fish/', '/Fish/Salmon.asp']],
    ['/*.php', ['/index.php', '/filename.php', '/folder/filename.php', '/folder/filename.php?parameters', '/folder/any.php.file.html', '/filename.php/'], ['/', '/windows.PHP']],
    ['/*.php$', ['/filename.php', '/folder/filename.php'], ['/filename.php?parameters', '/filename.php/', '/filename.php5', '/windows.PHP']],
    ['/fish*.php', ['/fish.php', '/fishheads/catfish.php?parameters'], ['/Fish.PHP']],
  ];
  for (const [pattern, yes, no] of table) {
    it(`${pattern}`, () => {
      for (const t of yes) expect(matches(pattern, t), `${pattern} should match ${t}`).toBe(true);
      for (const t of no) expect(matches(pattern, t), `${pattern} should not match ${t}`).toBe(false);
    });
  }

  it('treats $ in the middle of a pattern as an ordinary character', () => {
    expect(matches('/a$b', '/a$b/c')).toBe(true);
    expect(matches('/a$b', '/ab')).toBe(false);
  });

  it('matches like an independent regular-expression oracle on random input', () => {
    let seed = 12345;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const pick = (alphabet: string, max: number) => Array.from({ length: Math.floor(rand() * max) }, () => alphabet[Math.floor(rand() * alphabet.length)]).join('');
    const oracle = (pattern: string, target: string) => {
      let body = pattern;
      let end = false;
      if (body.endsWith('$')) {
        end = true;
        body = body.slice(0, -1);
      }
      const re = new RegExp(`^${body.split('*').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}${end ? '$' : ''}`);
      return re.test(target);
    };
    for (let i = 0; i < 4000; i++) {
      const pattern = `/${pick('ab*./', 7)}${rand() < 0.3 ? '$' : ''}`;
      const target = `/${pick('ab./?', 12)}`;
      expect(patternMatches(pattern, target), `${pattern} vs ${target}`).toBe(oracle(pattern, target));
    }
  });

  it('stays fast with many wildcards', () => {
    const start = Date.now();
    const target = `/${'a'.repeat(3000)}b`;
    expect(patternMatches(`/${'*a'.repeat(40)}c$`, target)).toBe(false);
    expect(Date.now() - start).toBeLessThan(2000);
  });
});

describe('normalizeForMatch', () => {
  it('decodes escapes of unreserved characters and upper-cases the rest', () => {
    expect(normalizeForMatch('/%7euser/%61')).toBe('/~user/a');
    expect(normalizeForMatch('/a%2fb')).toBe('/a%2Fb');
    expect(normalizeForMatch('/a b')).toBe('/a%20b');
  });
  it('keeps an escaped slash different from a real one', () => {
    expect(matches('/a%2Fb', '/a/b')).toBe(false);
    expect(matches('/a/b', '/a%2Fb')).toBe(false);
    expect(matches('/a%2Fb', '/a%2fb')).toBe(true);
  });
  it('turns non-ASCII text into UTF-8 escapes on both sides', () => {
    expect(matches('/বাংলা/', '/%E0%A6%AC%E0%A6%BE%E0%A6%82%E0%A6%B2%E0%A6%BE/post')).toBe(true);
    expect(matches('/%E0%A6%AC', '/বাংলা')).toBe(true);
  });
  it('keeps an escaped * or $ literal', () => {
    expect(matches('/a%2Ab', '/aXb')).toBe(false);
    expect(matches('/a%2Ab', '/a%2Ab')).toBe(true);
    expect(matches('/a%24', '/a$')).toBe(false);
  });
  it('escapes a stray percent sign', () => {
    expect(normalizeForMatch('/50%/x')).toBe('/50%25/x');
  });
});

describe('parseRobots', () => {
  it('reads groups, rules, comments and sitemaps', () => {
    const r = parseRobots(
      ['# top', 'User-agent: Googlebot', 'User-agent: Bingbot', 'Disallow: /private/ # secret', 'Allow: /private/ok', '', 'User-agent: *', 'Disallow:', '', 'Sitemap: https://example.com/s.xml'].join('\n'),
    );
    expect(r.groups).toHaveLength(2);
    expect(r.groups[0]?.agents).toEqual(['Googlebot', 'Bingbot']);
    expect(r.groups[0]?.rules.map((x) => `${x.kind} ${x.path}`)).toEqual(['disallow /private/', 'allow /private/ok']);
    expect(r.groups[1]?.rules).toEqual([{ kind: 'disallow', path: '', line: 8 }]);
    expect(r.sitemaps).toEqual(['https://example.com/s.xml']);
    expect(r.problems).toEqual([]);
  });

  it('accepts a byte-order mark, CRLF and any letter case in field names', () => {
    const r = parseRobots('\uFEFFUSER-AGENT: *\r\nDISALLOW: /x\r\nsitemap: https://a.test/s.xml\r\n');
    expect(r.groups[0]?.rules[0]?.path).toBe('/x');
    expect(r.sitemaps).toHaveLength(1);
  });

  it('starts a new group at a User-agent line that follows a rule', () => {
    const r = parseRobots('User-agent: a\nDisallow: /1\nUser-agent: b\nDisallow: /2');
    expect(r.groups.map((g) => g.agents)).toEqual([['a'], ['b']]);
  });

  it('lets a blank line or comment sit inside a group, and a Sitemap line between groups', () => {
    const r = parseRobots('User-agent: a\n\n# c\nDisallow: /1\nSitemap: https://a.test/s.xml\nUser-agent: b\nDisallow: /2');
    expect(r.groups).toHaveLength(2);
    expect(r.groups[0]?.rules).toHaveLength(1);
  });

  it('reports lines it cannot use', () => {
    const r = parseRobots('Disallow: /early\nUser-agent: *\nDissalow: /x\nnonsense\nDisallow: x\nSitemap: /relative.xml\nCrawl-delay: soon\nHost: example.com');
    const text = r.problems.map((p) => `${p.line}:${p.level}:${p.message}`);
    expect(text.some((m) => m.startsWith('1:warning:') && m.includes('before any User-agent'))).toBe(true);
    expect(text.some((m) => m.startsWith('3:warning:') && m.includes('Did you mean “disallow”'))).toBe(true);
    expect(text.some((m) => m.startsWith('4:warning:') && m.includes('no colon'))).toBe(true);
    expect(text.some((m) => m.startsWith('5:warning:') && m.includes('does not start with “/”'))).toBe(true);
    expect(text.some((m) => m.startsWith('6:warning:') && m.includes('full address'))).toBe(true);
    expect(text.some((m) => m.startsWith('7:warning:') && m.includes('number of seconds'))).toBe(true);
    expect(text.some((m) => m.startsWith('8:info:') && m.includes('not part of the robots.txt standard'))).toBe(true);
  });

  it('warns about a file over 500 KiB', () => {
    const r = parseRobots(`User-agent: *\n${'Disallow: /aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa\n'.repeat(10_000)}`);
    expect(r.problems.some((p) => p.message.includes('500 KiB'))).toBe(true);
  });
});

describe('checkUrl', () => {
  const run = (robots: string, ua: string, url: string) => {
    const r = checkUrl(parseRobots(robots), ua, url);
    if (!r.ok) throw new Error(r.error);
    return r;
  };

  it('allows everything when there is no group for the crawler', () => {
    const r = run('User-agent: Bingbot\nDisallow: /', 'Googlebot', '/a');
    expect(r).toMatchObject({ allowed: true, basis: 'no-group', group: 'none' });
    expect(run('', '*', '/a').allowed).toBe(true);
  });

  it('uses the group that names the crawler instead of the * group', () => {
    const robots = 'User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nDisallow: /private/';
    expect(run(robots, 'Googlebot', '/public/page').allowed).toBe(true);
    expect(run(robots, 'googlebot', '/private/page').allowed).toBe(false);
    expect(run(robots, 'Bingbot', '/public/page').allowed).toBe(false);
    expect(run(robots, '*', '/public/page').allowed).toBe(false);
    expect(run(robots, 'Googlebot', '/public/page').group).toBe('agent');
    expect(run(robots, 'Bingbot', '/public/page').group).toBe('wildcard');
  });

  it('combines several groups that name the same crawler', () => {
    const robots = 'User-agent: GPTBot\nDisallow: /a/\n\nUser-agent: Other\nDisallow: /z/\n\nUser-agent: gptbot\nDisallow: /b/';
    expect(run(robots, 'GPTBot', '/a/x').allowed).toBe(false);
    expect(run(robots, 'GPTBot', '/b/x').allowed).toBe(false);
    expect(run(robots, 'GPTBot', '/z/x').allowed).toBe(true);
  });

  it('applies the most specific (longest) rule, and Allow on a tie', () => {
    const robots = 'User-agent: *\nDisallow: /folder/\nAllow: /folder/page.html\nDisallow: /*.ph\nAllow: /page';
    expect(run(robots, '*', '/folder/page.html')).toMatchObject({ allowed: true, decidedBy: { rule: { kind: 'allow', path: '/folder/page.html' } } });
    expect(run(robots, '*', '/folder/other.html').allowed).toBe(false);
    expect(run(robots, '*', '/page.php5')).toMatchObject({ allowed: true, decidedBy: { rule: { kind: 'allow' } } });
    expect(run(robots, '*', '/x.php').allowed).toBe(false);
  });

  it('is not affected by the order of the rules', () => {
    const a = run('User-agent: *\nDisallow: /a/\nAllow: /a/b/', '*', '/a/b/c');
    const b = run('User-agent: *\nAllow: /a/b/\nDisallow: /a/', '*', '/a/b/c');
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
  });

  it('treats an empty Disallow as allow-all and ignores empty Allow', () => {
    expect(run('User-agent: *\nDisallow:', '*', '/anything').allowed).toBe(true);
    expect(run('User-agent: *\nAllow:\nDisallow: /x', '*', '/x').allowed).toBe(false);
  });

  it('matches the query string, since rules are compared with path + query', () => {
    const robots = 'User-agent: *\nDisallow: /*?sessionid=';
    expect(run(robots, '*', 'https://example.com/page?sessionid=1').allowed).toBe(false);
    expect(run(robots, '*', 'https://example.com/page?other=1').allowed).toBe(true);
    expect(run(robots, '*', 'https://example.com/page').allowed).toBe(true);
  });

  it('ignores the host and the #fragment of a full URL', () => {
    const robots = 'User-agent: *\nDisallow: /admin';
    expect(run(robots, '*', 'https://other.example/admin#top').allowed).toBe(false);
    expect(run(robots, '*', 'https://example.com').target).toBe('/');
    expect(run(robots, '*', '/admin#frag').target).toBe('/admin');
  });

  it('treats //double-slash input as a path, not a host', () => {
    expect(run('User-agent: *\nDisallow: //x', '*', '//x/y').allowed).toBe(false);
  });

  it('lists every matching rule, most specific first', () => {
    const r = run('User-agent: *\nDisallow: /\nDisallow: /a/\nAllow: /a/b', '*', '/a/b/c');
    expect(r.matches.map((m) => m.rule.path)).toEqual(['/a/b', '/a/', '/']);
    expect(r.decidedBy?.rule.path).toBe('/a/b');
  });

  it('skips rules whose path does not start with /', () => {
    expect(run('User-agent: *\nDisallow: admin', '*', '/admin').allowed).toBe(true);
  });

  it('rejects input it cannot test', () => {
    const p = parseRobots('User-agent: *\nDisallow: /');
    expect(checkUrl(p, 'Mozilla/5.0 (compatible; Googlebot/2.1)', '/a')).toMatchObject({ ok: false });
    expect(checkUrl(p, '', '/a')).toMatchObject({ ok: false });
    expect(checkUrl(p, '*', '')).toMatchObject({ ok: false });
    expect(checkUrl(p, '*', 'admin')).toMatchObject({ ok: false });
    expect(checkUrl(p, '*', 'ftp://example.com/a')).toMatchObject({ ok: false });
    expect(checkUrl(p, '*', 'https://exa mple.com/')).toMatchObject({ ok: false });
    expect(checkUrl(p, '*', `/${'a'.repeat(9000)}`)).toMatchObject({ ok: false });
  });
});

describe('targetOf', () => {
  it('resolves dot segments in a full URL', () => {
    expect(targetOf('https://example.com/a/../b?x=1#f')).toEqual({ ok: true, value: '/b?x=1' });
  });
});

describe('buildRobots', () => {
  const star = (over: Partial<GroupConfig> = {}): GroupConfig => ({ agents: ['*'], allow: [], disallow: [], crawlDelay: '', ...over });
  const cfg = (groups: GroupConfig[], over: Partial<RobotsConfig> = {}): RobotsConfig => ({ groups, sitemaps: [], comment: '', ...over });

  it('writes the presets exactly', () => {
    const text = (id: string) => buildRobots(cfg([ROBOTS_PRESETS.find((p) => p.id === id)!.config])).text;
    expect(text('allow-all')).toBe('User-agent: *\nAllow: /\n');
    expect(text('block-all')).toBe('User-agent: *\nDisallow: /\n');
    expect(text('wordpress')).toBe('User-agent: *\nAllow: /wp-admin/admin-ajax.php\nDisallow: /wp-admin/\n');
    expect(text('private-areas')).toBe('User-agent: *\nDisallow: /admin/\nDisallow: /account/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /login\n');
  });

  it('writes Allow lines before Disallow lines, a delay, groups, sitemaps and a comment', () => {
    const r = buildRobots(
      cfg([star({ allow: ['/public/'], disallow: ['/private/'], crawlDelay: '10' }), { agents: ['GPTBot', 'ClaudeBot'], allow: [], disallow: ['/'], crawlDelay: '' }], {
        sitemaps: ['https://example.com/sitemap.xml', 'https://example.com/news.xml'],
        comment: 'Example site',
      }),
    );
    expect(r.ok).toBe(true);
    expect(r.text).toBe(
      [
        '# Example site',
        '',
        'User-agent: *',
        'Allow: /public/',
        'Disallow: /private/',
        'Crawl-delay: 10',
        '',
        'User-agent: GPTBot',
        'User-agent: ClaudeBot',
        'Disallow: /',
        '',
        'Sitemap: https://example.com/sitemap.xml',
        'Sitemap: https://example.com/news.xml',
        '',
      ].join('\n'),
    );
  });

  it('gives a group with only crawler names an Allow rule so it cannot merge with the next group', () => {
    const r = buildRobots(cfg([{ agents: ['Googlebot'], allow: [], disallow: [], crawlDelay: '' }, { agents: ['Bingbot'], allow: [], disallow: ['/x'], crawlDelay: '' }]));
    expect(r.text).toBe('User-agent: Googlebot\nAllow: /\n\nUser-agent: Bingbot\nDisallow: /x\n');
    const parsed = parseRobots(r.text);
    expect(parsed.groups).toHaveLength(2);
    expect(checkUrl(parsed, 'Googlebot', '/x')).toMatchObject({ ok: true, allowed: true });
    expect(checkUrl(parsed, 'Bingbot', '/x')).toMatchObject({ ok: true, allowed: false });
  });

  it('writes text that parses back to the same rules', () => {
    const config = cfg([star({ allow: ['/a/b/'], disallow: ['/a/', '/*.pdf$', '/search?q='], crawlDelay: '2.5' }), { agents: ['Googlebot-Image'], allow: [], disallow: ['/photos/'], crawlDelay: '' }], {
      sitemaps: ['https://example.com/s.xml'],
    });
    const parsed = parseRobots(buildRobots(config).text);
    expect(parsed.problems).toEqual([]);
    expect(parsed.groups.map((g) => g.agents)).toEqual([['*'], ['Googlebot-Image']]);
    expect(parsed.groups[0]?.rules.map((r) => `${r.kind} ${r.path}`)).toEqual(['allow /a/b/', 'disallow /a/', 'disallow /*.pdf$', 'disallow /search?q=']);
    expect(parsed.groups[0]?.crawlDelay).toBe('2.5');
    expect(parsed.sitemaps).toEqual(['https://example.com/s.xml']);
  });

  it('removes repeated paths, agents and sitemaps', () => {
    const r = buildRobots(cfg([star({ disallow: ['/a/', '/a/', '/b/'] })], { sitemaps: ['https://example.com/s.xml', 'https://example.com/s.xml'] }));
    expect(r.text).toBe('User-agent: *\nDisallow: /a/\nDisallow: /b/\n\nSitemap: https://example.com/s.xml\n');
    expect(r.problems.some((p) => p.level === 'info' && p.message.includes('repeated'))).toBe(true);
  });

  it('reports errors instead of writing a broken file', () => {
    const bad = (config: RobotsConfig, fragment: string) => {
      const r = buildRobots(config);
      expect(r.ok, fragment).toBe(false);
      expect(r.text).toBe('');
      expect(r.problems.some((p) => p.level === 'error' && p.message.includes(fragment)), `${fragment} in ${JSON.stringify(r.problems)}`).toBe(true);
    };
    bad(cfg([star({ disallow: ['admin'] })]), 'must start with “/”');
    bad(cfg([star({ disallow: ['*.pdf$'] })]), 'for example /*.pdf$');
    bad(cfg([star({ disallow: ['/a b'] })]), 'contains a space');
    bad(cfg([star({ disallow: ['/a#b'] })]), 'starts a comment');
    bad(cfg([star({ disallow: [`/${'a'.repeat(2000)}`] })]), 'longer than 2000');
    bad(cfg([{ agents: ['Mozilla/5.0 (compatible; Googlebot)'], allow: [], disallow: ['/'], crawlDelay: '' }]), 'not a valid crawler name');
    bad(cfg([{ agents: ['Googlebot Image'], allow: [], disallow: ['/'], crawlDelay: '' }]), 'contains a space');
    bad(cfg([{ agents: ['Googlebot Image'], allow: [], disallow: ['/'], crawlDelay: '' }]), 'Googlebot-Image with a hyphen');
    bad(cfg([{ agents: [], allow: [], disallow: ['/'], crawlDelay: '' }]), 'no crawler name');
    bad(cfg([star({ crawlDelay: 'ten' })]), 'must be a number of seconds');
    bad(cfg([star()], { sitemaps: ['/sitemap.xml'] }), 'must be a full address');
    bad(cfg([star()], { sitemaps: ['ftp://example.com/s.xml'] }), 'must be a full address');
    bad(cfg([]), 'nothing to write');
  });

  it('cannot be tricked into writing extra lines', () => {
    const attacks: RobotsConfig[] = [
      cfg([{ agents: ['*\nDisallow: /'], allow: [], disallow: [], crawlDelay: '' }]),
      cfg([star({ disallow: ['/a\nDisallow: /'] })]),
      cfg([star({ allow: ['/a\r\nUser-agent: x'] })]),
      cfg([star()], { sitemaps: ['https://example.com/s.xml\nDisallow: /'] }),
      cfg([star({ crawlDelay: '1\nDisallow: /' })]),
    ];
    for (const a of attacks) expect(buildRobots(a).ok).toBe(false);
    const r = buildRobots(cfg([star({ disallow: ['/x'] })], { comment: 'hello\nDisallow: /\nUser-agent: evil' }));
    expect(r.text).toBe('# hello Disallow: / User-agent: evil\n\nUser-agent: *\nDisallow: /x\n');
    expect(parseRobots(r.text).groups).toHaveLength(1);
  });

  it('warns when a rule blocks the whole site, assets, or contradicts itself', () => {
    const warnings = (config: RobotsConfig) => buildRobots(config).problems.filter((p) => p.level === 'warning').map((p) => p.message);
    expect(warnings(cfg([star({ disallow: ['/'] })])).some((m) => m.includes('whole site'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/*'] })])).some((m) => m.includes('whole site'))).toBe(true);
    expect(warnings(cfg([{ agents: ['GPTBot'], allow: [], disallow: ['/'], crawlDelay: '' }])).some((m) => m.includes('GPTBot to stay out'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/assets/'] })])).some((m) => m.includes('CSS, JavaScript'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/*.js$'] })])).some((m) => m.includes('CSS, JavaScript'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/static-pages/'] })]))).toEqual([]);
    expect(warnings(cfg([star({ allow: ['/a/'], disallow: ['/a/'] })])).some((m) => m.includes('both Allow and Disallow'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/a'] }), { agents: ['*'], allow: [], disallow: ['/b'], crawlDelay: '' }])).some((m) => m.includes('named in 2 groups'))).toBe(true);
    expect(warnings(cfg([star({ disallow: ['/a$b'] })])).some((m) => m.includes('plain character'))).toBe(true);
    expect(warnings(cfg([star({ crawlDelay: '500' })])).some((m) => m.includes('very long'))).toBe(true);
  });

  it('says that Crawl-delay is not standard', () => {
    expect(buildRobots(cfg([star({ crawlDelay: '5' })])).problems.some((p) => p.level === 'info' && p.message.includes('Google ignores it'))).toBe(true);
  });

  it('ignores completely empty groups', () => {
    const r = buildRobots(cfg([star({ disallow: ['/x'] }), { agents: [], allow: [], disallow: [], crawlDelay: '' }]));
    expect(r.ok).toBe(true);
    expect(r.text).toBe('User-agent: *\nDisallow: /x\n');
  });

  it('blocks the AI crawlers it lists, and only those', () => {
    const tokens = AI_CRAWLERS.map((c) => c.token);
    const r = buildRobots(cfg([star({ allow: ['/'] }), { agents: tokens, allow: [], disallow: ['/'], crawlDelay: '' }]));
    expect(r.ok).toBe(true);
    const parsed = parseRobots(r.text);
    for (const t of tokens) expect(checkUrl(parsed, t, '/page')).toMatchObject({ ok: true, allowed: false });
    expect(checkUrl(parsed, 'Googlebot', '/page')).toMatchObject({ ok: true, allowed: true });
  });
});

describe('crawler list', () => {
  it('has unique, valid tokens and https documentation links', () => {
    const tokens = AI_CRAWLERS.map((c) => c.token);
    expect(new Set(tokens.map((t) => t.toLowerCase())).size).toBe(tokens.length);
    for (const c of AI_CRAWLERS) {
      expect(c.token).toMatch(/^[A-Za-z0-9._-]+$/);
      expect(c.url.startsWith('https://')).toBe(true);
    }
  });
});

describe('list helpers', () => {
  it('splits on commas, spaces and lines', () => {
    expect(splitList('Googlebot, Bingbot\nDuckDuckBot  ')).toEqual(['Googlebot', 'Bingbot', 'DuckDuckBot']);
    // a space is not a separator: "Googlebot Image" must stay one (invalid) name instead of becoming two real crawlers
    expect(splitList('Googlebot Image')).toEqual(['Googlebot Image']);
    expect(splitList(' Googlebot ,, Bingbot ,\r\n')).toEqual(['Googlebot', 'Bingbot']);
    expect(splitLines(' /a \n\n/b\r\n/c ')).toEqual(['/a', '/b', '/c']);
  });
});
