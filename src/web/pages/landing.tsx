import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { get } from '../lib/api';
import { PublicShell } from '../components/layout/AppShell';
import { ButtonLink } from '../components/ui/primitives';
import { Icon } from '../components/ui/icons';
import { CosmicSigil } from '../components/CosmicSigil';
import { ArchetypeArt, Art } from '../components/visual';
import { publicEvent, type CosmicIdentity } from '../lib/cosmic';
import { BRAND, archetypeArt, gameArt } from '../lib/visual';
import { PERSONA_ARCHETYPES } from '../../shared/personality';
import { GAMES } from '../../shared/play/engine';
import { CinematicIntro } from '../components/CinematicIntro';
import { introSeen, shouldPlayIntro } from '../lib/intro';
import { prefersReducedMotion, useMe } from '../lib/session';
import { HeroEmblem } from '../components/brand/HeroEmblem';

/**
 * Landing, told in order: the mark (drawn in, then turned into 3D on capable devices) beside the promise and one ember
 * action; the 24 archetypes as a constellation and by name; the four pillars; the games; astrology as an optional
 * path; the rules and privacy; one last invitation. All copy is live text.
 */
function CosmicSample() {
  const q = useQuery({ queryKey: ['discover-sample'], queryFn: () => get<{ label: string; identity: CosmicIdentity }>('discover/sample'), staleTime: Infinity });
  const id = q.data?.identity;
  return (
    <div className="mx-auto w-full max-w-[260px]">
      <div className="aspect-square overflow-hidden rounded-full border border-line">{id ? <CosmicSigil identity={id} /> : <div className="h-full w-full skeleton" aria-hidden="true" />}</div>
      {id && <p className="mt-3 text-center text-xs text-fg-3">Sample Cosmic ID · {id.archetype.name} · {id.layers.nakshatra.value}</p>}
    </div>
  );
}

function Pillar({ title, body, art, position }: { title: string; body: string; art: string; position: string }) {
  return (
    <article className="grid grid-cols-[112px_1fr] gap-5 sm:grid-cols-[160px_1fr]">
      <div className="relative aspect-square overflow-hidden rounded-[var(--radius-lg)] bg-surface-2">
        <Art src={art} className="absolute inset-0 h-full w-full object-cover" position={position} />
      </div>
      <div>
        <h3 className="font-display text-[28px] leading-tight">{title}</h3>
        <p className="mt-2 text-[16px] leading-relaxed text-fg-2">{body}</p>
      </div>
    </article>
  );
}

/**
 * The 24 archetypes as one constellation: each sigil is a star, joined to its neighbours by the shortest lines that
 * connect them all (a minimum spanning tree, so the shape is fixed and never crosses itself much). Positions are
 * hand-placed in a 600×560 field. Lines draw in once, then the stars appear along them.
 */
const SKY_POINTS: [number, number][] = [
  [72, 138], [168, 84], [262, 122], [352, 58], [446, 104], [540, 76],
  [118, 246], [214, 206], [306, 182], [398, 226], [494, 192], [556, 282],
  [58, 352], [170, 330], [262, 286], [352, 318], [452, 300], [526, 382],
  [104, 456], [214, 428], [304, 488], [392, 414], [482, 470], [560, 512],
];

function skyEdges(points: [number, number][]): [number, number][] {
  const inTree = new Set([0]);
  const edges: [number, number][] = [];
  const d = (a: number, b: number) => Math.hypot(points[a][0] - points[b][0], points[a][1] - points[b][1]);
  while (inTree.size < points.length) {
    let best: [number, number] | null = null;
    for (const a of inTree) for (let b = 0; b < points.length; b++) if (!inTree.has(b) && (!best || d(a, b) < d(best[0], best[1]))) best = [a, b];
    edges.push(best!);
    inTree.add(best![1]);
  }
  return edges;
}
const SKY_EDGES = skyEdges(SKY_POINTS);

/** True once the element has scrolled into view (and stays true), so an entrance plays when it can be seen. */
function useSeen<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setSeen(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen];
}

function ArchetypeSky({ className }: { className?: string }) {
  const r = 25;
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <figure ref={ref} className={['sky relative mx-auto w-full max-w-[620px]', className].filter(Boolean).join(' ')} data-inview={seen}>
      <svg viewBox="0 0 600 560" className="h-auto w-full" role="img" aria-label="The 24 archetypes, drawn as one constellation">
        <g stroke="var(--line-strong)" strokeWidth="1.25" fill="none">
          {SKY_EDGES.map(([a, b], i) => (
            <line key={i} className="sky-line" pathLength={1} style={{ '--i': i } as never} x1={SKY_POINTS[a][0]} y1={SKY_POINTS[a][1]} x2={SKY_POINTS[b][0]} y2={SKY_POINTS[b][1]} />
          ))}
        </g>
        {PERSONA_ARCHETYPES.slice(0, SKY_POINTS.length).map((p, i) => {
          const [x, y] = SKY_POINTS[i];
          const src = archetypeArt(p.key, 'compact');
          return (
            <g key={p.key} className="sky-star" style={{ '--i': i } as never}>
              <title>{p.name}</title>
              <circle cx={x} cy={y} r={r + 4} fill="var(--bg)" />
              <circle cx={x} cy={y} r={r} fill="var(--surface)" stroke="var(--line-strong)" />
              {src && <image href={src} x={x - r + 3} y={y - r + 3} width={(r - 3) * 2} height={(r - 3) * 2} />}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-center text-[14px] text-fg-3">All 24 archetypes. One of them is closest to you.</figcaption>
    </figure>
  );
}

export function Landing() {
  useEffect(() => { publicEvent('landing_viewed'); }, []);
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const replay = params.get('intro') === '1';
  const reduced = prefersReducedMotion() || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Decided once the session is known, so a signed-in member never gets the first-visit film by accident.
  const [intro, setIntro] = useState<boolean | null>(null);
  useEffect(() => {
    if (intro !== null && !replay) return;
    if (replay) { setIntro(true); return; }
    if (me.isLoading) return;
    setIntro(shouldPlayIntro({ replay: false, signedIn: !!me.data?.user, seen: introSeen(), reducedMotion: reduced }));
  }, [me.isLoading, me.data, replay]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeIntro = () => { setIntro(false); if (replay) setParams({}, { replace: true }); };
  return (
    <PublicShell>
      {intro && <CinematicIntro still={reduced} onClose={closeIntro} />}
      <section className="grid items-center gap-8 pb-16 pt-2 md:pt-10 lg:grid-cols-[1fr_1fr] lg:gap-6 lg:pb-24" aria-labelledby="hero-title">
        {/* The mark comes first on a phone (a small emblem above the words) and sits beside them on a wide screen. */}
        <figure className="-order-1 m-0 w-28 justify-self-start sm:w-32 lg:order-none lg:col-start-2 lg:row-start-1 lg:w-full lg:max-w-[520px] lg:justify-self-center">
          <HeroEmblem className="w-full" hold={intro !== false} />
          <figcaption className="mt-2 hidden text-center font-display text-[22px] text-fg-3 lg:block">A universe within you.</figcaption>
        </figure>
        <div className="max-w-xl lg:col-start-1 lg:row-start-1">
          <h1 id="hero-title" className="font-display text-[52px] leading-[0.98] tracking-[-0.025em] text-fg sm:text-[68px] lg:text-[84px]">
            Discover your kind of person.
          </h1>
          <p className="mt-6 max-w-[34ch] text-[19px] leading-relaxed text-fg-2">
            Find your archetype in two minutes, say what you really think, and play with the friends you already have in circles only they can see.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
            <ButtonLink to="/personality" size="lg">Find your archetype</ButtonLink>
            <Link to="/discover" className="flex min-h-11 items-center text-[15px] text-fg-2 underline decoration-line-strong underline-offset-4 hover:text-fg hover:decoration-fg-3">Or read your sky (Cosmic ID)</Link>
          </div>
          <p className="mt-4 text-[14px] text-fg-3">No account, no birth details. Nothing is stored unless you save it.</p>
        </div>
      </section>

      <section className="border-t border-line py-16 md:py-24" aria-labelledby="archetypes-title">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_1fr]">
          <div className="lg:col-start-2">
            <h2 id="archetypes-title" className="font-display text-[40px] leading-none md:text-[60px]">Every kind of person, drawn.</h2>
            <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-fg-2">Twenty statements place you on five dimensions of how you think, talk and decide. The nearest of these 24 is yours, with the reasons shown.</p>
          </div>
          <ArchetypeSky className="lg:col-start-1 lg:row-start-1" />
        </div>
        <ul className="mt-12 grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-3" aria-label="The 24 archetypes">
          {PERSONA_ARCHETYPES.map((a) => (
            <li key={a.key} className="flex items-center gap-4 border-b border-line py-3">
              <span className="h-11 w-11 shrink-0"><ArchetypeArt archetypeKey={a.key} part="compact" size={44} decorative /></span>
              <span className="min-w-0">
                <span className="block font-display text-[22px] leading-tight text-fg">{a.name}</span>
                <span className="block truncate text-[14px] text-fg-3">{a.signature}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-t border-line py-16 md:py-24" aria-labelledby="pillars">
        <h2 id="pillars" className="max-w-[18ch] font-display text-[40px] leading-[1.02] md:text-[60px]">One place for who you are and who you’re with.</h2>
        <div className="mt-12 grid gap-x-12 gap-y-12 md:grid-cols-2">
          <Pillar title="Know your archetype" body="Twenty quick statements, five dimensions, one of 24 archetypes. Explained, shareable, and yours to retake." art={archetypeArt('midnight_philosopher', 'hero-landscape')!} position="66% 50%" />
          <Pillar title="Say it honestly" body="Thought Drops, questions, dilemmas and polls. Use a pen name when you want to say it without the spotlight." art="/visual/social/social-confession-header.svg" position="70% 50%" />
          <Pillar title="Bring your people" body="Private circles for friends you already have: a daily question, a feed only members see, and invites you control." art="/visual/circles/circle-cover-old-friends.svg" position="75% 50%" />
          <Pillar title="Play together" body="Twelve games with real rules. Guess who wrote it, vote honestly, write a story together." art={gameArt('archetype_showdown', 'cover')!} position="70% 50%" />
        </div>
      </section>

      <section className="border-t border-line py-16 md:py-24" aria-labelledby="games">
        <h2 id="games" className="font-display text-[40px] leading-none md:text-[52px]">Games that start better conversations</h2>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {GAMES.map((g) => (
            <li key={g.key} className="relative overflow-hidden rounded-[var(--radius-lg)] bg-surface">
              <div className="aspect-[3/4]"><Art src={gameArt(g.key, 'card')!} className="h-full w-full object-cover" position="50% 30%" /></div>
              <div className="scrim-bottom absolute inset-0" aria-hidden="true" />
              <p className="absolute inset-x-3 bottom-3 text-[16px] font-semibold leading-tight text-[#efe8da]">{g.name}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-center gap-10 border-t border-line py-16 md:grid-cols-[1.3fr_1fr] md:py-24" aria-labelledby="sky">
        <div>
          <h2 id="sky" className="font-display text-[40px] leading-none md:text-[52px]">Want the sky in it too?</h2>
          <p className="mt-4 max-w-[52ch] text-[17px] leading-relaxed text-fg-2">Astrology is optional here. Add your birth details for a Cosmic ID calculated with real astronomy, Vedic and Western, with every method shown. It sits next to your archetype and never replaces it.</p>
          <ButtonLink to="/discover" variant="secondary" className="mt-7">Read your sky</ButtonLink>
        </div>
        <CosmicSample />
      </section>

      <section className="grid gap-12 border-t border-line py-16 md:grid-cols-2 md:py-24">
        <div>
          <h2 className="font-display text-[34px] leading-tight">Built on rules you can read.</h2>
          <p className="mt-4 max-w-[48ch] text-[17px] leading-relaxed text-fg-2">Archetypes, feed ranking, games and rituals run on Nakshatra’s own documented rules and curated prompts. No AI in the product, no fake activity, and no streaks that punish you for living your life.</p>
          <Link to="/about/methodology" className="mt-4 inline-flex min-h-11 items-center text-[15px] text-fg-2 underline decoration-line-strong underline-offset-4 hover:text-fg">Read how it works</Link>
        </div>
        <div>
          <h2 className="font-display text-[34px] leading-tight">Private by default.</h2>
          <ul className="mt-4 divide-y divide-line text-[16px] text-fg-2">
            {['Circles are invisible to anyone outside them', 'Pen names hide who you are from other members (pseudonymous, not anonymous)', 'You choose who sees your archetype, labels and Cosmic ID', 'Share cards never include birth details or your handle', 'Export or delete everything at any time. No data is sold.'].map((x) => (
              <li key={x} className="flex gap-3 py-2.5"><Icon name="check" size={18} className="mt-1 shrink-0 text-success" />{x}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative mb-8 overflow-hidden rounded-[var(--radius-xl)] bg-surface px-6 py-20 text-center">
        <Art src={BRAND.motif} className="pointer-events-none absolute left-1/2 top-1/2 w-[560px] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-20" />
        <div className="relative flex flex-col items-center gap-5">
          <h2 className="max-w-[16ch] font-display text-[44px] leading-[1.02] md:text-[68px]">Which kind of person are you?</h2>
          <p className="max-w-[40ch] text-[17px] text-fg-2">Twenty statements, about two minutes. Then bring your friends.</p>
          <ButtonLink to="/personality" size="lg">Find your archetype</ButtonLink>
          <div className="flex flex-wrap justify-center gap-x-6">
            <Link to="/signin" className="flex min-h-11 items-center text-[15px] text-fg-2 underline decoration-line-strong underline-offset-4 hover:text-fg">I already have an account</Link>
            <Link to="/?intro=1" className="flex min-h-11 items-center text-[15px] text-fg-3 underline decoration-line-strong underline-offset-4 hover:text-fg">Watch the introduction</Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

