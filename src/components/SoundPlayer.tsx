import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getJson, type Sound, type SoundKind, type Taxon } from '../lib/shared';
import { CloseIcon, PauseIcon, PlayIcon, SpeakerIcon } from './icons';
import styles from './SoundPlayer.module.css';
import button from './Button.module.css';
import seg from './Segmented.module.css';

type Sounds = Partial<Record<SoundKind, Sound[]>>;

const KINDS: { kind: SoundKind; label: string }[] = [
  { kind: 'sang', label: 'Sang' },
  { kind: 'lokkelyd', label: 'Lokk' },
];

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** "Lytt" on a bird page: closed until tapped, so the sound is only fetched for those who want it. */
export default function SoundPlayer({ taxon }: { taxon: Taxon }) {
  const [state, setState] = useState<'closed' | 'loading' | 'open' | 'none' | 'error'>('closed');
  const [sounds, setSounds] = useState<Sounds | null>(null);
  const [kind, setKind] = useState<SoundKind>('sang');
  const [n, setN] = useState(0); // which recording of the kind
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => audio.current?.pause(), []);

  function play(sound: Sound) {
    const a = audio.current!;
    if (a.src !== sound.file) {
      a.src = sound.file;
      setAt(0);
      setLength(0);
    }
    a.play().catch(() => setPlaying(false)); // blocked: the play button is there
  }

  async function open() {
    // Made during the tap: iOS only lets an element play later if it was started by one
    if (!audio.current) {
      const a = new Audio();
      a.preload = 'auto';
      a.addEventListener('play', () => setPlaying(true));
      a.addEventListener('pause', () => setPlaying(false));
      a.addEventListener('timeupdate', () => setAt(a.currentTime));
      a.addEventListener('durationchange', () => setLength(Number.isFinite(a.duration) ? a.duration : 0));
      a.play().catch(() => {});
      audio.current = a;
    }
    setState('loading');
    try {
      const data = sounds ?? (await getJson<Sounds>(`/api/sounds/${taxon.id}.json`));
      setSounds(data);
      const first = data.sang ? 'sang' : data.lokkelyd ? 'lokkelyd' : null;
      if (!first) return setState('none');
      setState('open');
      choose(first, 0, data);
    } catch {
      setState('error');
    }
  }

  function close() {
    audio.current?.pause();
    setState('closed');
  }

  function choose(k: SoundKind, i: number, from = sounds!) {
    setKind(k);
    setN(i);
    play(from[k]![i]);
  }

  function seek(e: MouseEvent) {
    const a = audio.current;
    if (!a || !length) return;
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    a.currentTime = ((e.clientX - box.left) / box.width) * length;
  }

  if (state === 'closed') {
    return (
      <button class={`${button.button} ${button.compact} ${button.soft}`} type="button" onClick={open}>
        <SpeakerIcon />
        Lytt
      </button>
    );
  }

  const sound = state === 'open' ? sounds?.[kind]?.[n] : undefined;
  const closeButton = (
    <button class={styles.close} type="button" onClick={close} aria-label="Lukk lyd">
      <CloseIcon />
    </button>
  );

  if (state === 'none' || state === 'error') {
    return (
      <div class={styles.message}>
        {state === 'none' ? (
          <p>Fant ingen lydopptak av denne fuglen.</p>
        ) : (
          <>
            <p>Fikk ikke hentet lyd.</p>
            <button class={`${button.button} ${button.compact} ${button.soft}`} type="button" onClick={open}>
              Prøv igjen
            </button>
          </>
        )}
        {closeButton}
      </div>
    );
  }

  // "Sang 1", "Sang 2", "Lokk": numbered only when there are two of the kind
  const options = KINDS.flatMap(({ kind: k, label }) =>
    (sounds?.[k] ?? []).map((_, i, list) => ({ k, i, label: list.length > 1 ? `${label} ${i + 1}` : label })),
  );
  return (
    <div class={styles.player}>
      <div class={styles.top}>
        {sound && options.length > 1 ? (
          <div class={`${seg.group} ${seg.fill}`} role="group" aria-label="Opptak">
            {options.map(({ k, i, label }, j) => (
              <Fragment key={`${k}${i}`}>
                {j > 0 && k !== options[j - 1].k && <span class={seg.sep} aria-hidden="true" />}
                <button class={seg.option} type="button" aria-pressed={kind === k && n === i} onClick={() => choose(k, i)}>
                  {label}
                </button>
              </Fragment>
            ))}
          </div>
        ) : (
          <span class={styles.kind}>{sound ? options[0].label : 'Henter lyd …'}</span>
        )}
      </div>
      <div class={styles.controls}>
        <button
          class={styles.play}
          type="button"
          disabled={!sound}
          onClick={() => (playing ? audio.current?.pause() : sound && play(sound))}
          aria-label={playing ? 'Pause' : 'Spill av'}
        >
          {!sound ? <span class={styles.spinner} /> : playing ? <PauseIcon /> : <PlayIcon />}
        </button>
        <div class={styles.track} onClick={seek}>
          <div class={styles.progress} style={{ width: `${length ? (at / length) * 100 : 0}%` }} />
        </div>
        <span class={styles.time}>{length ? `${time(at)} / ${time(length)}` : ''}</span>
        {closeButton}
      </div>
      {sound && (
        <p class={styles.credit}>
          Opptak: <a href={`https://xeno-canto.org/${sound.id}`} target="_blank" rel="noopener">{sound.by}</a> ·{' '}
          <a href={sound.licUrl} target="_blank" rel="noopener license">{sound.lic}</a>
        </p>
      )}
    </div>
  );
}
