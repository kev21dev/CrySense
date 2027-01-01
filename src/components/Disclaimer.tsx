import { COPY } from '../content/categories';

/** Disclaimer lengkap yang wajib tampil di ResultCard (FR-03). */
export function Disclaimer() {
  return (
    <p className="disclaimer" role="note">
      <span aria-hidden="true" className="disclaimer-icon">
        ⚠️
      </span>{' '}
      {COPY.disclaimerFull}
    </p>
  );
}
