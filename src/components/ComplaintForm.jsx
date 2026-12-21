import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from '../lib/categories.js';
import { MAX_BYTES, MAX_FILES, MAX_TOTAL_BYTES, MAX_VIDEOS, MAX_VIDEO_SECONDS, formatBytes, kindOf, prepareImage, uid, videoDuration } from '../lib/media.js';
import { MediaItem } from './Media.jsx';
import AudioRecorder from './AudioRecorder.jsx';

const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function ComplaintForm({ latlng, suggestedAddress, onSubmit, onCancel, remaining }) {
  const [address, setAddress] = useState('');
  const [addressTouched, setAddressTouched] = useState(false);
  const [unit, setUnit] = useState('');
  const [viaAgency, setViaAgency] = useState(false);
  const [agency, setAgency] = useState('');
  const [disputeFiled, setDisputeFiled] = useState(false);
  const [disputeUrl, setDisputeUrl] = useState('');
  const [title, setTitle] = useState('');
  const [categories, setCategories] = useState([]);
  const [when, setWhen] = useState(thisMonth());
  const [whenMode, setWhenMode] = useState('single'); // single | period
  const [whenEnd, setWhenEnd] = useState(thisMonth());
  const [ongoing, setOngoing] = useState(false);
  const [story, setStory] = useState('');
  const [media, setMedia] = useState([]);
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState({});
  const [mediaError, setMediaError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  // Fill in the address found for the pin, unless the user already typed their own.
  useEffect(() => {
    if (!addressTouched && suggestedAddress != null) setAddress(suggestedAddress);
  }, [suggestedAddress, addressTouched]);

  async function addFiles(files) {
    setMediaError('');
    const all = [...media];
    const problems = [];
    for (const file of files) {
      const kind = kindOf(file.type);
      if (!kind) {
        problems.push(`${file.name} isn't a photo, video or audio file.`);
        continue;
      }
      if (all.length >= MAX_FILES) {
        problems.push(`You can add up to ${MAX_FILES} files per report.`);
        break;
      }
      if (file.size > MAX_BYTES[kind]) {
        problems.push(`${file.name} is ${formatBytes(file.size)}. The limit for ${kind === 'image' ? 'photos' : kind === 'video' ? 'videos' : 'sound files'} is ${formatBytes(MAX_BYTES[kind])}.`);
        continue;
      }
      if (kind === 'video') {
        if (all.filter((m) => m.kind === 'video').length >= MAX_VIDEOS) {
          problems.push('You can add one video per report.');
          continue;
        }
        const seconds = await videoDuration(file);
        if (seconds > MAX_VIDEO_SECONDS + 0.5) {
          problems.push(`${file.name} is ${Math.round(seconds)} seconds long. Videos can be up to ${MAX_VIDEO_SECONDS} seconds.`);
          continue;
        }
      }
      let blob = file;
      if (kind === 'image') {
        try {
          blob = await prepareImage(file);
        } catch (e) {
          problems.push(e.message);
          continue;
        }
      }
      const total = all.reduce((sum, m) => sum + m.size, 0) + blob.size;
      if (total > MAX_TOTAL_BYTES) {
        problems.push(`Adding ${file.name} would go over ${formatBytes(MAX_TOTAL_BYTES)} for this report.`);
        continue;
      }
      all.push({ id: uid(), kind, name: file.name, type: blob.type || file.type, size: blob.size, blob });
    }
    setMedia(all);
    if (problems.length) setMediaError(problems.join(' '));
  }

  function addRecording(blob) {
    setMedia((m) =>
      m.length >= MAX_FILES ? m : [...m, { id: uid(), kind: 'audio', name: `Recording ${m.filter((x) => x.kind === 'audio').length + 1}`, type: blob.type, size: blob.size, blob }],
    );
  }

  async function submit(e) {
    e.preventDefault();
    const errs = {};
    if (!title.trim()) errs.title = 'Give the report a short title.';
    if (!categories.length) errs.category = 'Pick at least one problem.';
    if (!when) errs.when = 'Pick a month.';
    if (disputeFiled && disputeUrl.trim() && !/^https?:\/\/\S+\.\S+/i.test(disputeUrl.trim()))
      errs.dispute = 'The link should start with https:// — or leave it empty.';
    else if (whenMode === 'period' && !ongoing && (!whenEnd || whenEnd < when)) errs.when = 'The end month must be the same as or after the start month.';
    if (story.trim().length < 20) errs.story = 'Tell a bit more, at least a couple of sentences.';
    if (!agree) errs.agree = 'Please confirm before posting.';
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.querySelector(`[data-field="${Object.keys(errs)[0]}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setSaving('Posting…');
    try {
      await onSubmit({
        id: uid(),
        latlng,
        address: address.trim(),
        unit: unit.trim(),
        viaAgency,
        agency: viaAgency ? agency.trim() : '',
        disputeFiled,
        disputeUrl: disputeFiled ? disputeUrl.trim() : '',
        title: title.trim(),
        category: categories[0],
        categories,
        when,
        whenEnd: whenMode === 'period' && !ongoing ? whenEnd : null,
        ongoing: whenMode === 'period' && ongoing,
        story: story.trim(),
        media,
        createdAt: new Date().toISOString(),
      }, (done, total) => setSaving(total && done < total ? `Uploading ${done + 1} of ${total}…` : 'Posting…'));
    } catch (err) {
      setErrors({ submit: err.message || 'Saving failed.' });
      setSaving(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {remaining != null && Number.isFinite(remaining) && (
        <p className="quota">
          You can post {remaining} more {remaining === 1 ? 'report' : 'reports'} in the next 12 months.
        </p>
      )}
      <div className="field" data-field="address">
        <label htmlFor="f-address">Address</label>
        <input
          id="f-address"
          value={address}
          placeholder={suggestedAddress == null ? 'Looking up the address…' : 'Street and number'}
          onChange={(e) => {
            setAddress(e.target.value);
            setAddressTouched(true);
          }}
        />
        <p className="hint">Drag the pin on the map to move it.</p>
      </div>

      <div className="field">
        <label htmlFor="f-unit">
          Staircase / apartment <span className="optional">optional</span>
        </label>
        <input id="f-unit" value={unit} placeholder="e.g. B 23" onChange={(e) => setUnit(e.target.value)} />
      </div>

      <div className="field">
        <label className="switch-row">
          <span>
            Rented through an agency? <span className="optional">optional</span>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={viaAgency} onChange={(e) => setViaAgency(e.target.checked)} />
        </label>
        {viaAgency && (
          <input
            aria-label="Agency name"
            value={agency}
            maxLength={80}
            placeholder="Agency name, e.g. Kiinteistömaailma"
            onChange={(e) => setAgency(e.target.value)}
            autoFocus
          />
        )}
      </div>

      <div className="field" data-field="category">
        <span className="label">
          What's the problem? <span className="optional">pick all that apply</span>
        </span>
        <div className="cat-grid" role="group" aria-label="Problems">
          {CATEGORIES.map((c) => (
            <button
              type="button"
              key={c.id}
              role="checkbox"
              aria-checked={categories.includes(c.id)}
              className={`cat-option${categories.includes(c.id) ? ' is-on' : ''}`}
              style={{ '--cat': c.color }}
              onClick={() => setCategories((cs) => (cs.includes(c.id) ? cs.filter((x) => x !== c.id) : [...cs, c.id]))}
            >
              <span>{c.emoji}</span>
              {c.label}
            </button>
          ))}
        </div>
        {errors.category && <p className="field-error">{errors.category}</p>}
      </div>

      <div className="field" data-field="title">
        <label htmlFor="f-title">Title</label>
        <input id="f-title" value={title} maxLength={90} placeholder="e.g. Black mould behind the wardrobe every winter" onChange={(e) => setTitle(e.target.value)} />
        {errors.title && <p className="field-error">{errors.title}</p>}
      </div>

      <div className="field" data-field="when">
        <span className="label">When did this happen?</span>
        <div className="segmented segmented-2" role="radiogroup" aria-label="Single month or period">
          {[
            ['single', 'One month'],
            ['period', 'Period'],
          ].map(([id, label]) => (
            <button key={id} type="button" role="radio" aria-checked={whenMode === id} className={whenMode === id ? 'is-on' : ''} onClick={() => setWhenMode(id)}>
              {label}
            </button>
          ))}
        </div>
        {whenMode === 'single' ? (
          <input aria-label="Month" type="month" value={when} max={thisMonth()} onChange={(e) => setWhen(e.target.value)} />
        ) : (
          <>
            <div className="date-range">
              <label>
                <small>From</small>
                <input type="month" value={when} max={thisMonth()} onChange={(e) => setWhen(e.target.value)} />
              </label>
              <label>
                <small>To</small>
                <input type="month" value={ongoing ? '' : whenEnd} min={when} max={thisMonth()} disabled={ongoing} onChange={(e) => setWhenEnd(e.target.value)} />
              </label>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />
              <span>Still ongoing</span>
            </label>
          </>
        )}
        {errors.when && <p className="field-error">{errors.when}</p>}
      </div>

      <div className="field" data-field="story">
        <label htmlFor="f-story">Your story</label>
        <textarea
          id="f-story"
          rows={7}
          value={story}
          maxLength={5000}
          placeholder="What was wrong, how long did it last, how did the landlord or property manager respond?"
          onChange={(e) => setStory(e.target.value)}
        />
        <p className="hint">{story.length}/5000</p>
        {errors.story && <p className="field-error">{errors.story}</p>}
      </div>

      <div className="field" data-field="dispute">
        <label className="switch-row">
          <span>
            Filed with the Consumer Disputes Board? <span className="optional">optional</span>
            <small className="hint switch-hint">Kuluttajariitalautakunta (KRIL)</small>
          </span>
          <input type="checkbox" role="switch" className="switch" checked={disputeFiled} onChange={(e) => setDisputeFiled(e.target.checked)} />
        </label>
        {disputeFiled && (
          <>
            <input
              aria-label="Link to the case"
              type="url"
              inputMode="url"
              value={disputeUrl}
              maxLength={300}
              placeholder="Link to the case or decision (optional), https://…"
              onChange={(e) => setDisputeUrl(e.target.value)}
            />
            <p className="hint">For example the board's published decision. Leave empty if there's no public link yet.</p>
          </>
        )}
        {errors.dispute && <p className="field-error">{errors.dispute}</p>}
      </div>

      <div className="field">
        <span className="label">
          Photos, video or sound <span className="optional">optional · {media.length}/{MAX_FILES}</span>
        </span>
        <p className="hint">
          Up to {MAX_FILES} files: photos, {MAX_VIDEOS} video of max {MAX_VIDEO_SECONDS} seconds, or sound clips. Photos are made smaller
          automatically and their hidden location data is removed.
        </p>
        {media.length > 0 && (
          <div className="media-grid is-editing">
            {media.map((m) => (
              <div className="media-edit" key={m.id}>
                <MediaItem item={m} compact />
                <button type="button" className="remove" aria-label="Remove" onClick={() => setMedia((all) => all.filter((x) => x.id !== m.id))}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="media-actions">
          <button type="button" className="chip-btn" onClick={() => fileRef.current.click()} disabled={media.length >= MAX_FILES}>
            📷 Add photos or video
          </button>
          <AudioRecorder onDone={addRecording} disabled={media.length >= MAX_FILES} />
          <input
            ref={fileRef}
            type="file"
            hidden
            multiple
            accept="image/*,video/*,audio/*"
            onChange={(e) => {
              addFiles([...e.target.files]);
              e.target.value = '';
            }}
          />
        </div>
        {mediaError && <p className="field-error">{mediaError}</p>}
      </div>

      <label className="agree" data-field="agree">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>This is my own, truthful experience. I haven't included people's names, contact details or faces.</span>
      </label>
      {errors.agree && <p className="field-error">{errors.agree}</p>}
      {errors.submit && <p className="field-error">{errors.submit}</p>}

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={Boolean(saving)}>
          {saving || 'Post report'}
        </button>
      </div>
    </form>
  );
}
