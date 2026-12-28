import { useState } from 'preact/hooks';
import { commonsPage, mapUrl, type RangeMap } from '../lib/commons';
import { inText, licenseLabel, licenseUrl, type Taxon } from '../lib/shared';
import styles from './BirdMap.module.css';

const isSvg = (p: string) => /\.svg$/i.test(p);

/** Where the bird lives, under Kart on its page. The drawing is Commons' own, so its colours vary. */
export function BirdMap({ map, taxon }: { map: RangeMap; taxon: Taxon }) {
  const [failed, setFailed] = useState(false);
  const { p, w, h, by, lic, legend } = map;
  const license = licenseUrl(lic);

  return (
    <figure class={styles.map}>
      {failed ? (
        <p class={styles.failed}>Klarte ikke å hente kartet.</p>
      ) : (
        <img
          class={styles.image}
          // Never enlarged past its own size, unless it's a vector
          style={{ '--ratio': w / h, '--own': isSvg(p) ? '100%' : `${w}px` }}
          src={mapUrl(map, 1280)}
          alt={`Kart over utbredelsen til ${inText(taxon)}`}
          onError={() => setFailed(true)}
        />
      )}
      {legend && !failed && (
        <ul class={styles.legend} aria-label="Fargene på kartet">
          {legend.map(([color, meaning]) => (
            <li key={color}>
              <span class={styles.color} style={{ background: color }} aria-hidden="true" />
              {meaning}
            </li>
          ))}
        </ul>
      )}
      <figcaption class={styles.credit}>
        Kart: {by && `${by} · `}
        {license ? <a href={license} target="_blank" rel="noopener">{licenseLabel(lic)}</a> : licenseLabel(lic)}
        {' · '}
        <a href={commonsPage(p)} target="_blank" rel="noopener">Wikimedia Commons</a>
      </figcaption>
    </figure>
  );
}
