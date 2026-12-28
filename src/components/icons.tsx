/** Also drawn by the lightbox, which builds its button from plain HTML. */
export const HEART_PATH =
  'M12 21s-7.5-4.6-9.6-9.3C.8 8 3 4 6.9 4c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3C21 4 23.2 8 21.6 11.7 19.5 16.4 12 21 12 21Z';

/** Only drawn by the lightbox: a box with an arrow up, as outlines. */
export const SHARE_PATH = 'M8 10H5v11h14V10h-3M12 15V3M8 7l4-4 4 4';

export const HeartIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d={HEART_PATH} />
  </svg>
);

export const BirdIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 64 64" aria-hidden="true">
    <path
      fill="currentColor"
      d="M44 14a8 8 0 0 0-7.6 5.5L33 30c-6 0-14-3-20-9 0 13 7 22 17 24l-6 7h8l5-6.5c8-1.5 13-8.5 13-17.5v-5l6-3-6-2a8 8 0 0 0-6-4Zm0 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4Z"
    />
  </svg>
);

export const ShuffleIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
  </svg>
);

export const FilterIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
    <path d="M4 7h16M7 12h10M10 17h4" />
  </svg>
);

export const BookIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 6.5C10 5 7 4.5 3 4.5v13c4 0 7 .5 9 2 2-1.5 5-2 9-2v-13c-4 0-7 .5-9 2v13" />
  </svg>
);

export const MapIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20zM9 4v13.5M15 6.5V20" />
  </svg>
);

export const SearchIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export const ArrowLeftIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export const ArrowRightIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const ArrowUpIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M12 19V5M5 12l7-7 7 7" />
  </svg>
);

export const SpeakerIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M4 9h3l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12" />
  </svg>
);

export const PlayIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M8 5.5v13a1 1 0 0 0 1.5.9l10.4-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5Z" />
  </svg>
);

export const PauseIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true">
    <path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
  </svg>
);

export const CloseIcon = ({ class: className }: { class?: string }) => (
  <svg class={className} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
