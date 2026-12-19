import { Icon } from './Icon';
import { parseBackup } from './backup';
import { saveBackupFile } from './backup-file';
import { matchesGarment, matchesOutfit } from './search';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  canonicalIds,
  duplicateCheck,
  meetingKey,
  recommend,
  recentFour,
} from './domain';
import {
  clearAll,
  deleteGarment,
  deleteOutfit,
  exportMetadata,
  exportBackup,
  restoreBackup,
  getGarments,
  getOutfits,
  saveGarment,
  saveOutfit,
} from './db';
import { compressPhoto as photo } from './image';
import type { Category, Color, Garment, Outfit, Season } from './types';
const categories: Record<Category, string> = {
  TOP: '상의',
  BOTTOM: '하의',
  DRESS: '원피스',
  OUTER: '아우터',
  SHOES: '신발',
  ACCESSORY: '액세서리',
};
const colors: Record<Color, string> = {
  BLACK: '검정',
  WHITE: '흰색',
  GRAY: '회색',
  BEIGE: '베이지',
  BROWN: '갈색',
  NAVY: '네이비',
  BLUE: '파랑',
  GREEN: '초록',
  RED: '빨강',
  PINK: '분홍',
  PURPLE: '보라',
  YELLOW: '노랑',
  ORANGE: '주황',
  MULTI: '다색',
};
const seasons: Record<Season, string> = {
  SPRING: '봄',
  SUMMER: '여름',
  AUTUMN: '가을',
  WINTER: '겨울',
  ALL: '사계절',
};
const id = () => crypto.randomUUID();
const today = () => new Date().toLocaleDateString('en-CA');
type DuplicateWarning = Exclude<
  ReturnType<typeof duplicateCheck>,
  { kind: 'none' }
>;
const duplicateTitle = (kind: DuplicateWarning['kind']) =>
  kind === 'exact'
    ? '이 수업에서 이전과 완전히 같은 조합이에요.'
    : kind === 'core'
      ? '신발/액세서리는 달라도 핵심 옷 조합이 같아요.'
      : '다른 일정에서 입었던 조합이에요.';
export default function App() {
  const [tab, setTab] = useState<
    'closet' | 'records' | 'recommend' | 'settings'
  >('closet');
  const [garments, setGarments] = useState<Garment[]>([]);
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [modal, setModal] = useState<'garment' | 'outfit' | null>(null);
  const [editing, setEditing] = useState<Garment | null>(null);
  const [editingOutfit, setEditingOutfit] = useState<Outfit | null>(null);
  const [notice, setNotice] = useState('');
  const [storageError, setStorageError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    setNotice('');
    document.documentElement.scrollTop = 0;
  }, [tab]);
  const reload = async () => {
    try {
      const [nextGarments, nextOutfits] = await Promise.all([
        getGarments(),
        getOutfits(),
      ]);
      setReady(true);
      setGarments(nextGarments);
      setOutfits(nextOutfits);
      setStorageError('');
    } catch {
      setStorageError(
        '저장한 기록을 불러오지 못했어. 브라우저 저장 공간을 확인하고 다시 시도해줘.',
      );
    }
  };
  useEffect(() => {
    void reload();
  }, []);
  return (
    <div className="app">
      <header>
        <div className="bar">
          <strong className="brand">
            <img
              alt=""
              width="38"
              height="38"
              src={import.meta.env.BASE_URL + 'icon.svg'}
            />
            안겹쳐
          </strong>
          <nav aria-label="주 메뉴">
            {(
              [
                ['recommend', '다음 만남'],
                ['records', '기록'],
                ['closet', '옷장'],
              ] as const
            ).map(([k, v]) => (
              <button
                key={k}
                aria-current={tab === k ? 'page' : undefined}
                onClick={() => setTab(k)}
              >
                <Icon name={k} />
                {v}
              </button>
            ))}
          </nav>
          <button
            className="gear"
            aria-current={tab === 'settings' ? 'page' : undefined}
            onClick={() => setTab('settings')}
          >
            <Icon name="settings" />
            <span>설정</span>
          </button>
        </div>
      </header>
      <main>
        <datalist id="meetings">
          {[...new Set(outfits.map((o) => o.contextName))].map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {storageError && (
          <section className="panel error" role="alert">
            <p>{storageError}</p>
            <button onClick={() => void reload()}>다시 불러오기</button>
          </section>
        )}
        {!ready && !storageError && <p role="status">옷장을 불러오는 중…</p>}
        {ready && tab === 'closet' && (
          <Closet
            garments={garments}
            outfits={outfits}
            onAdd={() => {
              setEditing(null);
              setModal('garment');
            }}
            onEdit={(g) => {
              setEditing(g);
              setModal('garment');
            }}
            onChanged={reload}
          />
        )}{' '}
        {tab === 'records' && (
          <Records
            outfits={outfits}
            onAdd={() => {
              setEditingOutfit(null);
              setModal('outfit');
            }}
            onEdit={(outfit) => {
              setEditingOutfit(outfit);
              setModal('outfit');
            }}
            onChanged={reload}
          />
        )}{' '}
        {tab === 'recommend' && (
          <Recommendations
            garments={garments}
            outfits={outfits}
            onChanged={reload}
            onGoCloset={() => setTab('closet')}
            onCreateOutfit={() => {
              setEditingOutfit(null);
              setModal('outfit');
            }}
          />
        )}{' '}
        {tab === 'settings' && (
          <Settings
            counts={[
              garments.filter((g) => !g.deletedAt).length,
              outfits.length,
            ]}
            onCleared={async () => {
              await reload();
              setTab('closet');
            }}
          />
        )}
        <footer>
          <Icon name="lock" />
          <span className="privacy">
            사진과 기록은 이 기기·이 브라우저에만 로컬 저장되며 외부로 전송하지
            않아 · 브라우저 데이터를 지우면 사라질 수 있어
          </span>
        </footer>
      </main>
      {modal === 'garment' && (
        <GarmentForm
          initial={editing}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            setNotice('옷장에 저장했어');
            await reload();
          }}
        />
      )}
      {modal === 'outfit' && (
        <OutfitForm
          initial={editingOutfit ?? undefined}
          garments={garments.filter(
            (g) =>
              (g.status === 'ACTIVE' && !g.deletedAt) ||
              Boolean(editingOutfit?.garmentIds.includes(g.id)),
          )}
          outfits={outfits}
          onClose={() => setModal(null)}
          onSaved={async () => {
            setModal(null);
            setNotice('착장을 기록했어');
            await reload();
          }}
        />
      )}
      <div className="live" aria-live="polite">
        {notice}
      </div>
    </div>
  );
}
function Closet({
  garments,
  outfits,
  onAdd,
  onEdit,
  onChanged,
}: {
  garments: Garment[];
  outfits: Outfit[];
  onAdd: () => void;
  onEdit: (g: Garment) => void;
  onChanged: () => Promise<void>;
}) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'ALL'>('ALL');
  const [color, setColor] = useState<Color | 'ALL'>('ALL');
  const [season, setSeason] = useState<Season | 'ANY'>('ANY');
  const [status, setStatus] = useState<Garment['status'] | 'ALL'>('ALL');
  const [actionError, setActionError] = useState('');
  const visible = garments.filter((g) => !g.deletedAt);
  const filtered = visible
    .slice()
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter(
      (g) =>
        (cat === 'ALL' || g.category === cat) &&
        matchesGarment(g, q) &&
        (color === 'ALL' || g.color === color) &&
        (season === 'ANY' ||
          g.seasons.includes(season) ||
          g.seasons.includes('ALL')) &&
        (status === 'ALL' || g.status === status),
    );
  const last = (gid: string) =>
    outfits
      .filter((o) => o.status === 'CONFIRMED' && o.garmentIds.includes(gid))
      .sort((a, b) => b.localDate.localeCompare(a.localDate))[0]?.localDate;
  async function change(action: () => Promise<unknown>) {
    try {
      await action();
      await onChanged();
      setActionError('');
    } catch {
      setActionError('옷장 변경을 저장하지 못했어. 잠시 후 다시 시도해줘.');
    }
  }
  return (
    <>
      <div className="title-row">
        <div>
          <h1 aria-label="내 옷장">
            내 옷장 <span className="count">{visible.length}</span>
          </h1>
        </div>
        <button className="primary compact" onClick={onAdd}>
          <Icon name="plus" />새 옷 등록
        </button>
      </div>
      {actionError && (
        <p className="error" role="alert">
          {actionError}
        </p>
      )}
      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <input
            aria-label="옷 이름 검색"
            type="search"
            value={q}
            placeholder="옷 이름, 색상, 계절, 메모 검색"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="search-filters">
          <label>
            <select
              aria-label="색상"
              value={color}
              onChange={(e) => setColor(e.target.value as Color | 'ALL')}
            >
              <option value="ALL">전체 색상</option>
              {Object.entries(colors).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select
              aria-label="계절"
              value={season}
              onChange={(e) => setSeason(e.target.value as Season | 'ANY')}
            >
              <option value="ANY">전체 계절</option>
              {Object.entries(seasons).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            <select
              aria-label="옷 상태"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as Garment['status'] | 'ALL')
              }
            >
              <option value="ALL">전체 상태</option>
              <option value="ACTIVE">활성</option>
              <option value="ARCHIVED">보관</option>
            </select>
          </label>
        </div>
      </div>
      <div className="categories">
        <div className="chips">
          <button aria-pressed={cat === 'ALL'} onClick={() => setCat('ALL')}>
            <Icon name="ALL" />
            전체
          </button>
          {Object.entries(categories).map(([k, v]) => (
            <button
              aria-pressed={cat === k}
              key={k}
              onClick={() => setCat(k as Category)}
            >
              <Icon name={k as Category} />
              {v}
            </button>
          ))}
        </div>
        <button
          className="reset"
          aria-label="검색 초기화"
          title="검색 초기화"
          onClick={() => {
            setQ('');
            setCat('ALL');
            setColor('ALL');
            setSeason('ANY');
            setStatus('ALL');
          }}
        >
          <Icon name="reset" />
        </button>
      </div>
      {(cat !== 'ALL' ||
        q ||
        season !== 'ANY' ||
        color !== 'ALL' ||
        status !== 'ALL') && (
        <p role="status">
          {filtered.length}개 / 전체 {visible.length}개
        </p>
      )}
      {visible.length === 0 ? (
        <Empty
          title="아직 등록한 옷이 없어"
          text="자주 입는 옷을 사진으로 남겨봐. 다음 만남에 입을 코디를 추천해 줄게."
          action="옷 등록"
          onAction={onAdd}
        />
      ) : filtered.length === 0 ? (
        <Empty title="맞는 옷이 없어" text="검색어나 카테고리를 바꿔봐." />
      ) : (
        <div className="grid">
          {filtered.map((g) => (
            <article className="card" key={g.id}>
              {g.photoDataUrl ? (
                <img
                  loading="lazy"
                  src={g.photoDataUrl}
                  alt={`${g.name} 사진`}
                />
              ) : (
                <div className="placeholder" aria-label="사진 없음">
                  {categories[g.category]}
                </div>
              )}
              <div className="card-body">
                <div className="badge-row">
                  <span className="badge">{categories[g.category]}</span>
                  {g.status === 'ARCHIVED' && (
                    <span className="badge muted">보관</span>
                  )}
                </div>
                <h2>{g.name}</h2>
                <p>
                  {colors[g.color]} · 마지막 착용 {last(g.id) ?? '기록 없음'}
                </p>
                <div className="actions">
                  <button onClick={() => onEdit(g)}>수정</button>
                  <button
                    onClick={() =>
                      void change(() =>
                        saveGarment({
                          ...g,
                          status: g.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
                          updatedAt: new Date().toISOString(),
                        }),
                      )
                    }
                  >
                    {g.status === 'ACTIVE' ? '보관' : '활성화'}
                  </button>
                  <button
                    className="danger"
                    onClick={() => {
                      if (
                        confirm('이 옷을 삭제할까? 과거 기록에는 이름이 남아.')
                      )
                        void change(() => deleteGarment(g.id));
                    }}
                  >
                    삭제
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
function GarmentForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Garment | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState<Category>(
    initial?.category ?? 'TOP',
  );
  const [color, setColor] = useState<Color>(initial?.color ?? 'BLACK');
  const [selectedSeasons, setSelectedSeasons] = useState<Season[]>(
    initial?.seasons.length ? initial.seasons : ['ALL'],
  );
  const [note, setNote] = useState(initial?.note ?? '');
  const [pic, setPic] = useState(initial?.photoDataUrl);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const photoLock = useRef(false);
  const saveLock = useRef(false);
  const autoName = useRef(false);
  const categoryRef = useRef(category);
  const colorRef = useRef(color);
  const [composing, setComposing] = useState(false);
  async function file(e: ChangeEvent<HTMLInputElement>) {
    if (!e.target.files?.length || photoLock.current) return;
    photoLock.current = true;
    setProcessingPhoto(true);
    try {
      const processed = await photo(e.target.files[0]);
      setPic(processed);
      setName((current) => {
        if (current.trim()) return current;
        autoName.current = true;
        return `${colors[colorRef.current]} ${categories[categoryRef.current]}`;
      });
      setError('');
    } catch (x) {
      setError((x as Error).message);
    } finally {
      photoLock.current = false;
      setProcessingPhoto(false);
    }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (
      composing ||
      saving ||
      saveLock.current ||
      photoLock.current ||
      processingPhoto
    )
      return;
    if (!name.trim()) {
      setError('옷 이름을 적어줘.');
      return;
    }
    if (!pic) {
      setError('옷 사진을 촬영하거나 앨범에서 선택해줘.');
      return;
    }
    if (!selectedSeasons.length) {
      setError('계절을 1개 이상 골라줘.');
      return;
    }
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      await saveGarment({
        id: initial?.id ?? id(),
        name: name.trim(),
        category,
        color,
        seasons: selectedSeasons,
        note: note.trim(),
        status: initial?.status ?? 'ACTIVE',
        mainMediaId: null,
        photoDataUrl: pic,
        createdAt: initial?.createdAt ?? now,
        updatedAt: now,
      });
      await onSaved();
    } catch {
      setError('저장하지 못했어. 입력한 내용은 그대로 둘게. 다시 시도해줘.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="garment-title"
    >
      <form className="sheet" onSubmit={submit}>
        <div className="title-row">
          <h1 id="garment-title">{initial ? '옷 수정' : '옷 등록'}</h1>
          <button type="button" onClick={onClose}>
            닫기
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <fieldset className="uploads">
          <legend>옷 사진</legend>
          <label>
            <Icon name="camera" />
            카메라로 촬영
            <input
              aria-label="카메라로 촬영"
              type="file"
              accept="image/*"
              capture="environment"
              disabled={processingPhoto}
              onChange={file}
            />
          </label>
          <label>
            <Icon name="album" />
            앨범에서 선택
            <input
              aria-label="앨범에서 선택"
              type="file"
              accept="image/*"
              disabled={processingPhoto}
              onChange={file}
            />
          </label>
        </fieldset>
        {pic && <img className="preview" src={pic} alt="선택한 옷 미리보기" />}
        <label>
          옷 이름
          <input
            aria-label="옷 이름"
            aria-describedby="garment-name-hint"
            autoFocus
            value={name}
            onCompositionStart={() => setComposing(true)}
            onCompositionEnd={(e) => {
              setComposing(false);
              setName(e.currentTarget.value);
            }}
            onChange={(e) => {
              autoName.current = false;
              setName(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || composing))
                e.preventDefault();
            }}
            maxLength={60}
          />
        </label>
        <small id="garment-name-hint">
          사진을 등록하면 색상·카테고리로 이름을 제안해. 언제든 직접 고칠 수
          있어.
        </small>
        <label>
          카테고리
          <select
            value={category}
            onChange={(e) => {
              const next = e.target.value as Category;
              categoryRef.current = next;
              setCategory(next);
              if (autoName.current)
                setName(`${colors[color]} ${categories[next]}`);
            }}
          >
            {Object.entries(categories).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          주색상
          <select
            value={color}
            onChange={(e) => {
              const next = e.target.value as Color;
              colorRef.current = next;
              setColor(next);
              if (autoName.current)
                setName(`${colors[next]} ${categories[category]}`);
            }}
          >
            {Object.entries(colors).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>계절 (복수 선택)</legend>
          {Object.entries(seasons).map(([k, v]) => {
            const value = k as Season;
            return (
              <label className="check" key={k}>
                <input
                  aria-label={`계절 ${v}`}
                  type="checkbox"
                  checked={selectedSeasons.includes(value)}
                  onChange={() =>
                    setSelectedSeasons((current) => {
                      if (value === 'ALL')
                        return current.includes('ALL') ? [] : ['ALL'];
                      const withoutAll = current.filter(
                        (item) => item !== 'ALL',
                      );
                      return withoutAll.includes(value)
                        ? withoutAll.filter((item) => item !== value)
                        : [...withoutAll, value];
                    })
                  }
                />
                <span>{v}</span>
              </label>
            );
          })}
        </fieldset>
        <label>
          메모
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
          />
        </label>
        <button className="primary" disabled={saving || processingPhoto}>
          {processingPhoto ? '사진 준비 중…' : saving ? '저장 중…' : '저장'}
        </button>
      </form>
    </div>
  );
}
function OutfitForm({
  garments,
  outfits,
  onClose,
  onSaved,
  seed,
  initial,
}: {
  garments: Garment[];
  outfits: Outfit[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  initial?: Outfit;
  seed?: { date: string; context: string; ids: string[] };
}) {
  const [date, setDate] = useState(initial?.localDate ?? seed?.date ?? today());
  const [context, setContext] = useState(
    initial?.contextName ?? seed?.context ?? '',
  );
  const [selected, setSelected] = useState(
    initial?.garmentIds ?? seed?.ids ?? [],
  );
  const [note, setNote] = useState(initial?.note ?? '');
  const [pic, setPic] = useState<string | undefined>(initial?.fullPhotoDataUrl);
  const [warning, setWarning] = useState<DuplicateWarning>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const saveLock = useRef(false);
  const photoLock = useRef(false);
  const cats = Object.fromEntries(
    garments.map((g) => [g.id, g.category]),
  ) as Record<string, Category>;
  async function file(e: ChangeEvent<HTMLInputElement>) {
    if (!e.target.files?.length || photoLock.current) return;
    photoLock.current = true;
    setProcessingPhoto(true);
    try {
      setPic(await photo(e.target.files[0]));
      setError('');
    } catch (x) {
      setError((x as Error).message);
    } finally {
      photoLock.current = false;
      setProcessingPhoto(false);
    }
  }
  async function persist(
    status: 'DRAFT' | 'CONFIRMED',
    duplicateKind: Outfit['duplicateKind'] = 'none',
  ) {
    if (saveLock.current || photoLock.current || processingPhoto) return;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      const now = new Date().toISOString();
      const gs = selected
        .map((x) => garments.find((g) => g.id === x))
        .filter(Boolean) as Garment[];
      const priorSnapshots = new Map(
        initial?.items.map((item) => [item.garmentId, item]) ?? [],
      );
      const snapshots = selected.map((key) => {
        const previous = priorSnapshots.get(key);
        if (previous) return previous;
        const g = gs.find((item) => item.id === key);
        if (!g) throw Error('옷 정보 없음');
        return {
          garmentId: g.id,
          name: g.name,
          category: g.category,
          color: g.color,
          photoDataUrl: g.photoDataUrl,
        };
      });
      await saveOutfit({
        id: initial?.id ?? id(),
        localDate: date,
        contextName: context.trim(),
        contextKey: meetingKey(context),
        note: note.trim(),
        fullMediaId: null,
        fullPhotoDataUrl: pic,
        items: snapshots,
        garmentIds: canonicalIds(selected),
        combinationKey: canonicalIds(selected).join('|'),
        status,
        duplicateKind,
        ruleVersion: initial?.ruleVersion ?? 1,
        createdAt: initial?.createdAt ?? now,
        updatedAt: now,
      });
      await onSaved();
    } catch {
      setWarning(undefined);
      setError(
        '착장을 저장하지 못했어. 입력한 내용은 그대로 둘게. 다시 시도해줘.',
      );
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }
  function currentDuplicate() {
    return duplicateCheck(
      selected,
      context,
      outfits.filter((outfit) => outfit.id !== initial?.id),
      cats,
    );
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (saving || processingPhoto) return;
    if (!date || !context.trim() || !selected.length) {
      setError('날짜, 만남 이름, 입은 옷을 1개 이상 골라줘.');
      return;
    }
    const check = currentDuplicate();
    if (check.kind !== 'none') {
      setWarning(check);
      return;
    }
    await persist(initial?.status ?? 'CONFIRMED', 'none');
  }
  async function overrideDuplicate() {
    const check = currentDuplicate();
    if (check.kind === 'none') {
      setWarning(undefined);
      await persist(initial?.status ?? 'CONFIRMED', 'none');
      return;
    }
    setWarning(check);
    await persist(initial?.status ?? 'CONFIRMED', check.kind);
  }
  return (
    <div
      className="overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="outfit-title"
    >
      <form className="sheet" onSubmit={submit}>
        <div className="title-row">
          <h1 id="outfit-title">{initial ? '착장 수정' : '착장 기록'}</h1>
          <button type="button" onClick={onClose}>
            닫기
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <label>
          언제 입었어?
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setWarning(undefined);
            }}
          />
        </label>
        <label>
          만남이나 수업 이름
          <input
            list="meetings"
            value={context}
            onChange={(e) => {
              setContext(e.target.value);
              setWarning(undefined);
            }}
            placeholder="예: 목요일 방송댄스"
          />
        </label>
        <label>
          전체 착장 사진 (선택)
          <input
            type="file"
            accept="image/*"
            disabled={processingPhoto || saving}
            onChange={file}
          />
        </label>
        {pic && <img className="preview" src={pic} alt="전체 착장 미리보기" />}
        <fieldset className="items">
          <legend>입은 옷 · {selected.length}개</legend>
          {garments.length === 0 ? (
            <p>먼저 활성 옷을 등록해줘.</p>
          ) : (
            garments.map((g) => {
              const usage = recentFour(outfits, context, date, initial?.id);
              const count = usage.filter((o) =>
                o.garmentIds.includes(g.id),
              ).length;
              const last = outfits
                .filter(
                  (o) =>
                    o.id !== initial?.id &&
                    o.status === 'CONFIRMED' &&
                    !o.deletedAt &&
                    o.garmentIds.includes(g.id),
                )
                .sort(
                  (a, b) =>
                    b.localDate.localeCompare(a.localDate) ||
                    b.createdAt.localeCompare(a.createdAt),
                )[0]?.localDate;
              return (
                <label className="check" key={g.id}>
                  <input
                    aria-label={g.name}
                    type="checkbox"
                    checked={selected.includes(g.id)}
                    onChange={() => {
                      setSelected((s) =>
                        s.includes(g.id)
                          ? s.filter((x) => x !== g.id)
                          : [...s, g.id],
                      );
                      setWarning(undefined);
                    }}
                  />
                  {g.photoDataUrl && (
                    <img alt="" loading="lazy" src={g.photoDataUrl} />
                  )}
                  <span>
                    {g.name}
                    <small>
                      최근 {usage.length}번 중 {count}번 · 마지막{' '}
                      {last ?? '기록 없음'}
                    </small>
                  </span>
                </label>
              );
            })
          )}
        </fieldset>
        <label>
          메모
          <textarea value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button className="primary" disabled={saving || processingPhoto}>
          {saving
            ? '저장 중…'
            : processingPhoto
              ? '사진 준비 중…'
              : initial
                ? '수정 저장'
                : '중복 확인하고 저장'}
        </button>
        {warning && (
          <div
            ref={(node) => node?.focus()}
            tabIndex={-1}
            className="warning"
            role="alertdialog"
            aria-labelledby="duplicate-warning-title"
          >
            <h2 id="duplicate-warning-title">{duplicateTitle(warning.kind)}</h2>
            <p>
              {warning.match.localDate} · {warning.match.contextName}. 그래도
              저장할 수 있어.
            </p>
            {warning.matches.length > 1 && (
              <details>
                <summary>이전 기록 {warning.matches.length - 1}개</summary>
                {warning.matches.slice(1).map((match) => (
                  <p key={match.id}>
                    {match.localDate} · {match.contextName}
                  </p>
                ))}
              </details>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => setWarning(undefined)}
            >
              다른 옷 고르기
            </button>
            <button
              className="danger"
              type="button"
              disabled={saving || processingPhoto}
              onClick={() => void overrideDuplicate()}
            >
              그대로 저장
            </button>
          </div>
        )}
        {seed && (
          <button
            type="button"
            disabled={saving || processingPhoto}
            onClick={() => void persist('DRAFT')}
          >
            착장 초안 저장
          </button>
        )}
      </form>
    </div>
  );
}
function Records({
  outfits,
  onAdd,
  onEdit,
  onChanged,
}: {
  outfits: Outfit[];
  onAdd: () => void;
  onEdit: (outfit: Outfit) => void;
  onChanged: () => Promise<void>;
}) {
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [confirmWarning, setConfirmWarning] = useState<{
    outfit: Outfit;
    warning: DuplicateWarning;
  }>();
  const labels: Record<NonNullable<Outfit['duplicateKind']>, string> = {
    none: '중복 없음',
    exact: '완전 동일 경고',
    core: '핵심 동일 주의',
    other: '다른 일정 중복 안내',
  };
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [recordStatus, setRecordStatus] = useState<Outfit['status'] | 'ALL'>(
    'ALL',
  );
  const visible = outfits.filter(
    (outfit) =>
      !outfit.deletedAt &&
      matchesOutfit(outfit, query) &&
      (!from || outfit.localDate >= from) &&
      (!to || outfit.localDate <= to) &&
      (recordStatus === 'ALL' || outfit.status === recordStatus),
  );
  async function act(action: () => Promise<unknown>, message: string) {
    try {
      await action();
      await onChanged();
      setError('');
    } catch {
      setError(message);
    }
  }
  async function remove(id: string) {
    await act(
      () => deleteOutfit(id),
      '기록을 삭제하지 못했어. 잠시 후 다시 시도해줘.',
    );
  }
  async function persistConfirmation(
    outfit: Outfit,
    duplicateKind: Outfit['duplicateKind'],
  ) {
    const updatedAt = new Date().toISOString();
    await act(
      () =>
        saveOutfit({
          ...outfit,
          status: 'CONFIRMED',
          duplicateKind,
          updatedAt,
        }),
      '초안을 착용 완료로 바꾸지 못했어. 잠시 후 다시 시도해줘.',
    );
  }
  async function confirmDraft(outfit: Outfit) {
    const cats = Object.fromEntries(
      outfit.items.map((item) => [item.garmentId, item.category]),
    ) as Record<string, Category>;
    const check = duplicateCheck(
      outfit.garmentIds,
      outfit.contextName,
      outfits.filter((item) => item.id !== outfit.id),
      cats,
    );
    if (check.kind !== 'none') {
      setConfirmWarning({ outfit, warning: check });
      return;
    }
    await persistConfirmation(outfit, 'none');
  }
  async function overrideConfirmation() {
    if (!confirmWarning) return;
    const current = confirmWarning;
    setConfirmWarning(undefined);
    await persistConfirmation(current.outfit, current.warning.kind);
  }
  return (
    <>
      <div className="title-row">
        <div>
          <p className="eyebrow">입은 옷을 기억해</p>
          <h1>착장 기록</h1>
        </div>
        <button className="primary compact" onClick={onAdd}>
          <Icon name="plus" />
          착장 기록
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {outfits.length === 0 ? (
        <Empty
          title="아직 착장 기록이 없어"
          text="오늘 입은 옷부터 남겨봐."
          action="첫 착장 기록"
          onAction={onAdd}
        />
      ) : (
        <>
          <div className="toolbar">
            <label className="search">
              <Icon name="search" />
              <input
                aria-label="만남/수업명 필터"
                type="search"
                value={query}
                placeholder="만남, 옷 이름, 색상, 메모, 날짜 검색"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="search-filters">
              <label>
                시작일
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                종료일
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
              <label>
                기록 상태
                <select
                  aria-label="기록 상태"
                  value={recordStatus}
                  onChange={(e) =>
                    setRecordStatus(e.target.value as Outfit['status'] | 'ALL')
                  }
                >
                  <option value="ALL">전체 기록</option>
                  <option value="CONFIRMED">착용 완료</option>
                  <option value="DRAFT">초안</option>
                </select>
              </label>
            </div>
          </div>
          <div className="title-row">
            <p role="status">{visible.length}개 기록</p>
            <button
              onClick={() => {
                setQuery('');
                setFrom('');
                setTo('');
                setRecordStatus('ALL');
              }}
            >
              필터 초기화
            </button>
          </div>
          {visible.length === 0 ? (
            <Empty
              title="맞는 착장 기록이 없어"
              text="필터를 바꾸거나 새 착장을 기록해봐."
              action="착장 기록"
              onAction={onAdd}
            />
          ) : (
            <div className="timeline">
              {visible.map((o) => (
                <article className="record" key={o.id}>
                  {o.fullPhotoDataUrl ? (
                    <img
                      className="outfit-thumb"
                      src={o.fullPhotoDataUrl}
                      alt={`${o.contextName} 전체 착장`}
                    />
                  ) : (
                    <div className="outfit-thumb outfit-placeholder">
                      <div className="look">
                        {o.items
                          .filter((i) => i.photoDataUrl)
                          .slice(0, 4)
                          .map((i) => (
                            <img
                              key={i.garmentId}
                              alt=""
                              loading="lazy"
                              src={i.photoDataUrl}
                            />
                          ))}
                      </div>
                      전체 착장 사진 없음
                    </div>
                  )}
                  <div className="record-body">
                    <span className="badge">
                      {o.status === 'DRAFT' ? '초안' : '착용 완료'}
                    </span>
                    <span className="badge muted">
                      {o.duplicateKind
                        ? labels[o.duplicateKind]
                        : '저장 당시 중복 상태 미기록'}
                    </span>
                    <h2>{o.contextName}</h2>
                    <p>{o.localDate}</p>
                    <p>{o.items.map((i) => i.name).join(' · ')}</p>
                    <details>
                      <summary>상세 보기</summary>
                      <p>{o.note || '메모 없음'}</p>
                      <ul className="snapshot-list">
                        {o.items.map((item) => (
                          <li key={item.garmentId}>
                            {item.photoDataUrl ? (
                              <img
                                className="snapshot-thumb"
                                src={item.photoDataUrl}
                                alt={`${item.name} 당시 사진`}
                              />
                            ) : (
                              <span className="snapshot-thumb outfit-placeholder">
                                당시 사진 없음
                              </span>
                            )}
                            <span>
                              {item.name} · {categories[item.category]} ·{' '}
                              {colors[item.color]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                  <div className="actions">
                    {o.status === 'DRAFT' && (
                      <button onClick={() => void confirmDraft(o)}>
                        입었어
                      </button>
                    )}
                    <button onClick={() => onEdit(o)}>수정</button>
                    <button
                      className="danger"
                      onClick={() => {
                        if (confirm('이 기록을 삭제할까?')) void remove(o.id);
                      }}
                    >
                      삭제
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {confirmWarning && (
        <div
          className="overlay"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="draft-confirm-warning-title"
        >
          <section className="sheet warning">
            <h2 id="draft-confirm-warning-title">
              {duplicateTitle(confirmWarning.warning.kind)}
            </h2>
            <p>
              {confirmWarning.warning.match.localDate} ·{' '}
              {confirmWarning.warning.match.contextName}. 그래도 입은 것으로
              확정할 수 있어.
            </p>
            {confirmWarning.warning.matches.length > 1 && (
              <details>
                <summary>
                  이전 기록 {confirmWarning.warning.matches.length - 1}개
                </summary>
                {confirmWarning.warning.matches.slice(1).map((match) => (
                  <p key={match.id}>
                    {match.localDate} · {match.contextName}
                  </p>
                ))}
              </details>
            )}
            <button autoFocus onClick={() => setConfirmWarning(undefined)}>
              초안으로 두기
            </button>
            <button
              className="danger"
              onClick={() => void overrideConfirmation()}
            >
              입은 것으로 확정
            </button>
          </section>
        </div>
      )}
    </>
  );
}
function Recommendations({
  garments,
  outfits,
  onChanged,
  onGoCloset,
  onCreateOutfit,
}: {
  garments: Garment[];
  outfits: Outfit[];
  onChanged: () => Promise<void>;
  onGoCloset: () => void;
  onCreateOutfit: () => void;
}) {
  const [date, setDate] = useState(today());
  const [context, setContext] = useState('');
  const [results, setResults] = useState<ReturnType<typeof recommend>>([]);
  const [seed, setSeed] = useState<{
    date: string;
    context: string;
    ids: string[];
  } | null>(null);
  const [page, setPage] = useState(0);
  const [saved, setSaved] = useState(false);
  const [searched, setSearched] = useState(false);
  const active = garments.filter((g) => g.status === 'ACTIVE' && !g.deletedAt);
  const names = Object.fromEntries(garments.map((g) => [g.id, g]));
  return (
    <>
      <p className="eyebrow">최근에 덜 입은 옷부터</p>
      <h1>다음엔 뭐 입지?</h1>
      <section className="panel">
        <label>
          언제 만날 예정이야?
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setResults([]);
              setSearched(false);
              setPage(0);
            }}
          />
        </label>
        <label>
          어떤 만남이야?
          <input
            list="meetings"
            value={context}
            onChange={(e) => {
              setContext(e.target.value);
              setResults([]);
              setSearched(false);
              setPage(0);
            }}
            placeholder="예: 목요일 방송댄스"
          />
        </label>
        <button
          className="primary"
          disabled={!date || !context.trim()}
          onClick={() => {
            if (context.trim()) {
              setResults(
                recommend(active, outfits, {
                  targetLocalDate: date,
                  contextName: context,
                  limit: Number.MAX_SAFE_INTEGER,
                }),
              );
              setPage(0);
              setSaved(false);
              setSearched(true);
            }
          }}
        >
          <Icon name="recommend" />
          코디 추천받기
        </button>
      </section>
      {results.length === 0 ? (
        <Empty
          title={
            active.length
              ? searched
                ? '추천할 후보가 없어'
                : saved
                  ? '기록에 저장했어'
                  : '추천을 기다리고 있어'
              : '추천할 옷이 아직 없어'
          }
          text={
            saved
              ? '기록 탭에서 저장한 착장을 확인할 수 있어.'
              : !active.length
                ? '활성 상태의 상의+하의 또는 원피스를 등록해줘.'
                : !searched
                  ? '날짜와 만남을 적으면 과거 조합을 뺀 후보를 만들게.'
                  : active.some((g) => g.category === 'DRESS') ||
                      (active.some((g) => g.category === 'TOP') &&
                        active.some((g) => g.category === 'BOTTOM'))
                    ? '같은 만남에서 이미 입은 핵심 조합을 제외하니 남은 후보가 없어. 옷을 등록하거나 직접 착장을 만들어봐.'
                    : !active.some((g) => g.category === 'TOP')
                      ? '활성 상태의 상의 또는 원피스를 등록해줘.'
                      : '활성 상태의 하의 또는 원피스를 등록해줘.'
          }
          action={searched || !active.length ? '옷 등록·재활성화' : undefined}
          onAction={onGoCloset}
          secondaryAction={searched ? '직접 착장 만들기' : undefined}
          onSecondary={onCreateOutfit}
        />
      ) : (
        <div className="recommendations">
          {results.slice(page * 3, page * 3 + 3).map((r, i) => (
            <article className="recommend" key={r.combinationKey}>
              <div className="look">
                {r.garmentIds.map((x) =>
                  names[x]?.photoDataUrl ? (
                    <img alt="" key={x} src={names[x].photoDataUrl} />
                  ) : (
                    <Icon key={x} name="closet" />
                  ),
                )}
              </div>
              <span className="badge">코디 {page * 3 + i + 1}</span>
              <h2>{r.garmentIds.map((x) => names[x]?.name).join(' + ')}</h2>
              <ul>
                <li>
                  {r.reasonCodes.includes('NOT_USED_IN_RECENT_4')
                    ? '이 만남 최근 4번에 입지 않은 옷이야'
                    : '최근 사용이 적은 후보야'}
                </li>
                {r.reasonCodes.includes('SEASON_MISMATCH') && (
                  <li>계절 정보가 맞는지 확인해 주세요</li>
                )}
                {r.reasonCodes.includes('COLOR_STRONG') ? (
                  <li>기본 색상 조화 규칙에 맞아</li>
                ) : (
                  <li>색상 조합은 직접 확인해 주세요</li>
                )}
                {r.otherContextMatch && (
                  <li>
                    다른 일정에서 {r.otherContextMatch.localDate} ·{' '}
                    {r.otherContextMatch.contextName}에 같은{' '}
                    {r.otherContextMatch.kind === 'core' ? '핵심 ' : ''}조합을
                    입었어요
                  </li>
                )}
              </ul>
              {r.garmentIds.map((x) => (
                <p className="last" key={x}>
                  {names[x]?.name}: 마지막 착용 {r.lastWorn[x] ?? '기록 없음'}
                </p>
              ))}
              <button
                onClick={() => setSeed({ date, context, ids: r.garmentIds })}
              >
                이 코디로 준비
              </button>
            </article>
          ))}
          {results.length > 3 &&
            (page * 3 + 3 < results.length ? (
              <button onClick={() => setPage((value) => value + 1)}>
                다른 후보 보기
              </button>
            ) : (
              <div>
                <p>가능한 후보를 모두 봤어요</p>
                <button onClick={() => setPage(0)}>처음부터 보기</button>
              </div>
            ))}
        </div>
      )}
      {seed && (
        <OutfitForm
          garments={active}
          outfits={outfits}
          seed={seed}
          onClose={() => setSeed(null)}
          onSaved={async () => {
            setSeed(null);
            setResults([]);
            setSearched(false);
            await onChanged();
            setSaved(true);
          }}
        />
      )}
    </>
  );
}
function Settings({
  counts,
  onCleared,
}: {
  counts: number[];
  onCleared: () => Promise<void>;
}) {
  const [confirmText, setConfirmText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function download() {
    setError('');
    try {
      const data = await exportMetadata();
      const a = document.createElement('a');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      );
      a.href = url;
      a.download = `angyeopchyeo-backup-${today().replaceAll('-', '')}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch {
      setError('메타데이터를 내보내지 못했어. 잠시 후 다시 시도해줘.');
    }
  }
  async function fullBackup() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await saveBackupFile(
        await exportBackup(),
        `angyeopchyeo-full-${today()}.json`,
      );
    } catch (error) {
      setError(
        error instanceof Error && error.message.includes('200MB')
          ? error.message
          : '전체 백업 파일을 저장하지 못했어. 저장 공간을 확인하고 다시 시도해줘.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function restore(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busy) return;
    setBusy(true);
    setError('');
    try {
      if (file.size > 200 * 1024 * 1024)
        throw new Error('200MB 이하 백업만 불러올 수 있어.');
      const data = parseBackup(JSON.parse(await file.text()));
      if (
        !confirm(
          `옷 ${data.garments.length}개와 착장/초안 ${data.outfits.length}개를 복원할까? 현재 앱의 데이터는 백업 내용으로 교체돼. 현재 데이터도 먼저 백업해줘.`,
        )
      )
        return;
      await restoreBackup(data);
      await onCleared();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : '복원하지 못했어. 원본 데이터는 유지돼.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function removeAll() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await clearAll();
      if ('caches' in window)
        for (const k of await caches.keys())
          if (k.startsWith('angyeopchyeo-') || k.startsWith('workbox-'))
            await caches.delete(k);
      await onCleared();
    } catch {
      setError(
        '전체 삭제를 완료하지 못했어. 데이터가 남아 있을 수 있으니 다시 시도해줘.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p className="eyebrow">내 데이터 관리</p>
      <h1>설정</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel">
        <h2>로컬 저장</h2>
        <p>
          옷 {counts[0]}개 · 착장/초안 {counts[1]}개. 사진과 기록은 서버로
          보내지 않아. 브라우저 데이터를 지우면 사라질 수 있어.
        </p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => void fullBackup()}
        >
          {busy ? '처리 중…' : '사진 포함 전체 백업'}
        </button>
        <p>
          이 파일을 내려받아 보관하거나 다른 기기·브라우저의 안겹쳐에서 복원할
          수 있어. 사진과 만남 정보가 포함되니 안전한 곳에 보관해줘.
        </p>
        <label>
          전체 백업 복원
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(event) => void restore(event)}
          />
        </label>
        <small>
          복원하면 현재 데이터가 교체돼. 사진 없는 이전 메타데이터 파일은 복원할
          수 없어. 최대 200MB.
        </small>
        <button disabled={busy} onClick={() => void download()}>
          JSON 메타데이터 내보내기
        </button>
        <small>
          사진은 포함되지 않아. 이 파일만으로 사진을 복구할 수 없어.
        </small>
      </section>
      <section className="panel danger-zone">
        <h2>전체 삭제</h2>
        <label>
          삭제하려면 “안겹쳐” 입력
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
          />
        </label>
        <button
          className="danger"
          disabled={busy || confirmText !== '안겹쳐'}
          onClick={() => void removeAll()}
        >
          {busy ? '삭제 중…' : '모든 데이터 삭제'}
        </button>
      </section>
    </>
  );
}
function Empty({
  title,
  text,
  action,
  onAction,
  secondaryAction,
  onSecondary,
}: {
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
  secondaryAction?: string;
  onSecondary?: () => void;
}) {
  return (
    <section className="empty">
      {action === '옷 등록' ? (
        <img
          className="rack"
          src={import.meta.env.BASE_URL + 'rack.svg'}
          alt=""
        />
      ) : (
        <div className="empty-icon">
          <Icon
            name={
              title.includes('맞는')
                ? 'search'
                : title.includes('기록')
                  ? 'records'
                  : 'recommend'
            }
          />
        </div>
      )}
      <div>
        <h2>{title}</h2>
        <p>{text}</p>
        {action && (
          <button className="primary" onClick={onAction}>
            {action === '옷 등록' && <Icon name="camera" />}
            {action}
          </button>
        )}
        {secondaryAction && (
          <button onClick={onSecondary}>{secondaryAction}</button>
        )}
      </div>
    </section>
  );
}
