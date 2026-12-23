import React, { useState } from 'react';
import styles from './DecklistImport.module.css';
import { parseDecklist, countCards } from '../../utils/decklistParser';
import { importDecklist } from '../../utils/decklistImportService';

const SAMPLE = `4 Lightning Bolt
2 Sol Ring
1 Kenrith, the Returned King`;

function DecklistImport({ onImport, onClose }) {
  const [text, setText] = useState('');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  // Parsing is pure and cheap, so the preview updates as the user types.
  const preview = parseDecklist(text);
  const previewCount = countCards(preview.entries);

  const handleImport = async () => {
    if (preview.entries.length === 0) {
      setError('No cards found. Paste a list with one card per line.');
      return;
    }

    setImporting(true);
    setError('');
    setResult(null);

    try {
      const importResult = await importDecklist(text);
      setResult(importResult);

      if (importResult.cards.length === 0) {
        setError('None of those cards could be found on Scryfall.');
        return;
      }

      onImport(importResult.cards);
    } catch (err) {
      setError(err.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    if (importing) return;
    onClose();
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Import a decklist">
      <div className={styles.dialog}>
        <div className={styles.header}>
          <h2 className={styles.title}>Import a decklist</h2>
          <button type="button" className={styles.closeButton} onClick={handleClose} aria-label="Close">
            &times;
          </button>
        </div>

        <p className={styles.hint}>
          Paste a list from Moxfield, Archidekt, Arena, or MTGO. Section headers, set codes, and
          foil markers are handled. One card per line.
        </p>

        <textarea
          className={styles.textarea}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={SAMPLE}
          spellCheck={false}
          rows={10}
          disabled={importing}
        />

        <div className={styles.statusRow}>
          <span className={styles.counter}>
            {previewCount === 0
              ? 'No cards detected yet'
              : `${previewCount} card${previewCount === 1 ? '' : 's'} across ${preview.entries.length} line${preview.entries.length === 1 ? '' : 's'}`}
          </span>
          {text && (
            <button type="button" className={styles.linkButton} onClick={() => setText('')} disabled={importing}>
              Clear
            </button>
          )}
        </div>

        {preview.skipped.length > 0 && (
          <div className={styles.warning}>
            <strong>{preview.skipped.length} line(s) skipped:</strong>
            <ul className={styles.list}>
              {preview.skipped.slice(0, 5).map((item) => (
                <li key={item.line}>
                  <code>{item.line}</code> &mdash; {item.reason}
                </li>
              ))}
              {preview.skipped.length > 5 && <li>and {preview.skipped.length - 5} more</li>}
            </ul>
          </div>
        )}

        {error && <div className={styles.error}>{error}</div>}

        {result && (
          <div className={styles.result}>
            <div className={styles.resultLine}>
              <strong>{result.resolvedCount}</strong> cards added
              {result.notFound.length > 0 && (
                <span className={styles.notFoundCount}>
                  , {result.notFound.length} not found
                </span>
              )}
            </div>
            {result.notFound.length > 0 && (
              <details className={styles.details}>
                <summary>Cards Scryfall could not find</summary>
                <ul className={styles.list}>
                  {result.notFound.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}

        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={handleClose} disabled={importing}>
            {result ? 'Done' : 'Cancel'}
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={handleImport}
            disabled={importing || preview.entries.length === 0}
          >
            {importing ? 'Importing…' : 'Import cards'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default DecklistImport;
