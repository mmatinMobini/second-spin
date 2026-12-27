import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  ImagePlus,
  LoaderCircle,
  LogIn,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Store,
  Tag,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ALLOWED_IMAGE_TYPES,
  CATEGORIES,
  CONDITIONS,
  LISTING_LIMITS,
  getCategory,
  getCondition,
  type CategoryId,
  type ConditionId,
} from '../../shared/catalog';
import type { AuthUser, Listing } from '../../shared/types';
import { SellPreview } from '../components/SellPreview';
import { api, ApiError } from '../lib/api';
import { formatPrice, priceToCents, sanitizePriceInput } from '../lib/format';
import type { StallData } from '../three/Stall';
import type { AuthReason, AuthTab } from '../types';

interface SellViewProps {
  user: AuthUser | null;
  authReady: boolean;
  reducedMotion: boolean;
  onOpenAuth: (tab: AuthTab, reason?: AuthReason) => void;
  onCreated: (listing: Listing) => void;
  onAuthExpired: () => void;
}

interface Photo {
  id: string;
  file: File;
  url: string;
}

const FIELD_ORDER = ['images', 'title', 'price', 'location', 'description', 'category', 'condition'] as const;

const FIELD_ELEMENT_IDS: Record<string, string> = {
  images: 'listing-photos-zone',
  title: 'listing-title',
  price: 'listing-price',
  location: 'listing-location',
  description: 'listing-description',
};

let photoSequence = 0;

function focusFirstError(errors: Record<string, string>): void {
  const firstKey = FIELD_ORDER.find((key) => errors[key]);
  if (!firstKey) return;
  const id = FIELD_ELEMENT_IDS[firstKey];
  if (!id) return;
  window.requestAnimationFrame(() => {
    const element = document.getElementById(id);
    if (!element) return;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

export function SellView({ user, authReady, reducedMotion, onOpenAuth, onCreated, onAuthExpired }: SellViewProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CategoryId>('furniture');
  const [condition, setCondition] = useState<ConditionId>('good');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const aliveRef = useRef(true);
  const photosRef = useRef(photos);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      for (const photo of photosRef.current) URL.revokeObjectURL(photo.url);
    };
  }, []);

  const clearField = useCallback((key: string) => {
    setFields((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (key === 'images') setPhotoError(null);
  }, []);

  const addFiles = useCallback(
    (fileList: FileList | File[] | null) => {
      if (!fileList) return;
      const incoming = Array.from(fileList);
      if (incoming.length === 0) return;

      const next = [...photos];
      const messages: string[] = [];
      let warnedLimit = false;

      for (const file of incoming) {
        if (next.length >= LISTING_LIMITS.imagesMax) {
          if (!warnedLimit) {
            messages.push(`You can upload up to ${LISTING_LIMITS.imagesMax} photos.`);
            warnedLimit = true;
          }
          continue;
        }
        if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
          messages.push(`“${file.name}” isn’t a JPG, PNG, WEBP or GIF.`);
          continue;
        }
        if (file.size > LISTING_LIMITS.imageMaxBytes) {
          messages.push(`“${file.name}” is larger than 5 MB.`);
          continue;
        }
        if (file.size === 0) {
          messages.push(`“${file.name}” looks empty.`);
          continue;
        }
        photoSequence += 1;
        next.push({ id: `photo-${Date.now()}-${photoSequence}`, file, url: URL.createObjectURL(file) });
      }

      if (next.length !== photos.length) {
        setPhotos(next);
        clearField('images');
      }
      setPhotoError(messages.length > 0 ? messages.slice(0, 2).join(' ') : null);
    },
    [clearField, photos],
  );

  const openPicker = () => {
    if (busy) return;
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    addFiles(event.target.files);
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (busy) return;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLButtonElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (nextTarget && event.currentTarget.contains(nextTarget)) return;
    setDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLButtonElement>) => {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    addFiles(event.dataTransfer?.files ?? null);
  };

  const removePhoto = (id: string) => {
    if (busy) return;
    const target = photos.find((photo) => photo.id === id);
    if (target) URL.revokeObjectURL(target.url);
    setPhotos((prev) => prev.filter((photo) => photo.id !== id));
  };

  const makeCover = (id: string) => {
    if (busy) return;
    setPhotos((prev) => {
      const index = prev.findIndex((photo) => photo.id === id);
      if (index <= 0) return prev;
      const next = [...prev];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return next;
    });
  };

  const previewCategory = getCategory(category);
  const previewCondition = getCondition(condition);
  const priceCents = priceToCents(price);

  const previewData = useMemo<StallData>(
    () => ({
      title: title.trim() || 'Your find',
      priceCents: priceCents ?? 0,
      accent: previewCategory.accent,
      image: photos[0]?.url ?? null,
      conditionLabel: previewCondition.label,
      memento: previewCategory.memento,
    }),
    [photos, previewCategory, previewCondition, priceCents, title],
  );

  const validate = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    const trimmedTitle = title.trim();
    if (trimmedTitle.length < LISTING_LIMITS.titleMin) {
      errors.title = `Give your listing a title (at least ${LISTING_LIMITS.titleMin} characters).`;
    } else if (trimmedTitle.length > LISTING_LIMITS.titleMax) {
      errors.title = `Keep the title under ${LISTING_LIMITS.titleMax} characters.`;
    }

    const cents = priceToCents(price);
    if (!price.trim()) {
      errors.price = 'Set a price for your find.';
    } else if (cents === null) {
      errors.price = 'Enter a price like 45 or 45.50.';
    } else if (cents < LISTING_LIMITS.priceMinCents) {
      errors.price = 'The minimum price is $1.00.';
    } else if (cents > LISTING_LIMITS.priceMaxCents) {
      errors.price = 'The maximum price is $50,000.00.';
    }

    const trimmedLocation = location.trim();
    if (trimmedLocation.length < LISTING_LIMITS.locationMin) {
      errors.location = 'Where is the item located?';
    } else if (trimmedLocation.length > LISTING_LIMITS.locationMax) {
      errors.location = `Keep the location under ${LISTING_LIMITS.locationMax} characters.`;
    }

    const trimmedDescription = description.trim();
    if (trimmedDescription.length < LISTING_LIMITS.descriptionMin) {
      errors.description = `Tell buyers a little more — at least ${LISTING_LIMITS.descriptionMin} characters.`;
    } else if (trimmedDescription.length > LISTING_LIMITS.descriptionMax) {
      errors.description = `Keep the description under ${LISTING_LIMITS.descriptionMax} characters.`;
    }

    if (photos.length < LISTING_LIMITS.imagesMin) {
      errors.images = 'Add at least one photo of your item.';
    }

    return errors;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;

    setFormError(null);
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFields(errors);
      focusFirstError(errors);
      return;
    }

    const cents = priceToCents(price);
    if (cents === null) return;

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('location', location.trim());
    formData.append('category', category);
    formData.append('condition', condition);
    formData.append('priceCents', String(cents));
    for (const photo of photos) formData.append('images', photo.file, photo.file.name);

    setBusy(true);
    setFields({});
    try {
      const { listing } = await api.createListing(formData);
      if (!aliveRef.current) return;
      onCreated(listing);
    } catch (error) {
      if (!aliveRef.current) return;
      if (error instanceof ApiError) {
        if (error.status === 401) {
          setBusy(false);
          onAuthExpired();
          return;
        }
        if (error.fields && Object.keys(error.fields).length > 0) {
          setFields(error.fields);
          focusFirstError(error.fields);
        } else {
          setFormError(error.message);
        }
      } else {
        setFormError('Something went wrong while listing your find. Please try again.');
      }
      setBusy(false);
    }
  };

  const photoMessage = fields.images ?? photoError;
  const descriptionLength = description.trim().length;

  return (
    <>
      <section className="page-head sell-head">
        <div className="container">
          <p className="eyebrow">Sell a find</p>
          <h1 className="page-title">
            Give something a <em>second spin.</em>
          </h1>
          <p className="page-lead">
            Snap a photo, tell its story and set your price. Your find goes straight onto the 3D ring — and you can
            watch it take a bow in the live preview while you write.
          </p>
        </div>
      </section>

      {!authReady ? (
        <section className="section sell-gate-section">
          <div className="container">
            <div className="gate-card gate-card-loading" role="status">
              <LoaderCircle size={26} className="spin" aria-hidden="true" />
              <p>Checking your session…</p>
            </div>
          </div>
        </section>
      ) : !user ? (
        <section className="section sell-gate-section">
          <div className="container">
            <div className="gate-card">
              <span className="gate-medallion" aria-hidden="true">
                <Tag size={30} />
              </span>
              <p className="eyebrow">Your stall awaits</p>
              <h2 className="gate-title">Turn a good thing into someone else&rsquo;s new favourite.</h2>
              <p className="gate-text">
                Sign in to list your find. It takes about a minute: add a photo or two, pick a category, describe it
                honestly and name your price. You keep every penny — this market takes no cut.
              </p>
              <div className="gate-actions">
                <button type="button" className="btn btn-primary btn-lg" onClick={() => onOpenAuth('signin', 'sell')}>
                  <LogIn size={18} aria-hidden="true" />
                  Sign in to sell
                </button>
                <button type="button" className="btn btn-outline btn-lg" onClick={() => onOpenAuth('signup', 'sell')}>
                  <UserPlus size={18} aria-hidden="true" />
                  Create an account
                </button>
              </div>
              <ul className="gate-perks">
                <li>
                  <Sparkles size={15} aria-hidden="true" />
                  Free to list
                </li>
                <li>
                  <Store size={15} aria-hidden="true" />
                  Your own 3D stall
                </li>
                <li>
                  <Tag size={15} aria-hidden="true" />
                  You set the price
                </li>
              </ul>
            </div>
          </div>
        </section>
      ) : (
        <section className="section sell-section">
          <div className="container sell-layout">
            <form className="sell-form" onSubmit={handleSubmit} noValidate aria-label="List a find">
              <div className="form-section">
                <div className="form-section-head">
                  <div className="form-section-title">
                    <span className="step-bubble" aria-hidden="true">
                      1
                    </span>
                    <h2>Photos</h2>
                  </div>
                  <p className="form-hint">Up to {LISTING_LIMITS.imagesMax} · the first one is your cover</p>
                </div>

                <input
                  ref={fileInputRef}
                  id="listing-photos"
                  className="visually-hidden"
                  type="file"
                  accept={ALLOWED_IMAGE_TYPES.join(',')}
                  multiple
                  tabIndex={-1}
                  onChange={handleFileChange}
                />

                <button
                  type="button"
                  id="listing-photos-zone"
                  className={`dropzone${dragging ? ' is-dragging' : ''}${photoMessage ? ' has-error' : ''}`}
                  onClick={openPicker}
                  onDragEnter={handleDragOver}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  aria-invalid={photoMessage ? true : undefined}
                  aria-describedby={photoMessage ? 'listing-photos-error' : 'listing-photos-hint'}
                  disabled={busy}
                >
                  <span className="dropzone-icon" aria-hidden="true">
                    <ImagePlus size={24} />
                  </span>
                  <span className="dropzone-text">
                    <strong>{dragging ? 'Drop your photos right here' : 'Drag photos here, or click to browse'}</strong>
                    <small id="listing-photos-hint">JPG, PNG, WEBP or GIF · up to 5 MB each · {photos.length}/{LISTING_LIMITS.imagesMax} added</small>
                  </span>
                  <span className="dropzone-action" aria-hidden="true">
                    <Plus size={15} />
                    Add photos
                  </span>
                </button>

                {photoMessage && (
                  <p className="field-error" id="listing-photos-error" role="alert">
                    <AlertCircle size={14} aria-hidden="true" />
                    {photoMessage}
                  </p>
                )}

                {photos.length > 0 && (
                  <ul className="photo-grid" aria-label="Added photos">
                    {photos.map((photo, index) => (
                      <li key={photo.id} className={`photo-tile${index === 0 ? ' is-cover' : ''}`}>
                        {index === 0 ? (
                          <div className="photo-cover-button">
                            <img src={photo.url} alt={`Cover photo: ${photo.file.name}`} />
                            <span className="photo-cover-badge">Cover</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="photo-cover-button"
                            onClick={() => makeCover(photo.id)}
                            aria-label={`Make ${photo.file.name} the cover photo`}
                            title="Make cover photo"
                          >
                            <img src={photo.url} alt={photo.file.name} />
                            <span className="photo-make-cover">Make cover</span>
                          </button>
                        )}
                        <button
                          type="button"
                          className="photo-remove"
                          onClick={() => removePhoto(photo.id)}
                          aria-label={`Remove ${photo.file.name}`}
                          disabled={busy}
                        >
                          <X size={14} aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="form-section">
                <div className="form-section-head">
                  <div className="form-section-title">
                    <span className="step-bubble" aria-hidden="true">
                      2
                    </span>
                    <h2>The details</h2>
                  </div>
                  <p className="form-hint">Honest descriptions sell faster</p>
                </div>

                <div className="field">
                  <div className="field-label-row">
                    <label className="field-label" htmlFor="listing-title">
                      Title
                    </label>
                    <span className={`field-counter${title.length >= LISTING_LIMITS.titleMax ? ' is-near' : ''}`}>
                      {title.length}/{LISTING_LIMITS.titleMax}
                    </span>
                  </div>
                  <div className={`input-wrap${fields.title ? ' has-error' : ''}`}>
                    <input
                      id="listing-title"
                      name="title"
                      type="text"
                      placeholder="e.g. 1970s teak lounge chair"
                      value={title}
                      onChange={(event) => {
                        setTitle(event.target.value);
                        clearField('title');
                      }}
                      maxLength={LISTING_LIMITS.titleMax}
                      autoComplete="off"
                      aria-invalid={fields.title ? true : undefined}
                      aria-describedby={fields.title ? 'listing-title-error' : undefined}
                      disabled={busy}
                    />
                  </div>
                  {fields.title && (
                    <p className="field-error" id="listing-title-error" role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      {fields.title}
                    </p>
                  )}
                </div>

                <div className="field">
                  <span className="field-label" id="listing-category-label">
                    Category
                  </span>
                  <div className="category-grid" role="radiogroup" aria-labelledby="listing-category-label">
                    {CATEGORIES.map((entry) => (
                      <label
                        key={entry.id}
                        className={`category-option${category === entry.id ? ' is-active' : ''}`}
                        style={{ ['--opt-accent' as string]: entry.accent }}
                      >
                        <input
                          type="radio"
                          name="category"
                          value={entry.id}
                          className="visually-hidden"
                          checked={category === entry.id}
                          onChange={() => {
                            setCategory(entry.id);
                            clearField('category');
                          }}
                          disabled={busy}
                        />
                        <span className="chip-dot" aria-hidden="true" />
                        <span className="category-option-text">
                          <strong>{entry.label}</strong>
                          <small>{entry.blurb}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  {fields.category && (
                    <p className="field-error" role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      {fields.category}
                    </p>
                  )}
                </div>

                <div className="field">
                  <span className="field-label" id="listing-condition-label">
                    Condition
                  </span>
                  <div className="condition-grid" role="radiogroup" aria-labelledby="listing-condition-label">
                    {CONDITIONS.map((entry) => (
                      <label
                        key={entry.id}
                        className={`condition-option${condition === entry.id ? ' is-active' : ''}`}
                      >
                        <input
                          type="radio"
                          name="condition"
                          value={entry.id}
                          className="visually-hidden"
                          checked={condition === entry.id}
                          onChange={() => {
                            setCondition(entry.id);
                            clearField('condition');
                          }}
                          disabled={busy}
                        />
                        <span className="radio-mark" aria-hidden="true" />
                        <span className="condition-option-text">
                          <strong>{entry.label}</strong>
                          <small>{entry.hint}</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  {fields.condition && (
                    <p className="field-error" role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      {fields.condition}
                    </p>
                  )}
                </div>

                <div className="field-row">
                  <div className="field">
                    <div className="field-label-row">
                      <label className="field-label" htmlFor="listing-price">
                        Price
                      </label>
                      <span className="field-counter">USD · $1–$50,000</span>
                    </div>
                    <div className={`input-wrap input-wrap-price${fields.price ? ' has-error' : ''}`}>
                      <span className="input-prefix" aria-hidden="true">
                        $
                      </span>
                      <input
                        id="listing-price"
                        name="price"
                        type="text"
                        inputMode="decimal"
                        placeholder="0"
                        value={price}
                        onChange={(event) => {
                          setPrice(sanitizePriceInput(event.target.value).slice(0, 8));
                          clearField('price');
                        }}
                        autoComplete="off"
                        aria-invalid={fields.price ? true : undefined}
                        aria-describedby={fields.price ? 'listing-price-error' : 'listing-price-hint'}
                        disabled={busy}
                      />
                    </div>
                    {fields.price ? (
                      <p className="field-error" id="listing-price-error" role="alert">
                        <AlertCircle size={14} aria-hidden="true" />
                        {fields.price}
                      </p>
                    ) : (
                      <p className="field-hint" id="listing-price-hint">
                        {priceCents !== null && priceCents > 0
                          ? `Buyers will see ${formatPrice(priceCents)}.`
                          : 'Whole dollars or cents — you choose.'}
                      </p>
                    )}
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor="listing-location">
                      Pickup location
                    </label>
                    <div className={`input-wrap${fields.location ? ' has-error' : ''}`}>
                      <MapPin size={17} aria-hidden="true" />
                      <input
                        id="listing-location"
                        name="location"
                        type="text"
                        placeholder="e.g. Brooklyn, NY"
                        value={location}
                        onChange={(event) => {
                          setLocation(event.target.value);
                          clearField('location');
                        }}
                        maxLength={LISTING_LIMITS.locationMax}
                        autoComplete="address-level2"
                        aria-invalid={fields.location ? true : undefined}
                        aria-describedby={fields.location ? 'listing-location-error' : undefined}
                        disabled={busy}
                      />
                    </div>
                    {fields.location && (
                      <p className="field-error" id="listing-location-error" role="alert">
                        <AlertCircle size={14} aria-hidden="true" />
                        {fields.location}
                      </p>
                    )}
                  </div>
                </div>

                <div className="field">
                  <div className="field-label-row">
                    <label className="field-label" htmlFor="listing-description">
                      Description
                    </label>
                    <span
                      className={`field-counter${
                        descriptionLength > LISTING_LIMITS.descriptionMax ? ' is-over' : ''
                      }`}
                    >
                      {descriptionLength}/{LISTING_LIMITS.descriptionMax}
                    </span>
                  </div>
                  <div className={`input-wrap input-wrap-textarea${fields.description ? ' has-error' : ''}`}>
                    <textarea
                      id="listing-description"
                      name="description"
                      rows={5}
                      placeholder="What is it, where did it come from, and what’s its story? Mention any marks or quirks so the next owner knows exactly what they’re getting."
                      value={description}
                      onChange={(event) => {
                        setDescription(event.target.value);
                        clearField('description');
                      }}
                      maxLength={LISTING_LIMITS.descriptionMax}
                      aria-invalid={fields.description ? true : undefined}
                      aria-describedby={fields.description ? 'listing-description-error' : 'listing-description-hint'}
                      disabled={busy}
                    />
                  </div>
                  {fields.description ? (
                    <p className="field-error" id="listing-description-error" role="alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      {fields.description}
                    </p>
                  ) : (
                    <p className="field-hint" id="listing-description-hint">
                      At least {LISTING_LIMITS.descriptionMin} characters
                      {descriptionLength > 0 && descriptionLength < LISTING_LIMITS.descriptionMin
                        ? ` · ${LISTING_LIMITS.descriptionMin - descriptionLength} to go`
                        : ''}
                      .
                    </p>
                  )}
                </div>
              </div>

              <div className="sell-submit">
                {formError && (
                  <p className="form-error" role="alert">
                    <AlertCircle size={16} aria-hidden="true" />
                    {formError}
                  </p>
                )}
                <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
                  {busy ? (
                    <>
                      <LoaderCircle size={18} className="spin" aria-hidden="true" />
                      Putting it on the ring…
                    </>
                  ) : (
                    <>
                      Put it on the ring
                      <ArrowUpRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
                <p className="sell-submit-note">
                  By listing, you confirm this is a genuine second-hand item you own. You can mark it sold or remove
                  it any time from My stall.
                </p>
              </div>
            </form>

            <aside className="sell-preview" aria-label="Live stall preview">
              <div className="sell-preview-card">
                <div className="sell-preview-top">
                  <span className="sell-preview-live">
                    <span className="live-dot" aria-hidden="true" />
                    Live preview
                  </span>
                  <span className="sell-preview-top-note">Updates as you type</span>
                </div>

                <SellPreview data={previewData} reducedMotion={reducedMotion} />

                <div className="sell-preview-meta">
                  <div className="sell-preview-chips">
                    <span className="soft-chip" style={{ background: previewCategory.soft }}>
                      <span className="chip-dot" style={{ background: previewCategory.accent }} aria-hidden="true" />
                      {previewCategory.label}
                    </span>
                    <span className="soft-chip soft-chip-plain">{previewCondition.label}</span>
                  </div>
                  <span className="sell-preview-price">
                    {priceCents !== null && priceCents > 0 ? formatPrice(priceCents) : 'Your price'}
                  </span>
                </div>
              </div>

              <ul className="sell-preview-notes">
                <li>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>Your find lands at the front of the 3D ring the moment you list it.</span>
                </li>
                <li>
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>Checkout is simulated in this demo — no real payment details are ever collected.</span>
                </li>
              </ul>
            </aside>
          </div>
        </section>
      )}
    </>
  );
}
