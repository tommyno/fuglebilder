import { Fragment } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { getJson, type Sound, type SoundKind, type Sounds, type Taxon } from '../lib/shared';
import { CloseIcon, PauseIcon, PlayIcon, SpeakerIcon } from './icons';
import styles from './SoundPlayer.module.css';
import button from './Button.module.css';
import seg from './Segmented.module.css';

const KINDS: { kind: SoundKind; label: string }[] = [
  { kind: 'sang', label: 'Sang' },
  { kind: 'lokkelyd', label: 'Lokk' },
];

// "Sang 1", "Sang 2", "Lokk": numbered only when there are two of the kind
const optionsOf = (sounds: Sounds | null) =>
  KINDS.flatMap(({ kind, label }) =>
    (sounds?.[kind] ?? []).map((sound, i, list) => ({ kind, sound, label: list.length > 1 ? `${label} ${i + 1}` : label })),
  );

const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** "Lytt" on a bird page: closed until tapped, so the sound is only fetched for those who want it. */
export default function SoundPlayer({ taxon }: { taxon: Taxon }) {
  const [state, setState] = useState<'closed' | 'loading' | 'open' | 'none' | 'error'>('closed');
  const [sounds, setSounds] = useState<Sounds | null>(null);
  const [sel, setSel] = useState(0); // index into options
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const options = optionsOf(sounds);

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
      const [first] = optionsOf(data);
      if (!first) return setState('none');
      setState('open');
      setSel(0);
      play(first.sound);
    } catch {
      setState('error');
    }
  }

  function close() {
    audio.current?.pause();
    setState('closed');
  }

  function choose(j: number) {
    setSel(j);
    play(options[j].sound);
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

  const sound = state === 'open' ? options[sel]?.sound : undefined;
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

  return (
    <div class={styles.player}>
      {sound && options.length > 1 ? (
        <div class={`${seg.group} ${seg.fill}`} role="group" aria-label="Opptak">
          {options.map(({ kind, label }, j) => (
            <Fragment key={j}>
              {j > 0 && kind !== options[j - 1].kind && <span class={seg.sep} aria-hidden="true" />}
              <button class={seg.option} type="button" aria-pressed={j === sel} onClick={() => choose(j)}>
                {label}
              </button>
            </Fragment>
          ))}
        </div>
      ) : (
        <span class={styles.kind}>{sound ? options[0].label : 'Henter lyd …'}</span>
      )}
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
